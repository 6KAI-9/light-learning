import { describe, expect, test } from 'vitest';
import { nextInterviewStep } from './next';
import { DEMO_NOW } from '../clock';
import {
  answered,
  ashaProfile,
  condition,
  fixturePack,
  incomeQuestion,
  opportunity,
  question,
  timing,
} from '../testing/fixture-pack';
import type { Answer, DataPack, InterviewStep, PackCondition, PackOpportunity, PackQuestion, ProfileInput } from '../types';

const rolling = [timing('r', 'rolling')];
const flag = (id: string, field: string, fix: PackCondition['fix_type'] = 'action', group?: string) =>
  condition(id, field, 'flag', 'is_true', null, fix, group);
const bool = (id: string, tier = 1, priority = 1, sensitive = tier === 3 ? 'caste' : 'none') =>
  question(id, `f_${id}`, 'boolean', tier, sensitive, priority, ['true', 'false']);
const pack = (opportunities: PackOpportunity[], questions: PackQuestion[]): DataPack => ({
  manifest: { pack_id: 'fixture', content_hash: 'h' },
  opportunities,
  questions,
});
const profile = (answers: Record<string, Answer | undefined> = {}, interest_step_done = true): ProfileInput => ({
  answers,
  interest_cards: [],
  interest_step_done,
});
const next = (p: DataPack, input: ProfileInput = profile()) => nextInterviewStep(input, p, DEMO_NOW);
const asked = (step: InterviewStep) => (step.type === 'question' ? step.question_id : step.type);

describe('[row 7] the next question settles the most undecided opportunities (INT-2)', () => {
  test('highest score first, then lowest priority, then lowest ID', () => {
    const p = pack(
      [opportunity('a', [flag('a1', 'f_b'), flag('a2', 'f_c')], rolling), opportunity('b', [flag('b1', 'f_c')], rolling)],
      [bool('b', 1, 1), bool('c', 1, 9)],
    );
    expect(asked(next(p))).toBe('q_c');

    const tied = pack([opportunity('a', [flag('a1', 'f_b'), flag('a2', 'f_c')], rolling)], [bool('b', 1, 2), bool('c', 1, 1)]);
    expect(asked(next(tied))).toBe('q_c');
    const sameRank = pack([opportunity('a', [flag('a1', 'f_b'), flag('a2', 'f_c')], rolling)], [bool('c'), bool('b')]);
    expect(asked(next(sameRank))).toBe('q_b');
  });

  test('a question no condition uses is never asked', () => {
    const p = pack([opportunity('a', [flag('a1', 'f_b')], rolling)], [bool('unused'), bool('b')]);
    expect(asked(next(p))).toBe('q_b');
    expect(asked(next(p, profile({ f_b: answered(true) })))).toBe('done');
  });

  test('once a cannot-change failure decides an opportunity, its other questions are not asked', () => {
    const p = pack([opportunity('a', [flag('a1', 'f_b', 'cannot_change'), flag('a2', 'f_c')], rolling)], [bool('b'), bool('c')]);
    expect(asked(next(p, profile({ f_b: answered(false) })))).toBe('done');
  });

  test('three fixable failures decide an opportunity, so a fourth question is not asked', () => {
    const p = pack(
      [opportunity('a', [flag('a1', 'f_b'), flag('a2', 'f_c'), flag('a3', 'f_d'), flag('a4', 'f_e')], rolling)],
      [bool('b'), bool('c'), bool('d'), bool('e')],
    );
    const answers = { f_b: answered(false), f_c: answered(false), f_d: answered(false) };
    expect(asked(next(p, profile(answers)))).toBe('done');
  });

  test('a passed alternative makes the rest of its OR group irrelevant', () => {
    const p = pack([opportunity('a', [flag('a1', 'f_b', 'action', 'grp_or'), flag('a2', 'f_c', 'action', 'grp_or')], rolling)], [
      bool('b'),
      bool('c'),
    ]);
    expect(asked(next(p, profile({ f_b: answered(true) })))).toBe('done');
    expect(asked(next(p, profile({ f_b: answered(false) })))).toBe('q_c');
  });

  test('a question is still asked when every real option gives the same outcome, because it settles unknown', () => {
    const c = condition('a1', 'f_b', 'choice', 'in', ['x', 'y'], 'cannot_change');
    const p = pack([opportunity('a', [c], rolling)], [question('b', 'f_b', 'enum', 1, 'none', 1, ['x', 'y'])]);
    expect(asked(next(p))).toBe('q_b');
  });

  test('a condition that shares a field across groups is judged jointly', () => {
    const groups = [
      condition('a1', 'f_b', 'choice', 'eq', 'x', 'cannot_change'),
      condition('a2', 'f_b', 'choice', 'eq', 'y', 'cannot_change'),
      flag('a3', 'f_c', 'cannot_change'),
    ];
    const p = pack([opportunity('a', groups, rolling)], [question('b', 'f_b', 'enum', 1, 'none', 1, ['x', 'y']), bool('c', 1, 2)]);
    // Any real answer to f_b fails one of its two groups, so f_c can never change the result once f_b is known.
    expect(asked(next(p))).toBe('q_b');
    expect(asked(next(p, profile({ f_b: answered('x') })))).toBe('done');
  });

  test('a very wide OR group is still handled, erring towards asking', () => {
    const fields = 'bcdefghijk'.split('');
    const group = fields.map((f) => flag(`a_${f}`, `f_${f}`, 'action', 'grp_wide'));
    const p = pack([opportunity('a', group, rolling)], fields.map((f) => bool(f)));
    expect(asked(next(p))).toBe('q_b');
  });

  test('a band answer and a multi-choice answer are offered as real values', () => {
    const number = condition('a1', 'f_income', 'number', 'lte', 100, 'cannot_change');
    const multi = condition('b1', 'f_skills', 'multi_choice', 'contains_any', ['x'], 'action');
    const p = pack(
      [opportunity('a', [number], rolling), opportunity('b', [multi], rolling)],
      [question('skills', 'f_skills', 'multi_enum', 1, 'none', 1, ['x', 'y']), incomeQuestion()],
    );
    const first = next(p);
    expect(asked(first)).toBe('q_skills');
    const incomeStep = next(p, profile({ f_skills: answered(['y']), f_why_we_ask_ack: answered(true) }));
    expect(incomeStep).toMatchObject({
      question_id: 'q_income',
      options: [
        { option_id: 'opt_income_low', value: { min: 0, max: 100 } },
        { option_id: 'opt_income_high', value: { min: 101, max: null } },
      ],
    });
  });

  test('a birth-month question is asked when an age condition needs it, with no fixed options', () => {
    const p = pack([opportunity('a', [condition('a1', 'f_birth_month', 'age', 'age_between', 14, 'wait', undefined, 18)], rolling)], [
      question('birth', 'f_birth_month', 'month', 1, 'none', 1, []),
    ]);
    expect(next(p)).toMatchObject({ question_id: 'q_birth', options: [] });
    expect(asked(next(p, profile({ f_birth_month: answered('2010-01') })))).toBe('done');
  });

  test('a boolean question with no listed options still counts true and false', () => {
    const q: PackQuestion = { ...bool('b'), options: [] };
    expect(asked(next(pack([opportunity('a', [flag('a1', 'f_b')], rolling)], [q])))).toBe('q_b');
  });
});

