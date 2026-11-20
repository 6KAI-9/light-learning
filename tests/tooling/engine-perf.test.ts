// ENG-4: engine timing is recorded in metrics/perf.json. scripts/engine-perf.mjs summarises the
// per-persona timings the personas test writes (metrics/.raw/engine-perf.json). Lead-owned.
import { describe, expect, test } from 'vitest';
// @ts-expect-error -- plain ESM module without type declarations
import { summariseEnginePerf as summarise } from '../../scripts/engine-perf.mjs';

type Summary = {
  packs: { pack_id: string; personas: number; max_ms: number; median_ms: number }[];
  max_ms: number;
  budget_ms: number;
  within_budget: boolean;
  measured_on: string;
  source: string;
} | null;
const summariseEnginePerf = summarise as (raw: unknown) => Summary;

const raw = {
  packs: [
    { pack_id: 'guntur-v3', fixture: false, engine_ms: [1.5, 0.25, 0.75, 0.5] },
    { pack_id: 'fixture_district_one-v1', fixture: true, engine_ms: [250] },
  ],
};

describe('engine timing summary (ENG-4)', () => {
  test('keeps real packs only: a fixture pack never reaches the metrics', () => {
    const summary = summariseEnginePerf(raw);
    expect(summary?.packs.map((p) => p.pack_id)).toEqual(['guntur-v3']);
  });

  test('reports the slowest persona and the median per pack', () => {
    const summary = summariseEnginePerf(raw);
    expect(summary?.packs[0]).toMatchObject({ personas: 4, max_ms: 1.5, median_ms: 0.625 });
    expect(summary?.max_ms).toBe(1.5);
  });

  test('checks the PRD budget of 100 ms', () => {
    expect(summariseEnginePerf(raw)?.budget_ms).toBe(100);
    expect(summariseEnginePerf(raw)?.within_budget).toBe(true);
    const slow = { packs: [{ pack_id: 'guntur-v3', fixture: false, engine_ms: [100] }] };
    expect(summariseEnginePerf(slow)?.within_budget).toBe(false);
  });

  test('says where it was measured, so a CI figure is never passed off as the test phone', () => {
    expect(summariseEnginePerf(raw)?.measured_on).toMatch(/not the test phone/);
  });

  test('gives nothing when there is no real pack or no timing', () => {
    expect(summariseEnginePerf({ packs: [raw.packs[1]] })).toBeNull();
    expect(summariseEnginePerf({ packs: [{ pack_id: 'guntur-v3', fixture: false, engine_ms: [] }] })).toBeNull();
    expect(summariseEnginePerf(undefined)).toBeNull();
  });
});
