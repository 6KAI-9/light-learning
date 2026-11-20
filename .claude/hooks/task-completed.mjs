#!/usr/bin/env node
// TaskCompleted hook (ROADMAP §1.6, ADR-0013). Lead-owned.
// A task closes only when every `Verify:` line in its description passes. Exit 2 blocks
// completion and sends stderr back to the agent. No Verify line also blocks.
//
//   Verify: vitest <paths>      Verify: pytest <paths or node ids>
//   Verify: playwright <specs>  Verify: make <target>      Verify: docs <files>
//
// Commands run without a shell, from a fixed list. Arguments must be plain repo-relative
// paths (no leading "-", no shell characters, no ".."), so a task description can never
// smuggle in a command.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.env.CLAUDE_PROJECT_DIR || process.cwd());
const MAKE_TARGETS = new Set([
  'ci', 'lint', 'typecheck', 'test-unit', 'pack', 'completeness', 'test-api', 'openapi-check', 'release-check',
  ...Array.from({ length: 11 }, (_, i) => `gate-p${i}`),
  'gate-v3', 'gate-v3a', 'gate-v3b', 'gate-v3c', 'gate-v3d',
]);
const SAFE_ARG = /^[A-Za-z0-9_][A-Za-z0-9_./@:[\]=-]*$/;
const UNFINISHED = /\b(TODO|FIXME|TBD)\b/;
const TIMEOUT_MS = 14 * 60 * 1000;

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

function block(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

function checkPath(arg) {
  if (!SAFE_ARG.test(arg) || arg.includes('..')) return `unsafe argument "${arg}"`;
  const base = arg.split('::')[0].replace(/:\d+$/, '');
  const full = path.resolve(ROOT, base);
  if (!full.startsWith(ROOT + path.sep)) return `"${arg}" is outside the repo`;
  if (!existsSync(full)) return `"${base}" does not exist`;
  return null;
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', timeout: TIMEOUT_MS, shell: false });
  const output = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.error) return { ok: false, output: `${r.error.message}\n${output}` };
  return { ok: r.status === 0, status: r.status, output };
}

function tail(text, lines = 60) {
  return text.split('\n').slice(-lines).join('\n');
}

function verify(line) {
  const [runner, ...args] = line.trim().split(/\s+/);
  if (runner === 'docs') {
    if (!args.length) return { ok: false, output: 'docs: name at least one file' };
    for (const a of args) {
      const bad = checkPath(a);
      if (bad) return { ok: false, output: `docs: ${bad}` };
      const full = path.resolve(ROOT, a);
      if (!statSync(full).isFile()) return { ok: false, output: `docs: ${a} is not a file` };
      const text = readFileSync(full, 'utf8');
      if (!text.trim()) return { ok: false, output: `docs: ${a} is empty` };
      if (UNFINISHED.test(text)) return { ok: false, output: `docs: ${a} still contains TODO, FIXME or TBD` };
    }
    return { ok: true, output: '' };
  }
  if (runner === 'make') {
    if (args.length !== 1 || !MAKE_TARGETS.has(args[0])) {
      return { ok: false, output: `make: target must be one of ${[...MAKE_TARGETS].join(', ')}` };
    }
    return run('make', ['--no-print-directory', args[0]]);
  }
  if (!['vitest', 'pytest', 'playwright'].includes(runner)) {
    return { ok: false, output: `unknown runner "${runner}" (use vitest, pytest, playwright, make or docs)` };
  }
  if (!args.length) return { ok: false, output: `${runner}: name the test files this task is proven by` };
  for (const a of args) {
    const bad = checkPath(a);
    if (bad) return { ok: false, output: `${runner}: ${bad}` };
  }
  if (runner === 'vitest') return run('npx', ['--no-install', 'vitest', 'run', ...args]);
  if (runner === 'pytest') {
    const r = run('uv', ['run', '--locked', 'pytest', ...args]);
    if (r.status === 5) return { ok: false, output: `pytest collected no tests from ${args.join(' ')}` };
    return r;
  }
  const lock = spawnSync('sh', ['-c', 'command -v flock'], { encoding: 'utf8' }).status === 0;
  return lock
    ? run('flock', ['.e2e.lock', 'npx', '--no-install', 'playwright', 'test', ...args])
    : run('npx', ['--no-install', 'playwright', 'test', ...args]);
}

const input = readInput();
const subject = input.task_subject ?? '(no subject)';
const description = input.task_description ?? '';
const lines = [...description.matchAll(/^\s*(?:[-*]\s*)?Verify:\s*(.+?)\s*$/gim)].map((m) => m[1]);

if (lines.length === 0) {
  block(
    `Task "${subject}" has no "Verify:" line, so it can't be marked complete.\n` +
      'Add one or more lines like "Verify: vitest app/core/engine/status.test.ts" to the task description ' +
      '(CLAUDE.md, "A task is done when its hook passes"). A task with no test proving it is a wish, not a task.',
  );
}

for (const line of lines) {
  const result = verify(line);
  if (!result.ok) {
    block(
      `Task "${subject}" is not done: "Verify: ${line}" failed.\n` +
        `${tail(result.output)}\n` +
        'Fix it within the 3-cycle repair loop (CLAUDE.md). Never weaken or skip a test to get past this.',
    );
  }
}

process.stdout.write(`task-completed hook: ${lines.length} Verify line(s) passed for "${subject}"\n`);
process.exit(0);
