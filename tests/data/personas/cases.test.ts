// The reviewer's hand-worked case files (tests/fixtures/cases), run through the public engine.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  evaluateOpportunities,
  nextInterviewStep,
  type Answer,
  type ConditionType,
  type DataPack,
  type Operator,
  type PackCondition,
  type PackOpportunity,
  type ProfileInput,
} from '../../../app/core';
import { loadPack, type Persona } from './runner';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const fixture = loadPack(path.join(ROOT, 'tests/fixtures/packs/fixture_district_one-v1'));
const readCase = <T>(name: string): T =>
  JSON.parse(readFileSync(path.join(ROOT, 'tests/fixtures/cases', `${name}.json`), 'utf8')) as T;
const persona = (id: string): Persona => {
  const found = fixture.personas.find((p) => p.persona_id === id);
  if (!found) throw new Error(`No persona ${id}`);
  return found;
};

function singleConditionPack(condition: Partial<PackCondition>): DataPack {
  const opportunity: PackOpportunity = {
    opportunity_id: 'opp_fixture_case',
    sensitive: false,
    needs_relocation: false,
    trade_tags: null,
    documents: [],
    pathway_steps: [],
    timing_rows: [],
    conditions: [
      {
        condition_id: 'cond_fixture_case',
        group_id: 'grp_fixture_case',
        field_id: 'f_fixture_case',
        condition_type: 'choice',
        operator: 'eq',
        fix_type: 'wait',
        ...condition,
      },
    ],
  };
  return { manifest: fixture.pack.manifest, opportunities: [opportunity], questions: [] };
}

interface OperatorRule {
  condition_type: ConditionType;
  operator: Operator;
  value: PackCondition['value'];
  value_2: number | null;
  as_of_date: string | null;
  cases: { answer: Answer | null; expected: string; note: string }[];
}

describe('[row 6] every operator gives its hand-worked outcome (ENG-2, §1.4)', () => {
  const { today, rules } = readCase<{ today: string; rules: OperatorRule[] }>('operators');
  const now = `${today}T11:00:00+05:30`;
  const cases = rules.flatMap((rule) => rule.cases.map((c) => ({ rule, ...c })));

  test.each(cases.map((c) => [`${c.rule.operator} ${JSON.stringify(c.rule.value)}: ${c.note}`, c] as const))(
    '%s',
    (_name, { rule, answer, expected }) => {
      const field = rule.condition_type === 'age' ? 'f_birth_month' : 'f_fixture_case';
      const pack = singleConditionPack({ ...rule, field_id: field });
      const input: ProfileInput = {
        answers: answer ? { [field]: answer } : {},
        interest_cards: [],
        interest_step_done: true,
      };
      expect(evaluateOpportunities(input, pack, now).results[0]?.conditions[0]?.outcome).toBe(expected);
    },
  );
});

describe('[row 4] a wait gap says how many months (ENG-3, §1.5)', () => {
  const { now, cases } = readCase<{
    now: string;
    cases: { operator: Operator; value: number; value_2: number | null; birth_month: string; months: number; note: string }[];
  }>('wait-months');

  test.each(cases.map((c) => [c.note, c] as const))('%s', (_note, c) => {
    const pack = singleConditionPack({
      field_id: 'f_birth_month',
      condition_type: 'age',
      operator: c.operator,
      value: c.value,
      value_2: c.value_2,
    });
    const input: ProfileInput = {
      answers: { f_birth_month: { state: 'answered', value: c.birth_month } },
      interest_cards: [],
      interest_step_done: true,
    };
    expect(evaluateOpportunities(input, pack, now).results[0]?.gaps[0]?.params).toEqual([
      { name: 'months', kind: 'months', value: c.months },
    ]);
  });
});

describe('[row 31] [row 37] ranking matches the hand-worked order (INT-4, ENG-6, §1.7)', () => {
  const { now, cases } = readCase<{
    now: string;
    cases: {
      name: string;
      persona_id: string;
      interest_cards: string[];
      shown: string[];
      see_all: string[];
      hidden: string[];
      counts: Record<string, number>;
    }[];
  }>('ranking');

  test.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const input = { ...persona(c.persona_id), interest_cards: c.interest_cards };
    const result = evaluateOpportunities(input, fixture.pack, now);
    expect(result.shown).toEqual(c.shown);
    expect(result.see_all).toEqual(c.see_all);
    expect(result.hidden).toEqual(c.hidden);
    expect(result.counts).toEqual(c.counts);
  });
});

describe('[row 7] the interview follows the hand-worked walk (INT-2, INT-6, §1.8)', () => {
  const walk = readCase<{
    now: string;
    persona_id: string;
    never_asked: string[];
    steps: { type: string; question_id?: string; answer?: Answer }[];
  }>('interview-walk');

  test('every step arrives in order, and the never-asked questions never appear', () => {
    const fieldOf = new Map(fixture.pack.questions.map((q) => [q.question_id, q.field_id]));
    const district = persona(walk.persona_id).answers.f_district;
    const input: ProfileInput = { answers: { f_district: district }, interest_cards: [], interest_step_done: false };
    const seen: string[] = [];

    for (const expected of walk.steps) {
      const step = nextInterviewStep(input, fixture.pack, walk.now);
      seen.push(step.type === 'question' ? step.question_id : step.type);
      expect(seen.at(-1)).toBe(expected.question_id ?? expected.type);
      if (step.type === 'question') input.answers[fieldOf.get(step.question_id) as string] = expected.answer;
      if (step.type === 'interest_cards') input.interest_step_done = true;
      if (step.type === 'why_we_ask') input.answers.f_why_we_ask_ack = { state: 'answered', value: true };
    }
    for (const id of walk.never_asked) expect(seen).not.toContain(id);
  });
});
