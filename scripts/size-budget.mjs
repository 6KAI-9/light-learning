#!/usr/bin/env node
// App code size budget (APP-4, row 35): gzip size of the JS, CSS and HTML in dist/,
// excluding audio and data/language packs. Lead-owned.
// Writes metrics/perf.json -> app_size. Fails only when SIZE_BUDGET_ENFORCE=1 (make gate-p7).
// `measureAppSize` is exported so tests/tooling/app-size.test.ts ([row 35]) measures the same way.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
export const BUDGET_BYTES = 400_000; // "under 400 KB compressed" (PRD APP-4, raised from 200 KB by ADR-0037), read as 400,000 bytes gzip
const CODE = /\.(m?js|css|html)$/;
const EXCLUDED_DIRS = new Set(['packs', 'audio']);

/**
 * Gzip size of every JS, CSS and HTML file under `dir`, skipping pack and audio folders.
 * File names are relative to `relativeTo` (the repo root for dist/, so metrics stay stable).
 * @param {string} dir
 * @param {string} [relativeTo]
 * @returns {{ total: number, files: { file: string, gzip_bytes: number }[] }}
 */
export function measureAppSize(dir, relativeTo = dir) {
  const files = [];
  const walk = (current) => {
    for (const name of readdirSync(current)) {
      const full = path.join(current, name);
      if (statSync(full).isDirectory()) {
        if (!EXCLUDED_DIRS.has(name)) walk(full);
      } else if (CODE.test(name)) {
        files.push({ file: path.relative(relativeTo, full), gzip_bytes: gzipSync(readFileSync(full), { level: 9 }).length });
      }
    }
  };
  walk(dir);
  return { total: files.reduce((sum, f) => sum + f.gzip_bytes, 0), files };
}

function main() {
  if (!existsSync(DIST)) {
    console.error('size-budget: dist/ not found. Run `npm run build` first.');
    process.exit(1);
  }
  const { total, files } = measureAppSize(DIST, ROOT);
  const perfPath = path.join(ROOT, 'metrics', 'perf.json');
  const perf = existsSync(perfPath) ? JSON.parse(readFileSync(perfPath, 'utf8')) : {};
  perf.app_size = { gzip_bytes: total, budget_bytes: BUDGET_BYTES, within_budget: total < BUDGET_BYTES, files, source: 'scripts/size-budget.mjs' };
  writeFileSync(perfPath, JSON.stringify(perf, null, 2) + '\n');

  const kb = (n) => (n / 1000).toFixed(1);
  console.log(`size-budget: app code ${kb(total)} kB gzip (budget ${kb(BUDGET_BYTES)} kB) across ${files.length} files -> metrics/perf.json`);
  if (total >= BUDGET_BYTES) {
    console.error(`size-budget: OVER BUDGET by ${kb(total - BUDGET_BYTES)} kB (row 35, APP-4)`);
    if (process.env.SIZE_BUDGET_ENFORCE === '1') process.exit(1);
  }
}

const invokedDirectly = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invokedDirectly) main();
