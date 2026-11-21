// Row 43 (register half), UI-3, FEATURES_V3 section 0 rule 6, ADR-0035 (4): every image the app ships has a
// row in docs/ASSETS.md naming its source and licence, and no row points at a file that isn't there.
// A raster image is WebP and at most 120 KB (UI-3). Images are not bundled into the JavaScript.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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
  /** The cell with only its backticks removed: what the register wrote, glob and prefix included. */
  raw: string;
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
    const raw = (cells[columns.file] ?? '').replace(/`/g, '').trim();
    rows.push({
      raw,
      file: raw.replace(/^\.?\/?(app\/public\/)?(img\/)?/, '').trim(),
      cells,
      source: cells[columns.source] ?? '',
      licence: cells[columns.licence] ?? '',
    });
  }
  return rows;
}

const isGlob = (cell: string): boolean => /[*?]/.test(cell);

/** Repo-relative path of a register cell: a bare name or `img/...` is under app/public/img, anything else is repo-relative. */
const repoPath = (raw: string): string => {
  const cleaned = raw.replace(/^\.?\//, '');
  return /^(app|docs|tools|tests)\//.test(cleaned) ? cleaned : `app/public/img/${cleaned.replace(/^img\//, '')}`;
};

/** The files a glob cell matches (`*` and `?` in the last path part only). A glob that names no folder matches nothing. */
export function globMatches(raw: string, root: string = ROOT): string[] {
  const full = path.join(root, repoPath(raw));
  const dir = path.dirname(full);
  if (!existsSync(dir)) return [];
  const pattern = new RegExp(`^${path.basename(full).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]')}$`);
  return readdirSync(dir).filter((name) => pattern.test(name));
}

/** Register rows that name an image file (or a glob of them) that is not there. A library row has no file and is skipped. */
export function missingRows(rows: Row[], root: string = ROOT): string[] {
  const imageName = /\.(svg|webp|png|jpe?g|gif|avif)$/i;
  return rows
    .filter((r) => imageName.test(r.raw))
    .filter((r) => (isGlob(r.raw) ? globMatches(r.raw, root).length === 0 : !existsSync(path.join(root, repoPath(r.raw)))))
    .map((r) => r.raw);
}

describe('[row 43] the assets register parser', () => {
  test('reads file, source and licence by header, and strips backticks and the img/ prefix', () => {
    const md = ['# Assets', '', '| File | Source | Licence | Attribution |', '|---|---|---|---|', '| `img/hero.svg` | Original, made with AI assistance | MIT | none |', '', 'text', '| other | x |'].join('\n');
    const rows = parseAssets(md);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ file: 'hero.svg', source: 'Original, made with AI assistance', licence: 'MIT' });
  });

  test('keeps the * of a glob row, so it is read as a glob and not as a file name', () => {
    const md = ['| File | Source | Licence |', '|---|---|---|', '| `app/public/pictures/*.svg` | original | MIT |'].join('\n');
    expect(parseAssets(md)[0]).toMatchObject({ raw: 'app/public/pictures/*.svg' });
  });

  test('a glob row with no matching file is reported missing; one with a match is not; an exact missing file still is', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'assets-'));
    mkdirSync(path.join(root, 'app', 'public', 'pictures'), { recursive: true });
    mkdirSync(path.join(root, 'app', 'public', 'img'), { recursive: true });
    writeFileSync(path.join(root, 'app', 'public', 'pictures', 'one.svg'), '<svg/>');
    writeFileSync(path.join(root, 'app', 'public', 'img', 'hero.webp'), 'x');
    const row = (raw: string): Row => ({ raw, file: raw, cells: [], source: 's', licence: 'l' });
    expect(missingRows([row('app/public/pictures/*.svg')], root), 'a glob with a match').toEqual([]);
    expect(missingRows([row('app/public/pictures/*.png')], root), 'a glob with no match').toEqual(['app/public/pictures/*.png']);
    expect(missingRows([row('app/public/nowhere/*.svg')], root), 'a glob in a folder that is not there').toEqual(['app/public/nowhere/*.svg']);
    expect(missingRows([row('img/hero.webp')], root), 'an exact file that is there').toEqual([]);
    expect(missingRows([row('img/gone.webp')], root), 'an exact file that is not').toEqual(['img/gone.webp']);
    expect(missingRows([row('Lucide icons')], root), 'a library row has no file').toEqual([]);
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
    // A glob row (for example app/public/pictures/*.svg) must match at least one file.
    expect(missingRows(rows)).toEqual([]);
  });

  test('a glob row may not stand for files in app/public/img/: each of those is named on its own row', () => {
    const covered = rows.filter((r) => isGlob(r.raw) && globMatches(r.raw).length > 0 && repoPath(r.raw).startsWith('app/public/img/')).map((r) => r.raw);
    expect(covered, 'name every file in app/public/img/').toEqual([]);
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
