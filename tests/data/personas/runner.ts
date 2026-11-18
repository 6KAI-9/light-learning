// Persona runner (DAT-5, rows 4 and 9): every persona through the engine, compared with its
// hand-worked expected result. Expected values come only from personas.json, which the data team
// (or, for fixture packs, the reviewer) works out by hand. Nothing here derives them from the engine.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { evaluateOpportunities, type DataPack, type ProfileInput } from '../../../app/core';

export interface PersonaExpected {
  opportunity_id: string;
  expected_status: string;
  expected_timing_state: string;
  expected_gap_condition_ids: string[];
}
export interface Persona extends ProfileInput {
  persona_id: string;
  expected: PersonaExpected[];
}
export interface LoadedPack {
  dir: string;
  pack: DataPack;
  personas: Persona[];
  demoClock: string;
  fixture: boolean;
}
export interface Mismatch {
  persona_id: string;
  opportunity_id: string;
  field: 'status' | 'timing_state' | 'gaps' | 'missing_result' | 'missing_expected';
  expected: string;
  actual: string;
}
/** Measured engine time, one value per persona. The lead's scripts merge it into metrics/perf.json. */
export interface EnginePerfEntry {
  pack_id: string;
  fixture: boolean;
  engine_ms: number[];
}
export interface PersonaRun {
  mismatches: Mismatch[];
  engine_ms: number;
}

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));

export function loadPack(dir: string): LoadedPack {
  const manifest = readJson(path.join(dir, 'manifest.json')) as DataPack['manifest'] & {
    demo_clock: string;
    fixture?: boolean;
  };
  const { opportunities } = readJson(path.join(dir, 'opportunities.json')) as Pick<DataPack, 'opportunities'>;
  const { questions } = readJson(path.join(dir, 'questions.json')) as Pick<DataPack, 'questions'>;
  const { personas } = readJson(path.join(dir, 'personas.json')) as { personas: Persona[] };
  return {
    dir,
    pack: { manifest, opportunities, questions },
    personas,
    demoClock: manifest.demo_clock,
    fixture: manifest.fixture === true,
  };
}

/** Every pack directory under the given roots that ships personas. */
export function findPersonaPacks(roots: string[]): string[] {
  return roots.flatMap((root) =>
    existsSync(root)
      ? readdirSync(root, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && existsSync(path.join(root, entry.name, 'personas.json')))
          .map((entry) => path.join(root, entry.name))
          .sort()
      : [],
  );
}

export function writeEnginePerf(file: string, packs: EnginePerfEntry[]): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify({ packs }, null, 2)}\n`);
}

const sortedIds = (ids: string[]): string => [...ids].sort().join(',');

export function runPersona(persona: Persona, pack: DataPack, now: string): PersonaRun {
  const start = performance.now();
  const evaluation = evaluateOpportunities(persona, pack, now);
  const engine_ms = performance.now() - start;

  const mismatches: Mismatch[] = [];
  const add = (opportunity_id: string, field: Mismatch['field'], expected: string, actual: string) => {
    if (expected !== actual) mismatches.push({ persona_id: persona.persona_id, opportunity_id, field, expected, actual });
  };
  const results = new Map(evaluation.results.map((result) => [result.opportunity_id, result]));
  for (const row of persona.expected) {
    const result = results.get(row.opportunity_id);
    if (!result) {
      add(row.opportunity_id, 'missing_result', 'a result', 'none');
      continue;
    }
    add(row.opportunity_id, 'status', row.expected_status, result.status);
    add(row.opportunity_id, 'timing_state', row.expected_timing_state, result.timing.state);
    add(
      row.opportunity_id,
      'gaps',
      sortedIds(row.expected_gap_condition_ids),
      sortedIds(result.gaps.map((gap) => gap.condition_id)),
    );
  }
  const worked = new Set(persona.expected.map((row) => row.opportunity_id));
  for (const id of results.keys()) {
    if (!worked.has(id)) add(id, 'missing_expected', 'a hand-worked row', 'none');
  }
  return { mismatches, engine_ms };
}
