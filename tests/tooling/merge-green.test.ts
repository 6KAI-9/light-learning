// Proves scripts/merge-green.sh (ADR-0018) against real git repositories and a stubbed gh.
import { spawnSync } from 'node:child_process';
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

const ROOT = process.cwd();
const temp: string[] = [];
afterAll(() => temp.forEach((d) => rmSync(d, { recursive: true, force: true })));

const sh = (cwd: string, cmd: string, args: string[], env: Record<string, string> = {}) => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, stdout: r.stdout.trim() };
};

function project() {
  const base = mkdtempSync(path.join(tmpdir(), 'll-merge-green-'));
  temp.push(base);
  const origin = path.join(base, 'origin.git');
  const work = path.join(base, 'work');
  const bin = path.join(base, 'bin');
  mkdirSync(work);
  mkdirSync(bin);
  const git = (...args: string[]) => sh(work, 'git', args);
  const write = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
    writeFileSync(path.join(work, file), text);
  };
  sh(base, 'git', ['init', '--quiet', '--bare', origin]);
  git('init', '--quiet', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  mkdirSync(path.join(work, 'scripts'));
  cpSync(path.join(ROOT, 'scripts/merge-green.sh'), path.join(work, 'scripts/merge-green.sh'));
  write('Makefile', 'gate-p1:\n\t@test -f gate-ok\n');
  write('a.txt', 'one\n');
  write('.gitignore', '.e2e.lock\n');
  git('add', '.');
  git('commit', '--quiet', '-m', 'chore: base');
  git('remote', 'add', 'origin', origin);
  git('push', '--quiet', 'origin', 'main');
  git('switch', '--quiet', '-c', 'integration');
  git('push', '--quiet', 'origin', 'integration');

  const commit = (file: string, text: string) => {
    write(file, text);
    git('add', file);
    git('commit', '--quiet', '-m', `feat: ${file}`);
    git('push', '--quiet', 'origin', 'integration');
    return git('rev-parse', 'HEAD').stdout;
  };
  const remote = (ref: string) => sh(base, 'git', ['--git-dir', origin, 'rev-parse', `refs/heads/${ref}`]).stdout;
  const ledger = path.join(work, '.git/gate-passes.log');
  const ghLog = path.join(base, 'gh.log');
  const runs = path.join(base, 'runs.json');
  writeFileSync(path.join(bin, 'gh'), `#!/bin/sh\necho "$*" >> "${ghLog}"\ncat "${runs}"\n`);
  chmodSync(path.join(bin, 'gh'), 0o755);
  const ci = (headSha: string, status = 'completed', conclusion: string | null = 'success') =>
    writeFileSync(runs, JSON.stringify([{ headSha, status, conclusion }]));
  writeFileSync(runs, '[]');
  const run = (...args: string[]) =>
    sh(work, path.join(work, 'scripts/merge-green.sh'), args, { PATH: `${bin}:${process.env.PATH}` });
  return { base, work, origin, git, write, commit, remote, ledger, ghLog, ci, run };
}

function ready() {
  const p = project();
  p.commit('gate-ok', 'yes\n');
  const sha = p.commit('b.txt', 'two\n');
  p.ci(sha);
  return { ...p, sha, mainBefore: p.remote('main') };
}

describe('pushes origin/integration to main only when both conditions hold', () => {
  test('green CI plus a gate run now: main moves to integration', () => {
    const p = ready();
    const r = p.run('--gate', 'p1');
    expect(r.out).toContain('merged');
    expect(r.code).toBe(0);
    expect(p.remote('main')).toBe(p.sha);
    expect(readFileSync(p.ledger, 'utf8')).toContain(`p1 ${p.sha}`);
  });

  test('a gate recorded earlier since the last merge is enough', () => {
    const p = project();
    const gated = p.commit('b.txt', 'two\n');
    const sha = p.commit('c.txt', 'three\n');
    p.ci(sha);
    appendFileSync(p.ledger, `p1 ${gated} 2026-11-18T12:00:00Z\n`);
    expect(p.run().code).toBe(0);
    expect(p.remote('main')).toBe(sha);
  });

  test('it asks GitHub for the ci workflow on integration', () => {
    const p = ready();
    p.run('--gate', 'p1');
    const args = readFileSync(p.ghLog, 'utf8');
    expect(args).toContain('run list');
    expect(args).toContain('--branch integration');
    expect(args).toContain('--workflow ci');
  });

  test('the shared checkout and its uncommitted work are untouched', () => {
    const p = ready();
    p.write('half-written.txt', 'teammate\n');
    expect(p.run('--gate', 'p1').code).toBe(0);
    expect(p.git('branch', '--show-current').stdout).toBe('integration');
    expect(p.git('status', '--porcelain').stdout).toBe('?? half-written.txt');
    expect(p.git('worktree', 'list').stdout.split('\n')).toHaveLength(1);
  });

  test('nothing to merge is a clean no-op', () => {
    const p = project();
    p.git('push', '--quiet', 'origin', 'integration:main');
    const r = p.run();
    expect(r.code).toBe(0);
    expect(r.out).toContain('nothing to merge');
  });
});