describe('[row 7] relocation counts because it changes visibility (§8.1 item 12)', () => {
  const stage = condition('a1', 'f_stage', 'choice', 'eq', 'x', 'cannot_change');
  const stageQ = question('stage', 'f_stage', 'enum', 1, 'none', 1, ['x', 'y']);
  const relocateQ = bool('relocate');
  const moved = { ...relocateQ, field_id: 'f_can_relocate' };

  test('it is asked when an opportunity needs relocation', () => {
    const p = pack([opportunity('a', [stage], rolling, { needs_relocation: true })], [moved]);
    expect(asked(next(p))).toBe('q_relocate');
  });

  test('it is not asked when nothing needs relocation', () => {
    const p = pack([opportunity('a', [stage], rolling)], [moved]);
    expect(asked(next(p))).toBe('done');
  });

  test('a question only serving an opportunity hidden from this student is not asked', () => {
    const p = pack([opportunity('a', [stage], rolling, { needs_relocation: true })], [moved, stageQ]);
    expect(asked(next(p, profile({ f_can_relocate: answered(false) })))).toBe('done');
    expect(asked(next(p, profile({ f_can_relocate: answered(true) })))).toBe('q_stage');
  });

  test('other questions on such an opportunity still count while relocation is open', () => {
    const p = pack([opportunity('a', [stage], rolling, { needs_relocation: true })], [stageQ]);
    expect(asked(next(p))).toBe('q_stage');
  });
});

describe('[row 6] unknown answers never stall the interview (INT-3)', () => {
  const p = pack([opportunity('a', [flag('a1', 'f_b'), flag('a2', 'f_s')], rolling)], [bool('b'), bool('s', 3)]);

  test('"I don\'t know" and "Prefer not to say" are not asked again and the interview ends', () => {
    const answers = { f_b: { state: 'unknown' as const }, f_s: { state: 'prefer_not_to_say' as const } };
    expect(asked(next(p, profile(answers)))).toBe('done');
  });

  test('every question offers "I don\'t know"; only sensitive ones offer "Prefer not to say"', () => {
    expect(next(p)).toMatchObject({ show_dont_know: true, show_prefer_not_to_say: false });
    const sensitive = next(p, profile({ f_b: answered(true), f_why_we_ask_ack: answered(true) }));
    expect(sensitive).toMatchObject({ question_id: 'q_s', tier: 3, show_dont_know: true, show_prefer_not_to_say: true });
  });
});

