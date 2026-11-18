// Loads the committed fixture packs and hand-worked tables for the acceptance tests.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Answer, DataPack, PackCondition, PackOpportunity, ProfileInput, Status, TimingState } from '../../../app/core/index';

const ROOT = path.resolve('tests/fixtures');

export const NOW = '2026-11-23T11:00:00+05:30';
export const ONE = 'fixture_district_one-v1';
export const TWO = 'fixture_district_two-v1';

export interface ExpectedRow {
  opportunity_id: string;
  expected_status: Status;
  expected_timing_state: TimingState;
  expected_gap_condition_ids: string[];
}
export interface Persona {
  persona_id: string;
  first_name: string;
  answers: Record<string, Answer>;
  expected: ExpectedRow[];
}

function readJson<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(path.join(ROOT, ...parts), 'utf8')) as T;
}

export function loadPack(packId: string): DataPack {
  return {
    manifest: readJson(`packs`, packId, 'manifest.json'),
    opportunities: readJson<{ opportunities: PackOpportunity[] }>('packs', packId, 'opportunities.json').opportunities,
    questions: readJson<{ questions: DataPack['questions'] }>('packs', packId, 'questions.json').questions,
  };
}

export const loadPersonas = (packId: string): Persona[] =>
  readJson<{ personas: Persona[] }>('packs', packId, 'personas.json').personas;

export const loadCases = <T>(name: string): T => readJson<T>('cases', `${name}.json`);

export const profileOf = (answers: Record<string, Answer>, interest_cards: string[] = []): ProfileInput => ({
  answers: { ...answers },
  interest_cards,
  interest_step_done: false,
});

export function persona(packId: string, id: string): Persona {
  const found = loadPersonas(packId).find((item) => item.persona_id === `per_fixture_${id}`);
  if (!found) throw new Error(`no persona ${id} in ${packId}`);
  return found;
}

/** A pack holding one opportunity with one condition, built on a real fixture opportunity. */
export function singleConditionPack(base: DataPack, condition: Partial<PackCondition>): DataPack {
  const template = base.opportunities.find((item) => item.opportunity_id === 'opp_fixture_c');
  const conditionTemplate = template?.conditions[0];
  if (!template || !conditionTemplate) throw new Error('fixture opportunity C is missing');
  return {
    ...base,
    opportunities: [
      {
        ...template,
        sensitive: false,
        conditions: [
          { ...conditionTemplate, condition_id: 'cond_case', group_id: 'grp_case', field_id: 'f_case', fix_type: 'action', ...condition },
        ],
      },
    ],
  };
}
