// Shared helpers for the fixture generator (CONTRACTS §7). Everything here is test scaffolding.
import { createHash } from 'node:crypto';

export const DEMO_CLOCK = '2026-11-23T11:00:00+05:30';
export const D = '2026-11-23';
export const DATE_CHECKED = '2026-11-16';
export const INITIALS = ['FX', 'FY'];
export const DISTRICT_ONE = 'fixture_district_one';
export const DISTRICT_TWO = 'fixture_district_two';
export const PACK_ONE = `${DISTRICT_ONE}-v1`;
export const PACK_TWO = `${DISTRICT_TWO}-v1`;

const DAY_MS = 86_400_000;

/** The calendar date `offset` days from the demo date D. */
export function day(offset) {
  return new Date(Date.parse(`${D}T00:00:00Z`) + offset * DAY_MS).toISOString().slice(0, 10);
}

export function sha256(data) {
  return createHash('sha256').update(data).digest('hex');
}

/** `quote_language` appears only where the sheet tab has that column: conditions (CONTRACTS §3.2). */
export function source(slug, language = null) {
  const quote =
    language === 'hi'
      ? `FIXTURE QUOTE: नमूना नियम ${slug}।`
      : `FIXTURE QUOTE: sample rule text for ${slug}.`;
  return {
    url: `https://fixture.invalid/${slug}`,
    quote,
    ...(language ? { quote_language: language } : {}),
    date_checked: DATE_CHECKED,
  };
}

/** Stable JSON text: two-space indent and a final newline. */
export function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * Hash of a pack: SHA-256 over one `<path>\n<sha256>\n` line pair per listed file, sorted by
 * path. The manifest is never listed, so the hash has no build timestamp in it (CONTRACTS §3.1).
 */
export function contentHash(files) {
  const lines = [...files]
    .sort((x, y) => (x.path < y.path ? -1 : 1))
    .map((file) => `${file.path}\n${file.sha256}\n`)
    .join('');
  return sha256(lines);
}

/** Turns `{path: text or Buffer}` into the manifest's file list. */
export function fileList(contents) {
  return Object.entries(contents)
    .map(([path, body]) => ({
      path,
      bytes: Buffer.byteLength(body),
      sha256: sha256(body),
    }))
    .sort((x, y) => (x.path < y.path ? -1 : 1));
}
