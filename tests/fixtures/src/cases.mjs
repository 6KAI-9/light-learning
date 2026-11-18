// Hand-worked case tables written to tests/fixtures/cases/ (CONTRACTS §1.4, §1.5, §1.7, §1.8, §7.3).
// Every expected value here is worked by hand from the contract's rules on D = 2026-11-23.
const opp = (letters) => letters.map((letter) => `opp_fixture_${letter}`);

const ok = (value) => ({ state: 'answered', value });
const range = (min, max) => ok({ ...(min === null ? {} : { min }), ...(max === null ? {} : { max }) });
const UNKNOWN_ANSWERS = [
  ['no entry at all', null],
  ['I do not know', { state: 'unknown' }],
  ['prefer not to say', { state: 'prefer_not_to_say' }],
];

function rule(condition_type, operator, value_type, value, value_2, cases, as_of_date = null) {
  return { condition_type, operator, value_type, value, value_2, as_of_date, cases };
}
const pass = (answer, note) => ({ answer, expected: 'pass', note });
const fail = (answer, note) => ({ answer, expected: 'fail', note });
const unsure = (answer, note) => ({ answer, expected: 'unknown', note });

const RULES = [
  rule('choice', 'eq', 'enum', 'x', null, [pass(ok('x'), 'same value'), fail(ok('y'), 'other value')]),
  rule('choice', 'neq', 'enum', 'x', null, [pass(ok('y'), 'other value'), fail(ok('x'), 'same value')]),
  rule('choice', 'in', 'enum', ['x', 'y'], null, [pass(ok('y'), 'on the list'), fail(ok('z'), 'off the list')]),
  rule('choice', 'not_in', 'enum', ['x', 'y'], null, [pass(ok('z'), 'off the list'), fail(ok('x'), 'on the list')]),
  rule('multi_choice', 'contains_any', 'multi_enum', ['a', 'b'], null, [
    pass(ok(['b', 'c']), 'b is shared'),
    fail(ok(['c']), 'nothing shared'),
    fail(ok([]), 'an empty answer shares nothing'),
  ]),
  rule('multi_choice', 'contains_none', 'multi_enum', ['a', 'b'], null, [
    pass(ok(['c']), 'nothing shared'),
    pass(ok([]), 'an empty answer shares nothing'),
    fail(ok(['a', 'c']), 'a is shared'),
  ]),
  rule('flag', 'is_true', 'boolean', null, null, [pass(ok(true), 'true'), fail(ok(false), 'false')]),
  rule('flag', 'is_false', 'boolean', null, null, [pass(ok(false), 'false'), fail(ok(true), 'true')]),
  rule('number', 'gte', 'number_range', 50, null, [
    pass(range(50, 60), 'a is 50'),
    pass(range(50, 50), 'an exact number on the limit'),
    pass(range(50, null), 'unbounded above, a is 50'),
    fail(range(10, 49), 'b is below 50'),
    fail(range(null, 49), 'unbounded below, b is below 50'),
    unsure(range(40, 60), 'the band straddles 50'),
    unsure(range(null, 60), 'unbounded below, b is above 50'),
  ]),
  rule('number', 'gt', 'number_range', 50, null, [
    pass(range(51, 60), 'a is above 50'),
    fail(range(10, 50), 'b is 50, not above it'),
    unsure(range(50, 60), 'a is 50 and b is above it'),
  ]),
  rule('number', 'lte', 'number_range', 50, null, [
    pass(range(10, 50), 'b is 50'),
    fail(range(51, 60), 'a is above 50'),
    unsure(range(40, 60), 'the band straddles 50'),
  ]),
  rule('number', 'lt', 'number_range', 50, null, [
    pass(range(10, 49), 'b is below 50'),
    fail(range(50, 60), 'a is 50'),
    unsure(range(40, 50), 'b is 50 and a is below it'),
  ]),
  rule('number', 'between', 'number_range', 40, 60, [
    pass(range(45, 55), 'inside'),
    pass(range(40, 60), 'exactly the limits, which are inclusive'),
    fail(range(10, 39), 'all below'),
    fail(range(61, 70), 'all above'),
    unsure(range(30, 50), 'straddles the low limit'),
    unsure(range(30, 70), 'covers the whole band and more'),
  ]),
  rule('age', 'age_gte', 'month', 18, null, [
    pass(ok('2008-01'), 'turned 18 by 31 Jan 2026 at the latest'),
    fail(ok('2009-03'), 'aged 17 whichever day in March'),
    fail(ok('2008-12'), 'turns 18 in Dec 2026, after D'),
    unsure(ok('2008-11'), 'deciding month: 18 if born 1 Nov, 17 if born 30 Nov'),
  ]),
  rule('age', 'age_gte', 'month', 18, null, [pass(ok('2008-12'), '18 by 1 Jan 2027 whichever day in December')], '2027-01-01'),
  rule('age', 'age_gt', 'month', 18, null, [
    pass(ok('2007-01'), 'aged 19 on D'),
    fail(ok('2008-01'), 'aged 18 on D, not above it'),
    unsure(ok('2007-11'), '19 if born 1 Nov, 18 if born 30 Nov'),
  ]),
  rule('age', 'age_lte', 'month', 18, null, [
    pass(ok('2008-01'), 'aged 18 on D'),
    fail(ok('2007-01'), 'aged 19 on D'),
    unsure(ok('2007-11'), '19 if born 1 Nov, 18 if born 30 Nov'),
  ]),
  rule('age', 'age_lt', 'month', 18, null, [
    pass(ok('2009-03'), 'aged 17 on D'),
    fail(ok('2008-01'), 'aged 18 on D'),
    unsure(ok('2008-11'), '18 if born 1 Nov, 17 if born 30 Nov'),
  ]),
  rule('age', 'age_between', 'month', 18, 25, [
    pass(ok('2005-06'), 'aged 21 on D'),
    fail(ok('2009-03'), 'aged 17 on D'),
    fail(ok('2000-01'), 'aged 26 on D'),
    unsure(ok('2008-11'), 'deciding month at the low limit'),
    unsure(ok('2000-11'), 'deciding month at the high limit: 26 if born 1 Nov, 25 if born 30 Nov'),
  ]),
  rule('document', 'has_document', 'document', null, null, [pass(ok(true), 'held'), fail(ok(false), 'not held')]),
];

