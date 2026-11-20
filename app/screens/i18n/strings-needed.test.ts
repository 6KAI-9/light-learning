// Every fixed string a student screen asks for must be listed for the data sheet, because a
// key missing from the language packs shows up on screen as [key] (LNG-1).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..');
const SCREENS = [path.join(ROOT, 'student'), path.join(ROOT, 'state'), path.join(ROOT, 'shell')];

function parseRow(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (const char of line) {
    if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += char;
  }
  cells.push(cell);
  return cells;
}

const [header = '', ...lines] = readFileSync(path.join(ROOT, 'i18n/strings-needed.csv'), 'utf8').trim().split('\n');
const rows = lines.map(parseRow);
const listed = new Set(rows.map((row) => row[0]));

const source = SCREENS.flatMap((dir) =>
  readdirSync(dir)
    .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
    .map((name) => readFileSync(path.join(dir, name), 'utf8')),
).join('\n');

describe('strings-needed.csv', () => {
  test('uses the columns of the strings tab (CONTRACTS §2.2.9)', () => {
    expect(header).toBe('key,category,text_en,slots,spoken_without_numbers_en');
    for (const row of rows) expect(row, row[0]).toHaveLength(5);
  });

  test('lists every fixed key the student screens use', () => {
    // The lookahead skips the file name 'ui.json', which is not a language key.
    const used = [...source.matchAll(/'((?:ui|common|timing)\.(?!json')[a-z_]+)'/g)].map((match) => match[1]);
    expect(used.length).toBeGreaterThan(20);
    expect(used.filter((key) => !listed.has(key))).toEqual([]);
  });

  test('lists every key the screens build from a type name', () => {
    for (const fix of ['document', 'action', 'wait', 'exam']) expect(listed).toContain(`ui.fix_${fix}`);
    for (const outcome of ['pass', 'fail', 'unknown']) expect(listed).toContain(`ui.outcome_${outcome}`);
    for (const state of ['open_now', 'closing_soon', 'rolling', 'opens_later', 'closed_this_cycle']) {
      expect(listed).toContain(`timing.${state}`);
    }
  });

  test('a sentence with a slot also has a whole sentence without the number (VOI-3)', () => {
    for (const row of rows.filter((candidate) => candidate[3])) expect(row[4], row[0]).not.toBe('');
  });
});
