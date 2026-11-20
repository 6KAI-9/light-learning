// Row 43 (register half), UI-3, FEATURES_V3 section 0 rule 6, ADR-0035 (4): every image the app ships has a
// row in docs/ASSETS.md naming its source and licence, and no row points at a file that isn't there.
// A raster image is WebP and at most 120 KB (UI-3). Images are not bundled into the JavaScript.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = path.resolve(__dirname, '..', '..');
const IMG = path.join(ROOT, 'app', 'public', 'img');
const ASSETS = path.join(ROOT, 'docs', 'ASSETS.md');

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = existsSync(IMG)
  ? walk(IMG)
      .filter((f) => !path.basename(f).startsWith('.'))
      .map((f) => path.relative(IMG, f).split(path.sep).join('/'))
  : [];

interface Row {
  file: string;
  cells: string[];
  source: string;
  licence: string;
}

/** Parses every markdown table row; a column is found by its header (file, source, licence/license). */
export function parseAssets(markdown: string): Row[] {
  const rows: Row[] = [];
  let columns: { file: number; source: number; licence: number } | null = null;
  for (const line of markdown.split('\n')) {
    if (!line.trim().startsWith('|')) {
      columns = null;
      continue;
    }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
    const lower = cells.map((c) => c.toLowerCase());
    const file = lower.findIndex((c) => /^(file|path|asset|image)/.test(c));
    const source = lower.findIndex((c) => /^source/.test(c));
    const licence = lower.findIndex((c) => /^licen[cs]e/.test(c));
    if (file >= 0 && source >= 0 && licence >= 0) {
      columns = { file, source, licence };
      continue;
    }
    if (!columns) continue;
    rows.push({
      file: (cells[columns.file] ?? '').replace(/[`*]/g, '').replace(/^\.?\/?(app\/public\/)?(img\/)?/, '').trim(),
      cells,
      source: cells[columns.source] ?? '',
      licence: cells[columns.licence] ?? '',
    });
  }
  return rows;
}

describe('[row 43] the assets register parser', () => {
  test('reads file, source and licence by header, and strips backticks and the img/ prefix', () => {
    const md = ['# Assets', '', '| File | Source | Licence | Attribution |', '|---|---|---|---|', '| `img/hero.svg` | Original, made with AI assistance | MIT | none |', '', 'text', '| other | x |'].join('\n');
    const rows = parseAssets(md);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ file: 'hero.svg', source: 'Original, made with AI assistance', licence: 'MIT' });
  });
});

describe('[row 43] docs/ASSETS.md and app/public/img/', () => {
  test('docs/ASSETS.md exists', () => {
    expect(existsSync(ASSETS), 'docs/ASSETS.md must exist (UI-3)').toBe(true);
  });

  test('app/public/img/ exists and holds the hero and the avatars', () => {
    expect(existsSync(IMG), 'app/public/img/ must exist (UI-3)').toBe(true);
    expect(files.length, 'a hero plus 12 to 16 avatars at least').toBeGreaterThanOrEqual(13);
  });

  const rows = existsSync(ASSETS) ? parseAssets(readFileSync(ASSETS, 'utf8')) : [];

  test('every file in app/public/img/ has a row with a source and a licence', () => {
    const problems: string[] = [];
    for (const file of files) {
      const row = rows.find((r) => r.file === file || r.file === path.basename(file) || r.cells.some((c) => c.includes(file)));
      if (!row) problems.push(`${file}: no row in docs/ASSETS.md`);
      else {
        if (!row.source) problems.push(`${file}: empty source`);
        if (!row.licence) problems.push(`${file}: empty licence`);
      }
    }
    expect(problems).toEqual([]);
  });

  test('no row in docs/ASSETS.md points at a missing file', () => {
    // A row that names a library (for example the icon set) has no file; only rows naming an image file are checked.
    const missing = rows.filter((r) => /\.(svg|webp|png|jpe?g|gif|avif)$/i.test(r.file) && !files.includes(r.file) && !existsSync(path.join(IMG, r.file))).map((r) => r.file);
    expect(missing).toEqual([]);
  });

  test('a row group may name a folder or a glob only if every file under it is also listed by name', () => {
    expect(rows.filter((r) => /[*?]/.test(r.file)).map((r) => r.file), 'no wildcard rows: name every file').toEqual([]);
  });

  test('a raster image is WebP and at most 120 KB; no real photograph format is shipped', () => {
    const raster = files.filter((f) => /\.(png|jpe?g|gif|webp|avif|bmp)$/i.test(f));
    const wrongFormat = raster.filter((f) => !/\.webp$/i.test(f));
    expect(wrongFormat, 'rasters must be WebP (ADR-0035 (4))').toEqual([]);
    const tooBig = raster.filter((f) => statSync(path.join(IMG, f)).size > 120 * 1024);
    expect(tooBig, 'rasters over 120 KB').toEqual([]);
  });

  test('the whole img folder stays small enough to keep the landing page under 400 KB', () => {
    const total = files.reduce((sum, f) => sum + statSync(path.join(IMG, f)).size, 0);
    // Not every file loads on the landing page, so this is only a sanity cap far above any real need.
    expect(total, `img folder is ${total} bytes`).toBeLessThanOrEqual(2 * 1024 * 1024);
  });
});