/** ENG-2, INT-3: every rule also gets the three answers that must never be a fail. */
export const OPERATOR_CASES = RULES.map((item) => ({
  ...item,
  cases: [
    ...item.cases,
    ...UNKNOWN_ANSWERS.map(([note, answer]) => ({ answer, expected: 'unknown', note })),
  ],
}));

/**
 * CONTRACTS §1.5: `months` runs from the current month (Nov 2026) to the month by whose end the
 * student certainly meets the bound, which is the month that holds their birthday.
 */
export const WAIT_MONTHS_CASES = [
  { operator: 'age_gte', value: 18, value_2: null, birth_month: '2009-03', months: 4, note: 'Nov 2026 to Mar 2027' },
  { operator: 'age_gte', value: 18, value_2: null, birth_month: '2009-12', months: 13, note: 'Nov 2026 to Dec 2027' },
  { operator: 'age_gt', value: 17, value_2: null, birth_month: '2009-03', months: 4, note: 'above 17 means 18, in Mar 2027' },
  { operator: 'age_between', value: 18, value_2: 25, birth_month: '2009-03', months: 4, note: 'the low bound is met in Mar 2027' },
];

/** §1.7, worked by hand from the persona tables. Interest fit changes order, never status. */
export const RANKING_CASES = [
  {
    name: 'Asha, no interest cards',
    persona_id: 'per_fixture_asha',
    interest_cards: [],
    shown: opp(['a', 'n', 'p', 'o', 'g', 'k', 'l', 'r', 'b', 'm', 'c', 'q', 'i', 'd', 'h']),
    see_all: opp(['e', 'f', 'j']),
    hidden: [],
    counts: { eligible: 8, near: 4, need_info: 3, not_eligible: 3 },
  },
  {
    name: 'Asha with the wiring card: P, R move up, no status changes',
    persona_id: 'per_fixture_asha',
    interest_cards: ['opt_fixture_interest_wiring'],
    shown: opp(['p', 'a', 'n', 'o', 'g', 'k', 'r', 'l', 'b', 'm', 'c', 'q', 'i', 'd', 'h']),
    see_all: opp(['e', 'f', 'j']),
    hidden: [],
    counts: { eligible: 8, near: 4, need_info: 3, not_eligible: 3 },
  },
  {
    name: 'Chitra cannot move, so M is hidden and left out of the counts',
    persona_id: 'per_fixture_chitra',
    interest_cards: [],
    shown: opp(['o', 'p', 'g', 'n', 'r', 'b', 'c', 'j', 'q', 'e', 'd', 'h', 'i']),
    see_all: opp(['a', 'f', 'k', 'l']),
    hidden: opp(['m']),
    counts: { eligible: 4, near: 5, need_info: 4, not_eligible: 4 },
  },
];

