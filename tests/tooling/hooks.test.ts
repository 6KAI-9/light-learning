// Proves .claude/hooks/guard-bash.mjs and task-completed.mjs block what they claim (ADR-0011, ADR-0013).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = process.cwd();
const GUARD = path.join(ROOT, '.claude/hooks/guard-bash.mjs');
const TASK = path.join(ROOT, '.claude/hooks/task-completed.mjs');

function hook(script: string, input: unknown, env: Record<string, string> = {}) {
  const r = spawnSync('node', [script], { input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: r.status, stderr: r.stderr };
}
const bash = (command: string, env: Record<string, string> = {}) =>
  hook(GUARD, { hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } }, env).code;

describe('guard-bash: no agent commits or pushes, in any spelling', () => {
  test.each([
    'git commit -m "feat: x"',
    'git commit --dry-run',
    'git -C . commit -m x',
    'git -c user.name=x commit -m y',
    'cd app && git push origin integration',
    "sh -c 'git push --force origin main'",
    'echo $(git push)',
    '/usr/bin/git commit -m x',
    './git push origin main',
    '\\git push origin main',
    '"git" push origin main',
  ])('blocks: %s', (cmd) => {
    expect(bash(cmd)).toBe(2);
  });

  test.each(['git status', 'git diff --stat', 'git log --oneline -5', 'git add app/core docs/STATE.md', 'make ci', 'cat .github/workflows/ci.yml'])(
    'allows: %s',
    (cmd) => {
      expect(bash(cmd)).toBe(0);
    },
  );
});

describe('guard-bash: agents commit only through scripts/commit-green.sh (ADR-0017)', () => {
  const stderr = (command: string) => hook(GUARD, { tool_name: 'Bash', tool_input: { command } }).stderr;
  const CALL = `scripts/commit-green.sh --role app -m "fix: stop git push text tripping the guard" --verify "vitest app/a.test.ts" -- app/screens/A.tsx`;

  test.each([
    CALL,
    `./${CALL}`,
    `${process.cwd()}/${CALL}`,
    `scripts/commit-green.sh --role lead -m 'docs: explain git commit' --verify 'docs docs/a.md' -- docs/a.md`,
  ])('allows: %s', (cmd) => {
    expect(hook(GUARD, { tool_name: 'Bash', tool_input: { command: cmd } }, { CLAUDE_PROJECT_DIR: process.cwd() }).code).toBe(0);
  });

  test.each([
    `${CALL}; git push origin main`,
    `${CALL} && git commit -m x`,
    `${CALL} | sh -c 'git push'`,
    `scripts/commit-green.sh -m "$(git push origin integration)" -- a`,
    'scripts/commit-green.sh -m "`git push origin integration`" -- a',
    `${CALL}\ngit push origin integration`,
    `GIT_DIR=/x ${CALL}`,
    `evil/${CALL}`,
    'scripts/commit-green.sh.bak -m "git push" -- a',
    `bash -c '${CALL.replaceAll('"', '')}'`,
  ])('still blocks: %s', (cmd) => {
    expect(bash(cmd)).toBe(2);
  });

  test.each(['git push --force origin integration', 'git push -f origin integration', 'git push --force-with-lease origin integration', 'git push origin +integration'])(
    'names the force-push rule: %s',
    (cmd) => {
      expect(bash(cmd)).toBe(2);
      expect(stderr(cmd)).toContain('Force-push');
    },
  );

  test.each(['git push origin main', 'git push origin HEAD:main', 'git push origin HEAD:refs/heads/main', 'git -C . push origin main'])('names the main rule: %s', (cmd) => {
    expect(bash(cmd)).toBe(2);
    expect(stderr(cmd)).toContain('main');
  });

  test.each(['git push origin integration', 'git commit -m "feat: x"'])('points raw git at the script: %s', (cmd) => {
    expect(bash(cmd)).toBe(2);
    expect(stderr(cmd)).toContain('scripts/commit-green.sh');
  });

  test.each(['git -c alias.p=push p origin main', 'git -c alias.c=commit c -m x', 'git config alias.p push', 'git commit-tree HEAD^{tree}', 'git send-pack origin integration', 'git http-push origin integration'])(
    'blocks the indirect form: %s',
    (cmd) => {
      expect(bash(cmd)).toBe(2);
    },
  );

  test('settings.json pre-approves the script', () => {
    const settings = JSON.parse(readFileSync(path.join(ROOT, '.claude/settings.json'), 'utf8'));
    expect(settings.permissions.allow).toContain('Bash(scripts/commit-green.sh *)');
    expect(settings.permissions.allow).toContain('Bash(./scripts/commit-green.sh *)');
  });
});

