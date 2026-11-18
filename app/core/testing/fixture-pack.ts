// Unit-test scaffolding only: never imported by app/core/index.ts and never shipped.
// A small FIXTURE pack following CONTRACTS §7.1 and §7.2. D is the demo date, 2026-11-23.
// Every expected value in the tests that use it is worked by hand from the §7.2 table.
import { addDays } from './dates';
import type {
  Answer,
  AnswerValue,
  ConditionType,
  DataPack,
  FixType,
  Operator,
  PackCondition,
  PackOpportunity,
  PackQuestion,
  ProfileInput,
  TimingKind,
  TimingRow,
} from '../types';

export const D = '2026-11-23';
export const day = (offset: number): string => addDays(D, offset);

const SOURCE = {
  url: 'https://fixture.invalid/source',
  quote: 'FIXTURE QUOTE: test scaffolding.',
  quote_language: 'en',
  date_checked: '2026-11-01',
};

export function condition(
  id: string,
  field_id: string,
  condition_type: ConditionType,
  operator: Operator,
  value: PackCondition['value'],
  fix_type: FixType,
  group?: string,
  value_2: PackCondition['value_2'] = null,
): PackCondition {
  return {
    condition_id: `cond_${id}`,
    group_id: group ?? `grp_${id}`,
    field_id,
    condition_type,
    operator,
    value,
    value_2,
    as_of_date: null,
    fix_type,
    source: SOURCE,
  };
}

export function timing(
  id: string,
  timing_kind: TimingKind,
  opens_on: string | null = null,
  closes_on: string | null = null,
): TimingRow {
  return { timing_id: `tim_${id}`, timing_kind, opens_on, closes_on, source: SOURCE };
}

export function opportunity(
  letter: string,
  conditions: PackCondition[],
  timing_rows: TimingRow[],
  extra: Partial<PackOpportunity> = {},
): PackOpportunity {
  return {
    opportunity_id: `opp_fixture_${letter}`,
    sensitive: false,
    needs_relocation: false,
    trade_tags: [],
    conditions,
    documents: [],
    pathway_steps: [],
    timing_rows,
    ...extra,
  };
}

const ask = (
  id: string,
  field_id: string,
  value_type: PackQuestion['value_type'],
  tier: number,
  sensitive_class: string,
  priority: number,
  values: string[],
): PackQuestion => ({
  question_id: `q_${id}`,
  field_id,
  value_type,
  tier,
  sensitive_class,
  priority,
  options: values.map((value, index) => ({
    option_id: `opt_${id}_${value}`,
    option_order: index,
    picture_id: `pic_${id}`,
    value: value_type === 'boolean' || value_type === 'document' ? value === 'true' : value,
  })),
});

export const question = ask;

export function incomeQuestion(): PackQuestion {
  return {
    ...ask('income', 'f_income', 'number_range', 3, 'income', 1, []),
    options: [
      { option_id: 'opt_income_low', range_min: 0, range_max: 100 },
      { option_id: 'opt_income_high', range_min: 101, range_max: null },
    ],
  };
}

export const FIXTURE_QUESTIONS: PackQuestion[] = [
  ask('birth', 'f_birth_month', 'month', 1, 'none', 9, []),
  ask('stage', 'f_education_stage', 'enum', 1, 'none', 1, ['class_10', 'class_12']),
  ask('gender', 'f_gender', 'enum', 1, 'none', 2, ['girl', 'boy']),
  ask('relocate', 'f_can_relocate', 'boolean', 1, 'none', 3, ['true', 'false']),
  ask('club', 'f_club', 'boolean', 1, 'none', 4, ['true', 'false']),
  ask('exam', 'f_exam', 'boolean', 1, 'none', 5, ['true', 'false']),
  ask('form', 'f_form', 'boolean', 1, 'none', 6, ['true', 'false']),
  ask('fee', 'f_fee', 'boolean', 1, 'none', 7, ['true', 'false']),
  ask('hostel', 'f_hostel', 'boolean', 1, 'none', 8, ['true', 'false']),
  ask('caste', 'f_caste', 'enum', 3, 'caste', 1, ['group_a', 'group_b']),
  incomeQuestion(),
  ask('disability', 'f_disability', 'boolean', 3, 'disability', 3, ['true', 'false']),
  ask('minority', 'f_minority', 'boolean', 3, 'religion_minority', 4, ['true', 'false']),
  ask('doc_plain', 'doc_fixture_plain', 'document', 3, 'documents_held', 5, ['true', 'false']),
];

const pass = (id: string) => condition(id, 'f_education_stage', 'choice', 'eq', 'class_10', 'cannot_change');
const fixableFlag = (id: string, field: string, fix: FixType) => condition(id, field, 'flag', 'is_true', null, fix);
const window = (id: string, from: number | null, to: number | null) =>
  timing(id, 'announced_window', from === null ? null : day(from), to === null ? null : day(to));
