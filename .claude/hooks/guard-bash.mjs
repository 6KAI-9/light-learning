#!/usr/bin/env node
// PreToolUse hook for Bash and the GitHub and Vercel MCP tools (ROADMAP §1.1, §1.6;
// ADR-0013, ADR-0014, ADR-0016, ADR-0017). Lead-owned.
// Hooks run in every permission mode, auto included. This backs up the deny rules in
// .claude/settings.json, which match only the usual spelling of a command. It blocks:
//   1. raw git commit and git push, however written, force-pushes, any push to main, and the
//      GitHub MCP tools that write to the repo. Agents commit only through
//      scripts/commit-green.sh, and only a call that is that script and nothing else is let through;
//   2. deleting test files;
//   3. deploys after the deploy freeze, Sun 22 Nov 2026 18:00 IST: CLIs, deploy-hook URLs and
//      the Vercel MCP tools that change what is live.
// Exit 2 blocks the call and sends stderr back to the agent. LL_NOW overrides the clock (tests only).
import { readFileSync } from 'node:fs';

const FREEZE = Date.parse('2026-11-22T18:00:00+05:30');
const FREEZE_WHY = 'Deploy freeze: no deploys after Sun 22 Nov 2026, 18:00 IST (ROADMAP §1.1, §15; ADR-0014).';
const GIT_WHY =
  'Raw git commit and git push are blocked (ADR-0017). After a green task run: scripts/commit-green.sh ' +
  '--role <role> -m "<type>: <summary>" --verify "<runner> <tests>" -- <explicit paths>';
const FORCE_WHY = 'Force-push is forbidden for every agent (ROADMAP §1.1, ADR-0017).';
const MAIN_WHY = 'Only scripts/merge-green.sh pushes to main, and only the lead runs it (ADR-0018).';

function readInput() {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}
const input = readInput();
const tool = input?.tool_name ?? '';
const command = input?.tool_input?.command ?? '';
const now = process.env.LL_NOW ? Date.parse(process.env.LL_NOW) : Date.now();

function block(why) {
  process.stderr.write(`Blocked by .claude/hooks/guard-bash.mjs: ${why}\n`);
  process.exit(2);
}

const GIT_WRITE_TOOL = /^mcp__.*github.*__(?:push_files|create_or_update_file|delete_file|merge_pull_request|create_branch)$/i;
const DEPLOY_TOOL =
  /^mcp__.*vercel.*__(?:create_deployment|request_promote|request_rollback|assign_alias|start_rolling_release|approve_rolling_release_stage|complete_rolling_release)$/i;
if (GIT_WRITE_TOOL.test(tool)) block(GIT_WHY);
if (DEPLOY_TOOL.test(tool) && now >= FREEZE) block(FREEZE_WHY);

// Merging to main is the lead's job (ADR-0018). Hook input for a subagent or teammate names it.
const isTeammate = Boolean(input?.agent_id || input?.agent_type || input?.teammate_name);
if (tool === 'Bash' && isTeammate && /(?:^|[\s;&|()`$'"{/\\])merge-green\.sh\b/.test(command)) {
  block('Only the lead runs scripts/merge-green.sh (ADR-0018). Message the lead that your task is green.');
}

// True only for one plain call of a green script: no chaining, redirection, substitution or
// environment prefix, so nothing else can ride along. A quoted message may mention git.
function isGreenScriptCall(text) {
  const trimmed = text.trim();
  let quote = '';
  let first = '';
  let inFirst = true;
  for (const ch of trimmed) {
    if (quote) {
      if (ch === quote) quote = '';
      else if (quote === '"' && '$`\\'.includes(ch)) return false;
    } else if (ch === '"' || ch === "'") {
      if (inFirst) return false;
      quote = ch;
    } else if (';&|<>()$`\\\n*?[]{}~!#'.includes(ch)) {
      return false;
    } else if (/\s/.test(ch)) {
      inFirst = false;
    } else if (inFirst) {
      first += ch;
    }
  }
  if (quote) return false;
  const root = process.env.CLAUDE_PROJECT_DIR;
  return ['commit-green.sh', 'merge-green.sh'].some((name) =>
    [`scripts/${name}`, `./scripts/${name}`, ...(root ? [`${root}/scripts/${name}`] : [])].includes(first),
  );
}
if (tool === 'Bash' && isGreenScriptCall(command)) process.exit(0);