describe('refuses, leaving main where it was', () => {
  test.each([
    ['the run failed', 'completed', 'failure'],
    ['the run was cancelled', 'completed', 'cancelled'],
    ['the run is still going', 'in_progress', null],
  ])('CI: %s', (_label, status, conclusion) => {
    const p = ready();
    p.ci(p.sha, status, conclusion);
    const r = p.run('--gate', 'p1');
    expect(r.code).toBe(2);
    expect(r.out).toContain('CI');
    expect(p.remote('main')).toBe(p.mainBefore);
    expect(existsSync(p.ledger)).toBe(false);
  });

  test('CI: the latest green run is for an older commit', () => {
    const p = ready();
    p.commit('newer.txt', 'x\n');
    const r = p.run('--gate', 'p1');
    expect(r.code).toBe(2);
    expect(p.remote('main')).toBe(p.mainBefore);
  });

  test('CI: no run at all', () => {
    const p = ready();
    writeFileSync(path.join(p.base, 'runs.json'), '[]');
    expect(p.run('--gate', 'p1').code).toBe(2);
  });

  test('no gate has passed since the last merge', () => {
    const p = ready();
    const r = p.run();
    expect(r.code).toBe(2);
    expect(r.out).toContain('gate');
    expect(p.remote('main')).toBe(p.mainBefore);
  });

  test('a failing gate is not recorded', () => {
    const p = project();
    const sha = p.commit('b.txt', 'two\n');
    p.ci(sha);
    const mainBefore = p.remote('main');
    expect(p.run('--gate', 'p1').code).toBe(2);
    expect(existsSync(p.ledger)).toBe(false);
    expect(p.remote('main')).toBe(mainBefore);
  });

  test('the gate runs on the pushed commit, not on uncommitted files', () => {
    const p = project();
    const sha = p.commit('b.txt', 'two\n');
    p.ci(sha);
    p.write('gate-ok', 'only in the working tree\n');
    expect(p.run('--gate', 'p1').code).toBe(2);
  });

  test('a pass from before the last merge no longer counts', () => {
    const p = ready();
    expect(p.run('--gate', 'p1').code).toBe(0);
    const next = p.commit('c.txt', 'three\n');
    p.ci(next);
    expect(p.run().code).toBe(2);
    expect(p.remote('main')).toBe(p.sha);
  });

  test('a recorded p9 pass does not count, because p9 can pass with no checks', () => {
    const p = ready();
    appendFileSync(p.ledger, `p9 ${p.sha} 2026-11-18T12:00:00Z\n`);
    expect(p.run().code).toBe(2);
  });

  test.each([['p9'], ['p11'], ['ci'], ['p1;x']])('--gate %s is rejected', (gate) => {
    const p = ready();
    expect(p.run('--gate', gate).code).toBe(1);
    expect(p.remote('main')).toBe(p.mainBefore);
  });

  test('an unknown argument is rejected', () => {
    expect(ready().run('--force').code).toBe(1);
  });

  test('main has commits integration lacks: never forced', () => {
    const p = ready();
    const clone = `${p.work}-other`;
    sh(p.base, 'git', ['clone', '--quiet', '--branch', 'main', p.origin, clone]);
    sh(clone, 'git', ['config', 'user.name', 'Other']);
    sh(clone, 'git', ['config', 'user.email', 'other@example.invalid']);
    writeFileSync(path.join(clone, 'hotfix.txt'), 'x\n');
    sh(clone, 'git', ['add', 'hotfix.txt']);
    sh(clone, 'git', ['commit', '--quiet', '-m', 'fix: hotfix']);
    sh(clone, 'git', ['push', '--quiet', 'origin', 'main']);
    const remoteMain = p.remote('main');
    const r = p.run('--gate', 'p1');
    expect(r.code).toBe(1);
    expect(r.out).toContain('fast-forward');
    expect(p.remote('main')).toBe(remoteMain);
  });
});
