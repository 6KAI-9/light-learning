#!/usr/bin/env node
// Who may commit what: reads the ownership table in CLAUDE.md (ADR-0017). Lead-owned.
//   node scripts/ownership.mjs <role> <path-to-CLAUDE.md>   NUL-separated files on stdin
// Exit 0: the role owns every file. Exit 1: lists the files it doesn't own. Exit 2: bad usage.
// Tests: tests/tooling/commit-green.test.ts.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const ROLES = ['lead', 'contracts-drafter', 'core-engine', 'core-tools', 'app', 'server', 'reviewer', 'research'];

export function parseOwnership(markdown) {
  const section = markdown.split(/^## Ownership/m)[1]?.split(/^\*\*Entry points|^## /m)[0] ?? '';
  const rows = [];
  for (const line of section.split('\n')) {
    if (!line.startsWith('|') || /^\|\s*(Path\s*\||-)/.test(line)) continue;
    const [pathCell = '', ownerCell = ''] = line.split('|').slice(1).map((c) => c.trim());
    const owners = ownerCell.replace(/`[^`]*`/g, '');
    const roles = ROLES.filter((r) => new RegExp(`(^|[^\\w-])${r}($|[^\\w-])`).test(owners));
    for (const [, pattern] of pathCell.replace(/\([^)]*\)/g, '').matchAll(/`([^`]+)`/g)) {
      rows.push({ pattern, roles });
    }
  }
  return rows;
}

function matches(pattern, file) {
  if (pattern.endsWith('/')) return file.startsWith(pattern);
  if (pattern.includes('*')) {
    const re = new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replaceAll('*', '[^/]*')}$`);
    return re.test(file);
  }
  return file === pattern;
}

// The most specific row wins, so `docs/reviews/` overrides `docs/`.
export function rolesFor(file, rows) {
  const hits = rows.filter((r) => matches(r.pattern, file)).sort((a, b) => b.pattern.length - a.pattern.length);
  return hits[0]?.roles ?? [];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [role, claudeMd] = process.argv.slice(2);
  if (!ROLES.includes(role) || !claudeMd) {
    console.error(`unknown role "${role ?? ''}" (use one of: ${ROLES.join(', ')})`);
    process.exit(2);
  }
  const rows = parseOwnership(readFileSync(claudeMd, 'utf8'));
  const files = readFileSync(0, 'utf8').split('\0').filter(Boolean);
  const outside = files.filter((f) => !rolesFor(f, rows).includes(role));
  for (const f of outside) console.error(`  ${f} (owner: ${rolesFor(f, rows).join(' or ') || 'no agent'})`);
  process.exit(outside.length ? 1 : 0);
}