// Start of a (sub)command or of a path to it, incl. sh -c '…', $(…), /usr/bin/git and \git.
const START = String.raw`(?:^|[\s;&|()\x60$'"{/\\])`;
const GIT_OPTS = String.raw`(?:\s+(?:-C\s+\S+|-c\s+\S+|--git-dir(?:=|\s+)\S+|--work-tree(?:=|\s+)\S+|--[\w-]+|-[A-Za-z]))*`;
const GIT = `${START}git["']?${GIT_OPTS}`;
const rules = [
  { re: new RegExp(String.raw`${GIT}\s+push\b[^;&|]*(?:\s--force(?:-with-lease|-if-includes)?\b|\s-[A-Za-z]*f[A-Za-z]*\b|\s\+\S)`), why: FORCE_WHY },
  { re: new RegExp(String.raw`${GIT}\s+push\b[^;&|]*[\s:/]main(?=[\s'";&|)]|$)`), why: MAIN_WHY },
  { re: new RegExp(String.raw`${GIT}\s+(?:commit|push|send-pack|http-push)\b`), why: GIT_WHY },
  { re: new RegExp(String.raw`${START}git["']?\s[^;&|]*(?:-c\s+alias\.|\bconfig\b[^;&|]*\balias\.)`), why: GIT_WHY },
  {
    re: new RegExp(
      String.raw`${START}(?:rm|unlink|shred|git\s+rm)\b[^;&|]*?(?:\.(?:test|spec)\.[cm]?[jt]sx?\b|(?:^|[\s/'"])test_[\w-]*\.py\b|(?:^|[\s/'"])tests(?:/|\s|$|['"]))`,
    ),
    why: 'Deleting tests is forbidden (ROADMAP §1.1: never delete, skip or weaken a failing test).',
  },
  {
    re: new RegExp(String.raw`${START}find\b[^;&|]*\btests?\b[^;&|]*\s-delete\b`),
    why: 'Deleting tests is forbidden (ROADMAP §1.1).',
  },
];

if (now >= FREEZE) {
  // A deploy tool in command position, so `cat vercel.json` or `grep render app` still work.
  const RUNNER = String.raw`(?:(?:sudo|command|exec|env|\w+=\S*|npx|bunx|pnpm\s+(?:dlx|exec)|yarn\s+(?:dlx|exec)|npm\s+exec|-\S+)\s+)*`;
  const CMD = String.raw`(?:^|[;&|()\x60\n{'"]\s*)${RUNNER}(?:\S*/)?`;
  const END = String.raw`(?=[\s'")&|;]|$)`;
  rules.push({
    re: new RegExp(
      [
        String.raw`${CMD}(?:vercel|netlify|flyctl|fly|wrangler)${END}`,
        String.raw`${CMD}render\s+(?:deploys?|services|blueprints?|restart)\b`,
        String.raw`${CMD}gh\s+workflow\s+run\b`,
        String.raw`${CMD}make\s+deploy\b`,
        String.raw`api\.render\.com/deploy/`,
        String.raw`api\.vercel\.com/\S*(?:deployments|integrations/deploy)`,
        String.raw`api\.netlify\.com/(?:build_hooks|api/v1/(?:sites|deploys))`,
      ].join('|'),
    ),
    why: FREEZE_WHY,
  });
}

for (const { re, why } of rules) {
  if (re.test(command)) block(why);
}
process.exit(0);
