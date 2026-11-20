// Proves scripts/commit-green.sh and scripts/ownership.mjs (ADR-0017) against real git repositories.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
// @ts-expect-error -- plain ESM module without type declarations
import { parseOwnership, rolesFor } from '../../scripts/ownership.mjs';

const ROOT = process.cwd();
const SLOW = 60_000;
const temp: string[] = [];
afterAll(() => temp.forEach((d) => rmSync(d, { recursive: true, force: true })));

function sh(cwd: string, cmd: string, args: string[]) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8' });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, stdout: r.stdout.trim() };
}

function project() {
  const base = mkdtempSync(path.join(tmpdir(), 'll-commit-green-'));
  temp.push(base);
  const origin = path.join(base, 'origin.git');
  const work = path.join(base, 'work');
  mkdirSync(work);
  const git = (...args: string[]) => sh(work, 'git', args);
  const write = (file: string, text: string) => {
    mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
    writeFileSync(path.join(work, file), text);
  };
  sh(base, 'git', ['init', '--quiet', '--bare', origin]);
  git('init', '--quiet', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.invalid');
  for (const f of ['CLAUDE.md', 'eslint.config.js', 'tsconfig.json', 'scripts/commit-green.sh', 'scripts/ownership.mjs', '.claude/hooks/task-completed.mjs']) {
    mkdirSync(path.dirname(path.join(work, f)), { recursive: true });
    cpSync(path.join(ROOT, f), path.join(work, f));
  }
  symlinkSync(path.join(ROOT, 'node_modules'), path.join(work, 'node_modules'));
  write('.gitignore', 'node_modules\n.e2e.lock\n');
  write('docs/note.md', '# Note\n');
  write('docs/PRD.md', '# PRD\n');
  write('app/core/base.ts', 'export const base = 1;\n');
  write('server/app.py', 'VALUE = 1\n');
  git('add', '.');
  git('commit', '--quiet', '-m', 'chore: base');
  git('remote', 'add', 'origin', origin);
  git('push', '--quiet', 'origin', 'main');
  git('switch', '--quiet', '-c', 'integration');
  git('push', '--quiet', 'origin', 'integration');
  const head = () => git('rev-parse', 'HEAD').stdout;
  const remote = (ref: string) => sh(base, 'git', ['--git-dir', origin, 'rev-parse', `refs/heads/${ref}`]).stdout;
  const run = (...args: string[]) => sh(work, path.join(work, 'scripts/commit-green.sh'), args);
  const green = (role: string, ...paths: string[]) => run('--role', role, '-m', 'feat: add thing', '--verify', 'docs docs/note.md', '--', ...paths);
  return { work, origin, git, write, head, remote, run, green };
}

describe('refuses before touching anything', () => {
  test('on main', () => {
    const p = project();
    p.git('switch', '--quiet', 'main');
    p.write('docs/new.md', '# New\n');
    const before = p.head();
    const r = p.green('lead', 'docs/new.md');
    expect(r.code).toBe(1);
    expect(r.out).toContain('refuses to run on main');
    expect(p.head()).toBe(before);
  });

  test('on any branch other than integration', () => {
    const p = project();
    p.git('switch', '--quiet', '-c', 'feature');
    p.write('docs/new.md', '# New\n');
    expect(p.green('lead', 'docs/new.md').code).toBe(1);
  });

  test.each([['.'], ['./'], ['-A'], ['--all'], ['-u'], ['..'], ['../x'], ['docs/../app/core/base.ts'], ['./docs/note.md'], ['/etc/passwd'], ['docs/*'], [':/'], [':(glob)**']])(
    'the path %s',
    (bad) => {
      const p = project();
      p.write('docs/note.md', '# Changed\n');
      const r = p.green('lead', bad);
      expect(r.code).toBe(1);
      expect(r.out).toContain('explicit');
    },
  );

  test('no paths at all', () => {
    expect(project().green('lead').code).toBe(1);
  });

  test('a path outside the caller\'s folders', () => {
    const p = project();
    p.write('server/app.py', 'VALUE = 2\n');
    const r = p.green('app', 'server/app.py');
    expect(r.code).toBe(1);
    expect(r.out).toContain('server/app.py');
  });

  test('a folder that also holds files the caller does not own', () => {
    const p = project();
    p.write('docs/note.md', '# Changed\n');
    p.write('docs/PRD.md', '# Changed PRD\n');
    const r = p.green('lead', 'docs');
    expect(r.code).toBe(1);
    expect(r.out).toContain('docs/PRD.md');
  });

  test('an unknown role', () => {
    const p = project();
    p.write('docs/note.md', '# Changed\n');
    expect(p.green('intern', 'docs/note.md').code).toBe(1);
  });

  test('ownership comes from the committed CLAUDE.md, not an edited copy', () => {
    const p = project();
    p.write('CLAUDE.md', readFileSync(path.join(p.work, 'CLAUDE.md'), 'utf8').replace('| `server/`, `tests/api/` | server |', '| `server/`, `tests/api/` | app |'));
    p.write('server/app.py', 'VALUE = 2\n');
    expect(p.green('app', 'server/app.py').code).toBe(1);
  });

  test('a message that is not a conventional commit', () => {
    const p = project();
    p.write('docs/note.md', '# Changed\n');
    expect(p.run('--role', 'lead', '-m', 'updated stuff', '--verify', 'docs docs/note.md', '--', 'docs/note.md').code).toBe(1);
  });

  test('no --verify line', () => {
    const p = project();
    p.write('docs/note.md', '# Changed\n');
    expect(p.run('--role', 'lead', '-m', 'docs: x', '--', 'docs/note.md').code).toBe(1);
  });

  test('an unknown flag', () => {
    const p = project();
    p.write('docs/note.md', '# Changed\n');
    expect(p.run('--role', 'lead', '-m', 'docs: x', '--no-verify', '--verify', 'docs docs/note.md', '--', 'docs/note.md').code).toBe(1);
  });

  test('a path with no changes', () => {
    const r = project().green('lead', 'docs/note.md');
    expect(r.code).toBe(1);
    expect(r.out).toContain('no changes');
  });
});

describe('commits only when everything passes', () => {
  test('a failing task test blocks the commit', () => {
    const p = project();
    const before = p.head();
    p.write('docs/plan.md', '# Plan\n\nTODO: finish\n');
    const r = p.run('--role', 'lead', '-m', 'docs: plan', '--verify', 'docs docs/plan.md', '--', 'docs/plan.md');
    expect(r.code).toBe(2);
    expect(p.head()).toBe(before);
    expect(p.remote('integration')).toBe(before);
  });

  test('a lint failure blocks the commit', () => {
    const p = project();
    const before = p.head();
    p.write('app/core/clock.ts', 'export const now = Date.now();\n');
    const r = p.green('core-engine', 'app/core/clock.ts');
    expect(r.code).toBe(2);
    expect(p.head()).toBe(before);
  }, SLOW);

  test('a type failure blocks the commit', () => {
    const p = project();
    const before = p.head();
    p.write('app/core/typed.ts', "export const n: number = 'text';\n");
    const r = p.green('core-engine', 'app/core/typed.ts');
    expect(r.code).toBe(2);
    expect(p.head()).toBe(before);
  }, SLOW);

  test('a file edited during verification is not committed', () => {
    const p = project();
    const before = p.head();
    const target = path.join(p.work, 'app/core/racy.ts');
    p.write('app/core/racy.ts', 'export const racy = 1;\n');
    p.write('app/core/racy.test.ts', `import { appendFileSync } from 'node:fs';\nimport { test } from 'vitest';\ntest('edits the source', () => appendFileSync(${JSON.stringify(target)}, '// edited\\n'));\n`);
    const r = p.run('--role', 'core-engine', '-m', 'feat: racy', '--verify', 'vitest app/core/racy.test.ts', '--', 'app/core/racy.ts', 'app/core/racy.test.ts');
    expect(r.code).toBe(1);
    expect(r.out).toContain('changed during verification');
    expect(p.head()).toBe(before);
  }, SLOW);

  test('a green task commits only its paths, pushes integration and leaves main alone', () => {
    const p = project();
    const mainBefore = p.remote('main');
    p.write('docs/done.md', '# Done\n');
    p.write('docs/other-staged.md', '# Someone else, staged\n');
    p.git('add', 'docs/other-staged.md');
    p.write('docs/other-unstaged.md', '# Someone else, unstaged\n');
    const r = p.run('--role', 'lead', '-m', 'docs: add done note', '--verify', 'docs docs/done.md', '--', 'docs/done.md');
    expect(r.out).toContain('pushed');
    expect(r.code).toBe(0);
    expect(p.git('show', '--name-only', '--format=', 'HEAD').stdout).toBe('docs/done.md');
    const message = p.git('log', '-1', '--format=%B').stdout;
    expect(message).toContain('docs: add done note');
    expect(message).toContain('Task-Role: lead');
    expect(message).toContain('Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>');
    expect(p.remote('integration')).toBe(p.head());
    expect(p.remote('main')).toBe(mainBefore);
    const status = p.git('status', '--porcelain').stdout;
    expect(status).toContain('A  docs/other-staged.md');
    expect(status).toContain('?? docs/other-unstaged.md');
    expect(p.git('worktree', 'list').stdout.split('\n')).toHaveLength(1);
  });

  test('a deleted file is committed as a deletion', () => {
    const p = project();
    rmSync(path.join(p.work, 'docs/note.md'));
    p.write('docs/keep.md', '# Keep\n');
    const r = p.run('--role', 'lead', '-m', 'docs: replace note', '--verify', 'docs docs/keep.md', '--', 'docs/note.md', 'docs/keep.md');
    expect(r.code).toBe(0);
    expect(existsSync(path.join(p.work, 'docs/note.md'))).toBe(false);
    expect(p.git('ls-tree', '--name-only', 'HEAD', 'docs/').stdout).not.toContain('docs/note.md');
  });

  test("a teammate's half-written file can't fail or enter the commit", () => {
    const p = project();
    p.write('app/core/half.ts', "export const broken: number = 'not yet';\n");
    p.write('app/core/ready.ts', 'export const ready = 1;\n');
    const r = p.green('core-engine', 'app/core/ready.ts');
    expect(r.out).toContain('pushed');
    expect(r.code).toBe(0);
    expect(p.git('show', '--name-only', '--format=', 'HEAD').stdout).toBe('app/core/ready.ts');
    expect(p.git('status', '--porcelain').stdout).toContain('?? app/core/half.ts');
  }, SLOW);

  test("an uncommitted test named by --verify is run but stays out of the commit", () => {
    const p = project();
    p.write('tests/acceptance/ready.test.ts', "import { expect, test } from 'vitest';\nimport { ready } from '../../app/core/ready';\ntest('ready', () => expect(ready).toBe(1));\n");
    p.write('app/core/ready.ts', 'export const ready = 1;\n');
    const r = p.run('--role', 'core-engine', '-m', 'feat: ready', '--verify', 'vitest tests/acceptance/ready.test.ts', '--', 'app/core/ready.ts');
    expect(r.out).toContain('pushed');
    expect(r.code).toBe(0);
    expect(p.git('show', '--name-only', '--format=', 'HEAD').stdout).toBe('app/core/ready.ts');
    expect(p.git('status', '--porcelain').stdout).toContain('?? tests/');
  }, SLOW);

  test("a teammate's unfinished test support file can't fail an unrelated commit", () => {
    const p = project();
    p.write('tests/api/conftest.ts', "export const broken: number = 'not yet';\n");
    p.write('app/core/ready.ts', 'export const ready = 1;\n');
    const r = p.green('core-engine', 'app/core/ready.ts');
    expect(r.out).toContain('pushed');
    expect(r.code).toBe(0);
    expect(p.git('status', '--porcelain').stdout).toContain('?? tests/');
  }, SLOW);

  test('a named uncommitted test still gets support files from its own folder', () => {
    const p = project();
    p.write('tests/acceptance/helper.ts', 'export const expected = 1;\n');
    p.write('tests/acceptance/ready.test.ts', "import { expect, test } from 'vitest';\nimport { expected } from './helper';\nimport { ready } from '../../app/core/ready';\ntest('ready', () => expect(ready).toBe(expected));\n");
    p.write('app/core/ready.ts', 'export const ready = 1;\n');
    const r = p.run('--role', 'core-engine', '-m', 'feat: ready', '--verify', 'vitest tests/acceptance/ready.test.ts', '--', 'app/core/ready.ts');
    expect(r.out).toContain('pushed');
    expect(r.code).toBe(0);
    expect(p.git('show', '--name-only', '--format=', 'HEAD').stdout).toBe('app/core/ready.ts');
  }, SLOW);

  test('a rejected push reports failure and never forces', () => {
    const p = project();
    const clone = `${p.work}-other`;
    sh(path.dirname(p.work), 'git', ['clone', '--quiet', '--branch', 'integration', p.origin, clone]);
    sh(clone, 'git', ['config', 'user.name', 'Other']);
    sh(clone, 'git', ['config', 'user.email', 'other@example.invalid']);
    writeFileSync(path.join(clone, 'docs/remote.md'), '# Remote\n');
    sh(clone, 'git', ['add', 'docs/remote.md']);
    sh(clone, 'git', ['commit', '--quiet', '-m', 'docs: remote']);
    sh(clone, 'git', ['push', '--quiet', 'origin', 'integration']);
    const remoteHead = p.remote('integration');
    p.write('docs/local.md', '# Local\n');
    const r = p.run('--role', 'lead', '-m', 'docs: local', '--verify', 'docs docs/local.md', '--', 'docs/local.md');
    expect(r.code).toBe(3);
    expect(r.out).toContain('not pushed');
    expect(p.remote('integration')).toBe(remoteHead);
  });
});

describe('ownership comes from the CLAUDE.md table', () => {
  const rows = parseOwnership(readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'));
  test.each([
    ['app/core/engine/status.ts', 'core-engine'],
    ['app/core/engine/status.ts', 'core-tools'],
    ['tests/data/personas/run.test.ts', 'core-engine'],
    ['app/screens/Home.tsx', 'app'],
    ['app/providers/voice/index.ts', 'app'],
    ['app/main.tsx', 'app'],
    ['app/sw.ts', 'app'],
    ['server/app/main.py', 'server'],
    ['tests/api/test_sync.py', 'server'],
    ['tools/build_pack/__main__.py', 'core-tools'],
    ['tests/data/pack/test_pack.py', 'core-tools'],
    ['tests/e2e/offline.spec.ts', 'reviewer'],
    ['tests/acceptance/row4.test.ts', 'reviewer'],
    ['docs/reviews/t1.md', 'reviewer'],
    ['tools/verify_quotes/__main__.py', 'research'],
    ['data/drafts/opportunities.csv', 'research'],
    ['docs/CONTRACTS.md', 'contracts-drafter'],
    ['docs/CONTRACTS.md', 'lead'],
    ['docs/STATE.md', 'lead'],
    ['docs/DECISIONS.md', 'lead'],
    ['docs/team/app.md', 'lead'],
    ['CLAUDE.md', 'lead'],
    ['package.json', 'lead'],
    ['vite.config.ts', 'lead'],
    ['.github/workflows/ci.yml', 'lead'],
    ['.claude/hooks/guard-bash.mjs', 'lead'],
    ['scripts/ci.sh', 'lead'],
    ['tests/tooling/hooks.test.ts', 'lead'],
    // v3 overhaul paths (docs/FEATURES_V3.md, ADR-0034)
    ['app/styles/tokens.css', 'app'],
    ['app/public/img/hero.webp', 'app'],
    ['docs/ASSETS.md', 'app'],
    ['docs/screens/landing-light-360.png', 'app'],
    ['docs/screens/landing-dark-360.png', 'reviewer'],
    ['server/config/verified_domains.txt', 'server'],
    ['tools/render_audio/render.py', 'core-tools'],
  ])('%s belongs to %s', (file, role) => {
    expect(rolesFor(file, rows)).toContain(role);
  });

  test.each([
    ['app/core/engine/status.ts', 'app'],
    ['app/screens/Home.tsx', 'core-engine'],
    ['docs/reviews/t1.md', 'lead'],
    ['docs/STATE.md', 'app'],
    ['tests/tooling/hooks.test.ts', 'reviewer'],
    ['app/nested/vite.config.ts', 'lead'],
    ['tools/verify_quotes/__main__.py', 'core-tools'],
    ['data/sheets/opportunities.csv', 'research'],
    ['docs/ASSETS.md', 'lead'],
    ['docs/screens/landing-light-360.png', 'lead'],
    ['app/public/img/hero.webp', 'reviewer'],
    ['server/config/verified_domains.txt', 'app'],
  ])('%s does not belong to %s', (file, role) => {
    expect(rolesFor(file, rows)).not.toContain(role);
  });

  test.each(['docs/PRD.md', 'docs/ROADMAP.md', 'docs/BRIEF.md', 'docs/CANVAS.md', 'docs/source/citi-r2/3-mentor.png', 'data/sheets/a.csv', 'metrics/tests.json', 'unlisted/file.ts'])(
    'no agent can commit %s',
    (file) => {
      expect(rolesFor(file, rows)).toEqual([]);
    },
  );
});