describe('guard-bash: only scripts/merge-green.sh reaches main, and only for the lead (ADR-0018)', () => {
  const asTool = (command: string, extra: Record<string, string> = {}) =>
    hook(GUARD, { tool_name: 'Bash', tool_input: { command }, ...extra }, { CLAUDE_PROJECT_DIR: process.cwd() }).code;

  test.each(['scripts/merge-green.sh', 'scripts/merge-green.sh --gate p1', './scripts/merge-green.sh --gate p10', `${process.cwd()}/scripts/merge-green.sh`])('the lead may run: %s', (cmd) => {
    expect(asTool(cmd)).toBe(0);
  });

  test.each(['scripts/merge-green.sh --gate p1; git push origin main', 'scripts/merge-green.sh && git push origin integration:main', 'git push origin origin/integration:main', 'git push origin integration:refs/heads/main'])(
    'still blocks: %s',
    (cmd) => {
      expect(asTool(cmd)).toBe(2);
    },
  );

  test.each<Record<string, string>>([{ agent_id: 'a1' }, { agent_type: 'general-purpose' }, { teammate_name: 'app' }])('a teammate may not run it: %o', (extra) => {
    expect(asTool('scripts/merge-green.sh --gate p1', extra)).toBe(2);
    expect(asTool('bash scripts/merge-green.sh', extra)).toBe(2);
  });

  test('a teammate may still run commit-green', () => {
    expect(asTool('scripts/commit-green.sh --role app -m "feat: x" --verify "docs a.md" -- a.md', { agent_id: 'a1' })).toBe(0);
  });
});

describe('guard-bash: never delete tests', () => {
  test.each(['rm app/core/engine/status.test.ts', 'rm -rf tests/e2e', 'rm tests/api/test_sync.py', 'git rm tests/e2e/a.spec.ts', 'find tests -name "*.ts" -delete'])(
    'blocks: %s',
    (cmd) => {
      expect(bash(cmd)).toBe(2);
    },
  );

  test.each(['rm -rf dist', 'rm -rf test-results playwright-report', 'rm metrics/.raw/vitest-unit.json'])('allows: %s', (cmd) => {
    expect(bash(cmd)).toBe(0);
  });
});

describe('guard-bash: deploy freeze at Sun 22 Nov 2026, 18:00 IST (ADR-0014)', () => {
  const FROZEN = { LL_NOW: '2026-11-22T18:00:00+05:30' };

  test('a deploy is allowed one minute before the freeze', () => {
    expect(bash('npx vercel --prod', { LL_NOW: '2026-11-22T17:59:00+05:30' })).toBe(0);
  });
  test('the superseded Thu 19 Nov freeze no longer blocks a deploy', () => {
    expect(bash('npx vercel --prod', { LL_NOW: '2026-11-19T18:00:00+05:30' })).toBe(0);
  });
  test.each([
    'npx vercel --prod',
    'npx -y vercel --prod',
    'bunx vercel --prod',
    'pnpm dlx vercel --prod',
    'npm exec vercel -- --prod',
    './node_modules/.bin/vercel --prod',
    'cd app && vercel --prod',
    'netlify deploy --prod',
    'render deploys create srv-x',
    'gh workflow run deploy.yml',
    'make deploy',
    'curl -X POST https://api.render.com/deploy/srv-x',
    'curl -X POST https://api.vercel.com/v1/integrations/deploy/prj/hook',
    'curl -X POST https://api.netlify.com/build_hooks/x',
  ])('blocks after the freeze: %s', (cmd) => {
    expect(bash(cmd, FROZEN)).toBe(2);
  });
  test.each(['cat vercel.json', 'cat app/render.ts', 'grep -r render app', 'make ci'])('still allows after the freeze: %s', (cmd) => {
    expect(bash(cmd, FROZEN)).toBe(0);
  });
});

