// Row 39, UI-1, ADR-0035 (3) and (9): the three colour themes in app/styles/tokens.css meet WCAG 2.1 AA
// for every pair the ADR lists, and no hex colour appears in app/ outside tokens.css.
// The pair lists below are copied from ADR-0035 (9), not from the stylesheet. The expected thresholds
// are WCAG 2.1 (1.4.3 text 4.5:1, 1.4.11 controls and icons 3:1); contrast is computed with the WCAG
// relative-luminance formula, which this file implements itself.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..');
const TOKENS = path.join(ROOT, 'app', 'styles', 'tokens.css');

const CONTRACT = [
  'color-bg', 'color-surface', 'color-surface-raised', 'color-text', 'color-text-muted', 'color-border',
  'color-input-border', 'color-primary', 'color-primary-hover', 'color-on-primary', 'color-link', 'color-focus',
  'color-success', 'color-on-success', 'color-warning', 'color-on-warning', 'color-danger', 'color-on-danger',
  'color-notice-bg', 'color-notice-text',
] as const;

// [foreground, background] pairs, ADR-0035 (9).
const TEXT_PAIRS: [string, string][] = [
  ['color-text', 'color-bg'],
  ['color-text', 'color-surface'],
  ['color-text', 'color-surface-raised'],
  ['color-text-muted', 'color-bg'],
  ['color-text-muted', 'color-surface'],
  ['color-on-primary', 'color-primary'],
  ['color-on-primary', 'color-primary-hover'],
  ['color-link', 'color-bg'],
  ['color-link', 'color-surface'],
  ['color-on-success', 'color-success'],
  ['color-on-warning', 'color-warning'],
  ['color-on-danger', 'color-danger'],
  ['color-notice-text', 'color-notice-bg'],
];
const CONTROL_PAIRS: [string, string][] = [
  ['color-focus', 'color-bg'],
  ['color-focus', 'color-surface'],
  ['color-input-border', 'color-bg'],
  ['color-primary', 'color-bg'],
];

const THEMES = [
  { name: 'light', selector: ':root[data-theme="light"]' },
  { name: 'dark', selector: ':root[data-theme="dark"]' },
  { name: 'contrast', selector: ':root[data-theme="contrast"]' },
] as const;

// ---------------------------------------------------------------- helpers (self-tested below)

export function expandHex(hex: string): string {
  const h = hex.toLowerCase();
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
}

