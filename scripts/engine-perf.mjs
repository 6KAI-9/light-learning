#!/usr/bin/env node
// Engine timing (ENG-4): "in under 100 ms for all opportunities on the test phone; timing recorded in
// metrics/perf.json". The personas test (tests/data/personas/) times the engine per persona and writes
// metrics/.raw/engine-perf.json; this script records a summary of the real packs in
// metrics/perf.json -> engine. Fixture packs never count. Lead-owned; runs in the report stage.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const RAW_FILE = path.join(ROOT, 'metrics', '.raw', 'engine-perf.json');
const PERF_FILE = path.join(ROOT, 'metrics', 'perf.json');
export const ENGINE_BUDGET_MS = 100; // PRD ENG-4

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const round = (n) => Math.round(n * 1000) / 1000;

/** Summary of the real (non-fixture) packs' timings, or null when there is none. */
export function summariseEnginePerf(raw) {
  const entries = Array.isArray(raw?.packs) ? raw.packs : [];
  const packs = entries
    .filter((p) => p && p.fixture === false && Array.isArray(p.engine_ms) && p.engine_ms.length > 0)
    .map((p) => ({
      pack_id: String(p.pack_id),
      personas: p.engine_ms.length,
      max_ms: round(Math.max(...p.engine_ms)),
      median_ms: round(median(p.engine_ms)),
    }));
  if (packs.length === 0) return null;
  const max = Math.max(...packs.map((p) => p.max_ms));
  return {
    packs,
    max_ms: max,
    budget_ms: ENGINE_BUDGET_MS,
    within_budget: max < ENGINE_BUDGET_MS,
    measured_on: 'Node on the machine that ran the tests (a laptop or CI), not the test phone',
    source: 'tests/data/personas/ via scripts/engine-perf.mjs',
  };
}

function main() {
  if (!existsSync(RAW_FILE)) {
    console.log('engine-perf: no metrics/.raw/engine-perf.json (the personas test did not run); perf.json unchanged');
    return;
  }
  const summary = summariseEnginePerf(JSON.parse(readFileSync(RAW_FILE, 'utf8')));
  if (!summary) {
    console.log('engine-perf: no real pack was timed; perf.json unchanged');
    return;
  }
  const perf = existsSync(PERF_FILE) ? JSON.parse(readFileSync(PERF_FILE, 'utf8')) : {};
  perf.engine = summary;
  writeFileSync(PERF_FILE, JSON.stringify(perf, null, 2) + '\n');
  console.log(`engine-perf: slowest persona ${summary.max_ms} ms (budget ${ENGINE_BUDGET_MS} ms) -> metrics/perf.json`);
}

const invokedDirectly = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (invokedDirectly) main();