describe('[row 6] follow-up questions depend only on answered values (INT-3)', () => {
  const follow: PackQuestion = { ...bool('f'), depends_on_field: 'f_p', depends_on_values: ['true'] };
  const p = pack([opportunity('a', [flag('a1', 'f_p'), flag('a2', 'f_f')], rolling)], [bool('p', 1, 9), follow]);

  test('it waits for its parent', () => {
    expect(asked(next(p))).toBe('q_p');
  });
  test('a matching parent answer opens it', () => {
    expect(asked(next(p, profile({ f_p: answered(true) })))).toBe('q_f');
  });
  test('a parent answered differently keeps it closed', () => {
    expect(asked(next(p, profile({ f_p: answered(false) })))).toBe('done');
  });
  test('an unknown parent keeps it closed', () => {
    expect(asked(next(p, profile({ f_p: { state: 'unknown' } })))).toBe('done');
  });
  test('a list-valued parent opens it when any value matches, and pipe lists are read', () => {
    const child: PackQuestion = { ...bool('f'), depends_on_field: 'f_m', depends_on_values: 'x|z' };
    const multi = pack([opportunity('a', [flag('a2', 'f_f')], rolling)], [child]);
    expect(asked(next(multi, profile({ f_m: answered(['y', 'z']) })))).toBe('q_f');
  });
});

describe('[row 7] tiers: sensitive questions last and only if needed (INT-6)', () => {
  const cards: PackQuestion = { ...question('cards', 'f_cards', 'multi_enum', 2, 'none', 1, ['x']) };
  const p = pack(
    [
      opportunity('a', [flag('a1', 'f_s'), flag('a2', 'f_t')], rolling),
      opportunity('b', [flag('b1', 'f_s')], rolling),
      opportunity('c', [flag('c1', 'f_one')], rolling),
    ],
    [bool('s', 3), bool('t', 3), bool('unneeded', 3), bool('one'), cards],
  );

  test('the full order: tier 1, interest cards, why we ask, tier 3 by score, done', () => {
    const answers: Record<string, Answer> = {};
    const input = () => profile(answers, false);
    expect(asked(next(p, input()))).toBe('q_one');
    answers.f_one = answered(true);
    expect(next(p, input())).toEqual({ type: 'interest_cards', question_id: 'q_cards' });

    const afterCards = () => profile(answers, true);
    expect(next(p, afterCards())).toEqual({
      type: 'why_we_ask',
      counts: { eligible: 1, near: 0, need_info: 2, not_eligible: 0 },
    });
    answers.f_why_we_ask_ack = answered(true);
    expect(asked(next(p, afterCards()))).toBe('q_s');
    answers.f_s = answered(true);
    expect(asked(next(p, afterCards()))).toBe('q_t');
    answers.f_t = answered(true);
    expect(asked(next(p, afterCards()))).toBe('done');
  });

  test('no why-we-ask screen when no sensitive question is needed', () => {
    const none = pack([opportunity('a', [flag('a1', 'f_one')], rolling)], [bool('one'), bool('unneeded', 3)]);
    expect(asked(next(none, profile({ f_one: answered(true) })))).toBe('done');
  });

  test('the fixture persona is asked the open tier 1 question, then told the counts before tier 3', () => {
    const asha = ashaProfile();
    const fixture = fixturePack();
    expect(asked(nextInterviewStep(asha, fixture, DEMO_NOW))).toBe('q_club');
    asha.answers.f_club = answered(true);
    expect(nextInterviewStep(asha, fixture, DEMO_NOW)).toEqual({
      type: 'why_we_ask',
      counts: { eligible: 6, near: 4, need_info: 2, not_eligible: 3 },
    });
    asha.answers.f_why_we_ask_ack = answered(true);
    expect(asked(nextInterviewStep(asha, fixture, DEMO_NOW))).toBe('q_minority');
  });

  test('a question step has its prompt key and options', () => {
    const step = next(pack([opportunity('a', [flag('a1', 'f_b')], rolling)], [bool('b')]));
    expect(step).toEqual({
      type: 'question',
      question_id: 'q_b',
      field_id: 'f_b',
      tier: 1,
      prompt_key: 'prompt.q_b',
      options: [
        { option_id: 'opt_b_true', label_key: 'option.opt_b_true', picture_id: 'pic_b', value: true },
        { option_id: 'opt_b_false', label_key: 'option.opt_b_false', picture_id: 'pic_b', value: false },
      ],
      show_dont_know: true,
      show_prefer_not_to_say: false,
    });
  });

  test('options come back in option_order and the same input gives the same step', () => {
    const q = bool('b');
    const shuffled = { ...q, options: [...q.options].reverse() };
    const p2 = pack([opportunity('a', [flag('a1', 'f_b')], rolling)], [shuffled]);
    const step = next(p2);
    expect(step.type === 'question' && step.options[0]?.option_id).toBe('opt_b_true');
    expect(JSON.stringify(next(p2))).toBe(JSON.stringify(step));
  });

  test('finishes on the fixture pack in under 100 ms', () => {
    const start = performance.now();
    nextInterviewStep(profile({}, false), fixturePack(), DEMO_NOW);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