/** WCAG 2.1 relative luminance of a 6-digit hex colour. */
export function luminance(hex: string): number {
  const channel = (offset: number) => {
    const c = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function stripComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Custom properties declared by every innermost block whose selector list includes `selector`. */
function themeVariables(css: string, selector: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const block of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (block[1] ?? '').split(',').map((s) => s.trim().replace(/\s+/g, ' '));
    if (!selectors.includes(selector)) continue;
    for (const decl of (block[2] ?? '').matchAll(/--([\w-]+)\s*:\s*([^;]+);?/g)) vars[decl[1] ?? ''] = (decl[2] ?? '').trim();
  }
  return vars;
}

const HEX = /(?<![\w&#/.-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w-])/g;

/** Hex colours in source text. Skips comments, `&#123;` entities, hashes and URL or route fragments. */
export function findHexColours(text: string): string[] {
  const found: string[] = [];
  const lines = stripComments(text).split('\n');
  for (const line of lines) {
    if (/^\s*\/\//.test(line)) continue;
    for (const m of line.matchAll(HEX)) {
      const before = line.slice(0, m.index);
      // An in-page anchor such as href="#add" or to="#bed" is a fragment, not a colour.
      if (/(href|to|hash|from|location|url)\s*[:=]?\s*[({"'`]*$/i.test(before)) continue;
      found.push(m[0]);
    }
  }
  return found;
}

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const rel = (file: string) => path.relative(ROOT, file).split(path.sep).join('/');

// ---------------------------------------------------------------- the scanner and contrast code, self-checked

describe('[row 39] the checking code itself', () => {
  test('contrast is the WCAG ratio: black on white is 21, equal colours are 1, #767676 on white is about 4.54', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#336699', '#336699')).toBeCloseTo(1, 5);
    expect(contrast('#767676', '#ffffff')).toBeGreaterThan(4.5);
    expect(contrast('#777777', '#ffffff')).toBeLessThan(4.6);
    expect(contrast('#757575', '#ffffff')).toBeGreaterThan(4.5);
    expect(contrast('#949494', '#ffffff')).toBeLessThan(4.5);
  });

  test('the hex scan finds colours and ignores entities, hashes, anchors, route fragments and comments', () => {
    expect(findHexColours('color: #0B4EA2;')).toEqual(['#0B4EA2']);
    expect(findHexColours("const c = '#fff';")).toEqual(['#fff']);
    expect(findHexColours('background: #12345678;')).toEqual(['#12345678']);
    expect(findHexColours('&#8594; arrow &#x2713; tick')).toEqual([]);
    expect(findHexColours('const id = "sha256#abcdef";')).toEqual([]);
    expect(findHexColours('<a href="#add">x</a>')).toEqual([]);
    expect(findHexColours("router.go('/faq#bed')")).toEqual([]);
    expect(findHexColours('/* #123456 */ // #abcdef\nx: 1;')).toEqual([]);
    expect(findHexColours('const n = 0x123456; const ratio = 4.5;')).toEqual([]);
  });
});

// ---------------------------------------------------------------- the three themes

describe('[row 39] app/styles/tokens.css', () => {
  test('exists', () => {
    expect(existsSync(TOKENS), 'app/styles/tokens.css must exist (UI-1)').toBe(true);
  });

  const css = existsSync(TOKENS) ? readFileSync(TOKENS, 'utf8') : '';

  for (const theme of THEMES) {
    describe(`${theme.name} theme`, () => {
      const vars = themeVariables(css, theme.selector);
      const hex = (name: string) => vars[name]?.toLowerCase();

      test(`defines every contract token as a 6-digit hex (ADR-0035 (9))`, () => {
        const bad = CONTRACT.filter((name) => !/^#[0-9a-f]{6}$/i.test(vars[name] ?? ''));
        expect(bad, `tokens missing or not 6-digit hex in ${theme.selector}`).toEqual([]);
      });

      test.each(TEXT_PAIRS)('text pair %s on %s is at least 4.5:1', (fg, bg) => {
        expect(hex(fg), `--${fg} in ${theme.name}`).toBeDefined();
        expect(hex(bg), `--${bg} in ${theme.name}`).toBeDefined();
        const ratio = contrast(hex(fg)!, hex(bg)!);
        expect(ratio, `${fg} ${hex(fg)} on ${bg} ${hex(bg)} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      });

      test.each(CONTROL_PAIRS)('control or icon pair %s on %s is at least 3:1', (fg, bg) => {
        expect(hex(fg), `--${fg} in ${theme.name}`).toBeDefined();
        expect(hex(bg), `--${bg} in ${theme.name}`).toBeDefined();
        const ratio = contrast(hex(fg)!, hex(bg)!);
        expect(ratio, `${fg} ${hex(fg)} on ${bg} ${hex(bg)} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(3);
      });
    });
  }

  test('the three themes are really different (dark and contrast are not copies of light)', () => {
    const light = themeVariables(css, ':root[data-theme="light"]');
    for (const other of ['dark', 'contrast']) {
      const vars = themeVariables(css, `:root[data-theme="${other}"]`);
      expect(vars['color-bg'], `${other} background`).toBeDefined();
      expect(vars['color-bg']?.toLowerCase()).not.toBe(light['color-bg']?.toLowerCase());
    }
  });
});

// ---------------------------------------------------------------- no hex outside tokens.css

describe('[row 39] no hex colour in app/ outside tokens.css (ADR-0035 (3))', () => {
  const tokenHex = new Set(findHexColours(existsSync(TOKENS) ? readFileSync(TOKENS, 'utf8') : '').map(expandHex));

  const sources = walk(path.join(ROOT, 'app')).filter((file) => {
    const r = rel(file);
    if (!/\.(ts|tsx|css)$/.test(r)) return false;
    if (r === 'app/styles/tokens.css') return false;
    if (/\.test\.(ts|tsx)$/.test(r)) return false;
    if (r.startsWith('app/public/')) return false; // SVG and other static files keep their own fills
    return true;
  });

  test('there are source files to scan', () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  const EXCEPTIONS = new Set(['app/sw.ts']);
  test('no component, screen, stylesheet or provider contains a hex colour', () => {
    const offenders = sources
      .filter((file) => !EXCEPTIONS.has(rel(file)))
      .flatMap((file) => findHexColours(readFileSync(file, 'utf8')).map((hex) => `${rel(file)}: ${hex}`));
    expect(offenders).toEqual([]);
  });

  test('app/sw.ts (offline fallback page) uses only values that also appear in tokens.css', () => {
    const file = path.join(ROOT, 'app', 'sw.ts');
    const used = findHexColours(readFileSync(file, 'utf8')).map(expandHex);
    const stray = used.filter((hex) => !tokenHex.has(hex));
    expect(stray, 'sw.ts colours not found in tokens.css').toEqual([]);
  });

  test('app/index.html (theme-color meta, pre-paint background) uses only values that also appear in tokens.css', () => {
    const html = readFileSync(path.join(ROOT, 'app', 'index.html'), 'utf8');
    const used = findHexColours(html).map(expandHex);
    const stray = used.filter((hex) => !tokenHex.has(hex));
    expect(stray, 'index.html colours not found in tokens.css').toEqual([]);
  });
});