const lastCycle = (id: string) => timing(id, 'last_cycle', day(-300), day(-270));

export function fixturePack(): DataPack {
  const opportunities: PackOpportunity[] = [
    opportunity('a', [pass('a1')], [window('a', -10, 30)]),
    opportunity(
      'b',
      [pass('b1'), condition('b2', 'doc_fixture_plain', 'document', 'has_document', null, 'document')],
      [window('b', -10, 14)],
      { documents: [{ document_id: 'doc_fixture_plain', required: true, reveals_sensitive: 'none' }] },
    ),
    opportunity('c', [pass('c1'), fixableFlag('c2', 'f_form', 'action'), fixableFlag('c3', 'f_exam', 'exam')], [
      timing('c', 'rolling'),
    ]),
    opportunity('d', [pass('d1'), condition('d2', 'f_birth_month', 'age', 'age_gte', 18, 'wait')], [window('d', 30, 60)], {
      pathway_steps: [
        { step_id: 'step_fixture_d2', step_order: 2, step_phase: 'prepare' },
        { step_id: 'step_fixture_d1', step_order: 1, step_phase: 'prepare' },
        { step_id: 'step_fixture_d3', step_order: 3, step_phase: 'apply' },
      ],
    }),
    opportunity(
      'e',
      [fixableFlag('e1', 'f_form', 'action'), fixableFlag('e2', 'f_exam', 'exam'), fixableFlag('e3', 'f_fee', 'action')],
      [lastCycle('e')],
    ),
    opportunity(
      'f',
      [condition('f1', 'f_gender', 'choice', 'eq', 'boy', 'cannot_change'), fixableFlag('f2', 'f_club', 'action')],
      [window('f', -60, -30)],
    ),
    opportunity('g', [pass('g1'), fixableFlag('g2', 'f_club', 'action')], [timing('g', 'listed_open')]),
    opportunity(
      'h',
      [pass('h1'), condition('h2', 'f_income', 'number', 'lte', 100, 'cannot_change')],
      [window('h', 30, 60), lastCycle('h')],
      { sensitive: true },
    ),
    opportunity('i', [condition('i1', 'f_caste', 'choice', 'eq', 'group_a', 'cannot_change')], [lastCycle('i')], {
      sensitive: true,
    }),
    opportunity('j', [condition('j1', 'f_disability', 'flag', 'is_true', null, 'cannot_change')], [timing('j', 'rolling')], {
      sensitive: true,
    }),
    opportunity('k', [condition('k1', 'f_minority', 'flag', 'is_true', null, 'cannot_change')], [window('k', -1, 40)], {
      sensitive: true,
    }),
    opportunity('l', [pass('l1')], [window('l', 0, 0)], {
      sensitive: true,
      documents: [{ document_id: 'doc_fixture_income', required: true, reveals_sensitive: 'income' }],
    }),
    opportunity('m', [pass('m1')], [timing('m', 'rolling')], { needs_relocation: true }),
    opportunity(
      'n',
      [
        condition('n1', 'f_gender', 'choice', 'eq', 'boy', 'cannot_change', 'grp_n'),
        condition('n2', 'f_education_stage', 'choice', 'eq', 'class_10', 'cannot_change', 'grp_n'),
      ],
      [window('n', null, 40)],
    ),
    opportunity(
      'o',
      [
        condition('o1', 'f_gender', 'choice', 'eq', 'boy', 'cannot_change', 'grp_o'),
        condition('o2', 'f_hostel', 'flag', 'is_true', null, 'action', 'grp_o'),
      ],
      [window('o', -5, null)],
    ),
  ];
  return {
    manifest: { pack_id: 'fixture_district_one-v1', content_hash: 'fixture-hash' },
    opportunities,
    questions: FIXTURE_QUESTIONS,
  };
}

export const answered = (value: AnswerValue): Answer => ({ state: 'answered', value });

/** "Asha Fixture" from §7.2: born Jun 2009, so 17 on D and 18 in Jun 2027 (7 months away). */
export function ashaProfile(): ProfileInput {
  return {
    answers: {
      f_education_stage: answered('class_10'),
      f_gender: answered('girl'),
      f_birth_month: answered('2009-06'),
      f_can_relocate: answered(true),
      f_form: answered(false),
      f_exam: answered(false),
      f_fee: answered(false),
      f_hostel: answered(false),
      doc_fixture_plain: answered(false),
      f_income: { state: 'prefer_not_to_say' },
      f_caste: answered('group_a'),
      f_disability: answered(false),
    },
    interest_cards: [],
    interest_step_done: false,
  };
}
