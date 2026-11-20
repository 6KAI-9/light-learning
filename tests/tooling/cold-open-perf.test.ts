// PRD Performance: cold open in airplane mode under 3 s, recorded in metrics/perf.json.
// scripts/cold-open-perf.mjs records what the row 1 e2e test measured
// (metrics/.raw/cold-open.json). Lead-owned.
import { describe, expect, test } from 'vitest';
// @ts-expect-error -- plain ESM module without type declarations
import { summariseColdOpen as summarise } from '../../scripts/cold-open-perf.mjs';

type Summary = {
  ms: number;
  limit_ms: number;
  within_limit: boolean;
  cpu_slowdown: number;
  measured_on: string;
  source: string;
} | null;
const summariseColdOpen = summarise as (raw: unknown) => Summary;

const raw = { cold_open_ms: 812, limit_ms: 3000, cpu_slowdown: 4, browser: 'chromium', viewport: '412x915', network: 'offline' };

describe('cold-open summary', () => {
  test('records the measured time against the 3 s limit', () => {
    expect(summariseColdOpen(raw)).toMatchObject({ ms: 812, limit_ms: 3000, within_limit: true, cpu_slowdown: 4 });
    expect(summariseColdOpen({ ...raw, cold_open_ms: 3000 })?.within_limit).toBe(false);
  });

  test('says it was a browser with a slowed CPU, not the test phone', () => {
    const summary = summariseColdOpen(raw);
    expect(summary?.measured_on).toMatch(/chromium/i);
    expect(summary?.measured_on).toMatch(/not the test phone/);
    expect(summary?.measured_on).toMatch(/4x/);
  });

  test('takes the limit from the PRD, not from the file', () => {
    expect(summariseColdOpen({ ...raw, limit_ms: 99_999 })?.limit_ms).toBe(3000);
  });

  test('gives nothing for a missing or malformed measurement', () => {
    expect(summariseColdOpen(undefined)).toBeNull();
    expect(summariseColdOpen({ ...raw, cold_open_ms: 'fast' })).toBeNull();
    expect(summariseColdOpen({ ...raw, cold_open_ms: -1 })).toBeNull();
  });
});