/**
 * §1.8 walked by hand for Asha. At each step the listed question has the highest score, then the
 * lowest priority. `answer` is what she gives; the note gives the score that decided it.
 */
export const INTERVIEW_WALK = {
  persona_id: 'per_fixture_asha',
  never_asked: ['q_fixture_never_asked', 'q_fixture_sensitive_unneeded', 'q_fixture_hostel'],
  steps: [
    { type: 'question', question_id: 'q_fixture_stage', answer: ok('class_12'), note: 'score 4: A, B, L, M' },
    { type: 'question', question_id: 'q_fixture_gender', answer: ok('female'), note: 'score 3: F, N, O; ties with bank, lower priority wins' },
    { type: 'question', question_id: 'q_fixture_has_bank', answer: ok(false), note: 'score 3: C, E, O. Hostel is now moot because F has failed' },
    { type: 'question', question_id: 'q_fixture_birth_month', answer: ok('2009-03'), note: 'score 2: D, R; ties with marks and skills' },
    { type: 'question', question_id: 'q_fixture_marks', answer: ok({ min: 60, max: 79 }), note: 'score 2: A, P; ties with skills' },
    { type: 'question', question_id: 'q_fixture_skills', answer: ok(['wiring']), note: 'score 2: N, Q' },
    { type: 'question', question_id: 'q_fixture_can_relocate', answer: ok(true), note: 'score 1: M; ties with exam and works' },
    { type: 'question', question_id: 'q_fixture_exam_passed', answer: ok(false), note: 'score 1: E; C is near either way' },
    { type: 'question', question_id: 'q_fixture_works', answer: ok(true), note: 'score 1: G' },
    { type: 'question', question_id: 'q_fixture_work_hours', answer: { state: 'unknown' }, note: 'score 1: G; available now that works is true' },
    { type: 'interest_cards' },
    { type: 'why_we_ask' },
    { type: 'question', question_id: 'q_fixture_doc_marksheet', answer: ok(false), note: 'score 2: B, E' },
    { type: 'question', question_id: 'q_fixture_income', answer: { state: 'prefer_not_to_say' }, note: 'score 1: H; lowest priority of the four' },
    { type: 'question', question_id: 'q_fixture_category', answer: ok('fixture_group_x'), note: 'score 1: I' },
    { type: 'question', question_id: 'q_fixture_disability', answer: ok(false), note: 'score 1: J' },
    { type: 'question', question_id: 'q_fixture_minority', answer: { state: 'unknown' }, note: 'score 1: K' },
    { type: 'done' },
  ],
};
