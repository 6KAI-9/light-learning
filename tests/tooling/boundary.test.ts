// Proves the ROADMAP §7 boundary rules in eslint.config.js actually fire (ADR-0013).
import { ESLint } from 'eslint';
import { describe, expect, test } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function rulesHit(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? m.message);
}

describe('screens may import only app/core and provider interfaces', () => {
  test('a concrete provider in impl/ is rejected', async () => {
    const hits = await rulesHit("import { BrowserTts } from '../providers/voice-out/impl/browser';\nexport { BrowserTts };\n", 'app/screens/Interview.tsx');
    expect(hits).toContain('no-restricted-imports');
  });

  test('a provider interface and app/core are allowed', async () => {
    const code = "import type { VoiceOut } from '../providers/voice-out';\nimport { rank } from '../core/ranking';\nexport type { VoiceOut };\nexport { rank };\n";
    expect(await rulesHit(code, 'app/screens/Matches.tsx')).not.toContain('no-restricted-imports');
  });

  test('storage directly from a screen is rejected', async () => {
    const hits = await rulesHit("import Dexie from 'dexie';\nexport { Dexie };\n", 'app/screens/Profiles.tsx');
    expect(hits).toContain('no-restricted-imports');
  });
});

describe('app/core is pure, deterministic logic on an injected clock', () => {
  test.each([
    ['Date.now()', 'export const t = Date.now();\n'],
    ['new Date() with no arguments', 'export const t = new Date();\n'],
    ['Date() called as a function', 'export const t = Date();\n'],
    ['Math.random()', 'export const r = Math.random();\n'],
  ])('%s is rejected', async (_label, code) => {
    expect(await rulesHit(code, 'app/core/timing/state.ts')).toContain('no-restricted-syntax');
  });

  test('parsing an official date is allowed', async () => {
    const hits = await rulesHit("export const opens = new Date('2026-11-20T11:00:00+05:30');\n", 'app/core/timing/state.ts');
    expect(hits).not.toContain('no-restricted-syntax');
  });

  test.each([
    ['react', "import { useState } from 'react';\nexport { useState };\n"],
    ['a provider', "import { x } from '../providers/storage';\nexport { x };\n"],
    ['a screen', "import { y } from '../screens/Home';\nexport { y };\n"],
  ])('importing %s is rejected', async (_label, code) => {
    expect(await rulesHit(code, 'app/core/engine/status.ts')).toContain('no-restricted-imports');
  });
});