describe('guard-bash: MCP tools cannot get around the git and freeze rules', () => {
  const mcp = (tool_name: string, env: Record<string, string> = {}) =>
    hook(GUARD, { hook_event_name: 'PreToolUse', tool_name, tool_input: {} }, env).code;
  const DEPLOY_TOOL = 'mcp__plugin_vercel_vercel__create_deployment';

  test('settings.json routes the deploy and git MCP tools through the guard', () => {
    const settings = JSON.parse(readFileSync(path.join(ROOT, '.claude/settings.json'), 'utf8'));
    const matchers: string[] = settings.hooks.PreToolUse.map((h: { matcher: string }) => h.matcher);
    for (const tool of ['Bash', DEPLOY_TOOL, 'mcp__plugin_github_github__push_files']) {
      expect(matchers.some((m) => new RegExp(`^(?:${m})$`).test(tool))).toBe(true);
    }
  });
  test('a Vercel deployment is allowed before the freeze and blocked from it', () => {
    expect(mcp(DEPLOY_TOOL, { LL_NOW: '2026-11-22T17:59:00+05:30' })).toBe(0);
    expect(mcp(DEPLOY_TOOL, { LL_NOW: '2026-11-22T18:00:00+05:30' })).toBe(2);
  });
  test('a read-only Vercel tool stays allowed after the freeze', () => {
    expect(mcp('mcp__plugin_vercel_vercel__get_deployment', { LL_NOW: '2026-11-22T18:00:00+05:30' })).toBe(0);
  });
  test.each(['push_files', 'create_or_update_file', 'delete_file', 'merge_pull_request'])('GitHub %s is always blocked', (tool) => {
    expect(mcp(`mcp__plugin_github_github__${tool}`)).toBe(2);
  });
  test('a read-only GitHub tool stays allowed', () => {
    expect(mcp('mcp__plugin_github_github__get_file_contents')).toBe(0);
  });
});

describe('task-completed: a task closes only when its Verify lines pass', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'll-hook-'));
  writeFileSync(path.join(dir, 'done.md'), '# Contracts\n\nComplete.\n');
  writeFileSync(path.join(dir, 'unfinished.md'), '# Contracts\n\nTODO: sync events\n');
  const task = (description: string | undefined, projectDir = dir) =>
    hook(TASK, { hook_event_name: 'TaskCompleted', task_id: 't1', task_subject: 'Draft contracts', task_description: description }, { CLAUDE_PROJECT_DIR: projectDir });

  test('no Verify line blocks completion', () => {
    const out = task('Write the contracts.');
    expect(out.code).toBe(2);
    expect(out.stderr).toContain('no "Verify:" line');
  });

  test('a missing description blocks completion', () => {
    expect(task(undefined).code).toBe(2);
  });

  test('docs: a finished file passes; a file with TODO or a missing file blocks', () => {
    expect(task('Verify: docs done.md').code).toBe(0);
    expect(task('Verify: docs unfinished.md').code).toBe(2);
    expect(task('Verify: docs missing.md').code).toBe(2);
  });

  test.each([
    'Verify: vitest done.md; rm -rf /',
    'Verify: vitest ../outside.test.ts',
    'Verify: vitest --run',
    'Verify: make deploy',
    'Verify: make gate-v4',
    'Verify: make gate-v3z',
    'Verify: bash -c true',
  ])('rejects an unsafe or unknown Verify line: %s', (line) => {
    expect(task(line).code).toBe(2);
  });

  test('a real passing test file passes, run through the actual runner', () => {
    const out = task('Do the thing.\nVerify: vitest tests/tooling/rows-lib.test.ts', ROOT);
    expect(out.stderr).toBe('');
    expect(out.code).toBe(0);
  }, 60_000);
});
