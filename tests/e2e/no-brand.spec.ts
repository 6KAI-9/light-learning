// Row 41, UI-2: the production build (dist/, not docs/) must not look like another organisation's sign-on page.
// FEATURES_V3 section 0 rule 2: no whole word `citi`, `citibank` or `citigroup`, and no phrase "sign on",
// case-insensitive and word-bounded, so ordinary words such as "citizen" and "cities" pass.
// Runs after the e2e webServer has built dist/. It reads every text file the build shipped.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const DIST = path.resolve('dist');
const TEXT_FILE = /\.(html|js|mjs|css|json|webmanifest|svg|txt|xml)$/i;

export const BRAND = /\bciti(bank|group)?\b/i;
export const SIGN_ON = /\bsign\s+on\b/i;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function hits(text: string): string[] {
  const found: string[] = [];
  for (const [label, pattern] of [['brand word', BRAND], ['"sign on"', SIGN_ON]] as const) {
    const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
    for (const m of text.matchAll(new RegExp(pattern.source, flags))) {
      const at = m.index ?? 0;
      found.push(`${label}: …${text.slice(Math.max(0, at - 30), at + 40).replace(/\s+/g, ' ')}…`);
    }
  }
  return found;
}

test('[row 41] the matcher itself: brand words and "sign on" match, citizen and cities do not', () => {
  for (const bad of ['Citi', 'CITI', 'Citibank', 'citigroup', 'Powered by Citi.', 'a Citi-style page', 'Sign On', 'please sign  on here', 'SIGN ON']) {
    expect(hits(bad).length, `should match: ${bad}`).toBeGreaterThan(0);
  }
  for (const fine of ['citizen', 'Citizens', 'cities', 'city', 'Cities in Andhra Pradesh', 'significant', 'design on a wall', 'sign one', 'sign-in', 'Sign in', 'sign up']) {
    expect(hits(fine), `should not match: ${fine}`).toEqual([]);
  }
});

test('[row 41] the production build exists and has text files to scan', () => {
  expect(existsSync(DIST), 'dist/ must exist: this spec runs after `vite build`').toBe(true);
  const files = walk(DIST).filter((file) => TEXT_FILE.test(file));
  expect(files.some((file) => file.endsWith('index.html'))).toBe(true);
  expect(files.some((file) => file.endsWith('.js'))).toBe(true);
  expect(files.some((file) => file.endsWith('.css'))).toBe(true);
  expect(files.some((file) => file.endsWith('.webmanifest'))).toBe(true);
});

test('[row 41] no file in dist/ holds the word citi, citibank, citigroup or the phrase "sign on"', () => {
  const offenders = walk(DIST)
    .filter((file) => TEXT_FILE.test(file))
    .flatMap((file) => hits(readFileSync(file, 'utf8')).map((hit) => `${path.relative(DIST, file)} ${hit}`));
  expect(offenders).toEqual([]);
});
