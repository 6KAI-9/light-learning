import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities } from '../../../app/core';
import {
  findPersonaPacks,
  loadPack,
  runPersona,
  writeEnginePerf,
  type EnginePerfEntry,
  type Mismatch,
  type Persona,
} from './runner';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const packDirs = findPersonaPacks([path.join(ROOT, 'data/packs'), path.join(ROOT, 'tests/fixtures/packs')]);
const ENGINE_PERF_FILE = path.join(ROOT, 'metrics/.raw/engine-perf.json');
const enginePerf: EnginePerfEntry[] = [];
const only = (mismatches: Mismatch[], fields: Mismatch['field'][]) =>
  mismatches.filter((m) => fields.includes(m.field));

test('[row 4] at least one pack with hand-worked personas is present', () => {
  expect(packDirs.length).toBeGreaterThan(0);
});

describe.each(packDirs.map((dir) => [path.basename(dir), dir]))('personas in %s', (_name, dir) => {
  const { pack, personas, demoClock, fixture } = loadPack(dir);
  const timings: EnginePerfEntry = { pack_id: pack.manifest.pack_id, fixture, engine_ms: [] };
  enginePerf.push(timings);

  test('[row 4] the pack has personas', () => {
    expect(personas.length).toBeGreaterThan(0);
  });

  describe.each(personas.map((persona): [string, Persona] => [persona.persona_id, persona]))('%s', (_id, persona) => {
    const run = runPersona(persona, pack, demoClock);
    timings.engine_ms.push(run.engine_ms);

    test('[row 4] status and gaps match the hand-worked result for every opportunity', () => {
      expect(only(run.mismatches, ['status', 'gaps', 'missing_result', 'missing_expected'])).toEqual([]);
    });

    test('[row 9] timing state matches the hand-worked state on the demo clock', () => {
      expect(only(run.mismatches, ['timing_state'])).toEqual([]);
    });

    test('[row 4] the same input gives an identical result, in under 100 ms', () => {
      const first = JSON.stringify(evaluateOpportunities(persona, pack, demoClock));
      expect(JSON.stringify(evaluateOpportunities(persona, pack, demoClock))).toBe(first);
      expect(run.engine_ms).toBeLessThan(100);
    });
  });
});

describe('[row 4] the runner really detects a wrong result', () => {
  const dir = packDirs[0] as string;
  const { pack, personas, demoClock } = loadPack(dir);
  const persona = personas[0] as Persona;
  const firstRow = persona.expected[0];

  test.each([
    ['status', { expected_status: 'tampered' }],
    ['timing_state', { expected_timing_state: 'tampered' }],
    ['gaps', { expected_gap_condition_ids: ['cond_tampered'] }],
  ] as const)('a changed expected %s is reported', (field, change) => {
    const expected = [{ ...firstRow, ...change } as Persona['expected'][number], ...persona.expected.slice(1)];
    const { mismatches } = runPersona({ ...persona, expected }, pack, demoClock);
    expect(mismatches.map((m) => m.field)).toContain(field);
  });

  test('a missing hand-worked row and an unknown opportunity are both reported', () => {
    const ghost = { ...(firstRow as Persona['expected'][number]), opportunity_id: 'opp_fixture_ghost' };
    const { mismatches } = runPersona({ ...persona, expected: [ghost] }, pack, demoClock);
    expect(mismatches.map((m) => m.field)).toEqual(expect.arrayContaining(['missing_result', 'missing_expected']));
  });
});

test('[row 4] engine time per persona is written for metrics/perf.json (ENG-4)', () => {
  writeEnginePerf(ENGINE_PERF_FILE, enginePerf);
  const written = JSON.parse(readFileSync(ENGINE_PERF_FILE, 'utf8')) as { packs: EnginePerfEntry[] };
  expect(written.packs.map((entry) => entry.pack_id)).toEqual(enginePerf.map((entry) => entry.pack_id));
  for (const entry of written.packs) {
    expect(entry.engine_ms.length).toBeGreaterThan(0);
    expect(entry.engine_ms.every((ms) => ms >= 0)).toBe(true);
  }
});
