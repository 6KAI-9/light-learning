#!/usr/bin/env node
// Cold-open time (PRD "Performance": cold open in airplane mode under 3 s; recorded in
// metrics/perf.json). The row 1 e2e test (tests/e2e/offline-reload.spec.ts) measures it in Chromium
// with a slowed CPU and writes metrics/.raw/cold-open.json; this script records it in
// metrics/perf.json -> cold_open. Lead-owned; runs in the report stage.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW_FILE = path.join(ROOT, 'metrics', '.raw', 'cold-open.json');
const PERF_FILE = path.join(ROOT, 'metrics', 'perf.json');
export const COLD_OPEN_LIMIT_MS = 3_000; // PRD Performance

/** The measurement in perf.json form, or null when it is missing or malformed. */
export function summariseColdOpen(raw) {
  const ms = raw?.cold_open_ms;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return null;
  const slowdown = typeof raw.cpu_slowdown === 'number' ? raw.cpu_slowdown : null;
  const browser = typeof raw.browser === 'string' ? raw.browser : 'a browser';
  const viewport = typeof raw.viewport === 'string' ? ` at ${raw.viewport}` : '';
  return {
    ms: Math.round(ms),
    limit_ms: COLD_OPEN_LIMIT_MS,
    within_limit: ms < COLD_OPEN_LIMIT_MS,
    cpu_slowdown: slowdown,
    measured_on: `${browser}${viewport}, network off, CPU slowed ${slowdown ?? '?'}x, on the machine that ran the tests; not the test phone`,
    source: 'tests/e2e/offline-reload.spec.ts ([row 1]) via scripts/cold-open-perf.mjs',
  };
}

function main() {
  if (!existsSync(RAW_FILE)) {
    console.log('cold-open-perf: no metrics/.raw/cold-open.json (the row 1 e2e test did not run); perf.json unchanged');
    return;
  }
  const summary = summariseColdOpen(JSON.parse(readFileSync(RAW_FILE, 'utf8')));
  if (!summary) {
    console.log('cold-open-perf: the measurement is malformed; perf.json unchanged');
    return;
  }
  const perf = existsSync(PERF_FILE) ? JSON.parse(readFileSync(PERF_FILE, 'utf8')) : {};
  perf.cold_open = summary;
  writeFileSync(PERF_FILE, JSON.stringify(perf, null, 2) + '\n');
  console.log(`cold-open-perf: ${summary.ms} ms (limit ${COLD_OPEN_LIMIT_MS} ms) -> metrics/perf.json`);
}

const invokedDirectly = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invokedDirectly) main();
