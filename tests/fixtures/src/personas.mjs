// Fixture personas with HAND-WORKED expected results (CONTRACTS §2.2.8, §7.3).
// Every status below was worked out by hand from the conditions in opportunities.mjs and the
// §1.4 and §1.5 rules, on the demo clock (D = 2026-11-23). Nothing here came from a program.
// Asha's column is the §7.2 table itself.
import { DISTRICT_ONE, DISTRICT_TWO } from './common.mjs';

const yes = { state: 'answered', value: true };
const no = { state: 'answered', value: false };
const dontKnow = { state: 'unknown' };
const refuse = { state: 'prefer_not_to_say' };
const pick = (value) => ({ state: 'answered', value });
const band = (min, max) => ({ state: 'answered', value: max === undefined ? { min } : { min, max } });

/** Timing depends on the clock, never on the student, so one hand-worked list serves everyone. */
export const TIMING_BY_LETTER = {
  a: 'open_now', // D-10 to D+30
  b: 'closing_soon', // closes D+14, the last day that counts as soon
  c: 'rolling',
  d: 'opens_later', // opens D+30
  e: 'closed_this_cycle', // only a last_cycle row
  f: 'closed_this_cycle', // D-60 to D-30 has passed, nothing announced
  g: 'open_now', // listed_open
  h: 'opens_later', // opens D+30; the last_cycle row changes nothing
  i: 'closed_this_cycle', // only a last_cycle row
  j: 'rolling',
  k: 'open_now', // D-1 to D+40, closes in more than 14 days
  l: 'closing_soon', // D to D: closes today, 0 days
  m: 'rolling',
  n: 'open_now', // blank opens_on counts as open, closes D+40
  o: 'open_now', // opened D-5, blank closes_on never becomes closing soon
  p: 'open_now', // closes D+15, one day past the 14-day limit
  q: 'opens_later', // two future windows, the earlier one (D+10) decides
  r: 'closing_soon', // two open windows, the earlier close (D+5) decides
};

const row = (status, gaps, note) => ({ status, gaps, note });
const E = (note) => row('eligible', [], note);
const I = (note) => row('need_info', [], note);
const X = (note) => row('not_eligible', [], note);
const N = (gaps, note) => row('near', gaps, note);

export const PERSONAS = [
  {
    slug: 'asha',
    first_name: 'Asha Fixture',
    description: 'FIXTURE persona from the CONTRACTS 7.2 table. Under 18, Class 12, can move.',
    answers: {
      f_district: pick(DISTRICT_ONE),
      f_education_stage: pick('class_12'),
      f_birth_month: pick('2009-03'),
      f_gender: pick('female'),
      f_can_relocate: yes,
      f_fixture_marks: band(60, 79),
      f_fixture_skills: pick(['wiring']),
      f_fixture_has_bank: no,
      f_fixture_exam_passed: no,
      f_fixture_hostel: dontKnow,
      f_fixture_works: yes,
      f_fixture_income: refuse,
      f_fixture_category: pick('fixture_group_x'),
      f_fixture_disability: no,
      f_fixture_minority: dontKnow,
      doc_fixture_marksheet: no,
    },
    expected: {
      a: E('Class 12 is listed and marks 60 to 79 meet 60.'),
      b: N(['b_doc'], 'Stage passes. No mark sheet is one fixable document gap.'),
      c: N(['c_bank', 'c_exam'], 'No bank account and no exam: two fixable gaps.'),
      d: N(['d_age'], 'Aged 17 on D, so the age 18 rule fails and can be waited for.'),
      e: X('Bank, exam and mark sheet all fail: three fixable gaps is more than two.'),
      f: X('Gender rule fails and cannot change. The hostel answer is unknown.'),
      g: I('Works passes. Weekly hours are unanswered.'),
      h: I('Income is prefer not to say, so the group is unknown.'),
      i: E('Group X is on the list.'),
      j: X('The disability rule fails and cannot change.'),
      k: I('Community answer is I do not know.'),
      l: E('Class 12 is listed. The income certificate is a document, not a condition.'),
      m: E('Studying now passes, and she can move, so it stays visible.'),
      n: E('Gender alternative fails, wiring alternative passes, so the group passes.'),
      o: N(['o_bank'], 'Both alternatives fail. The bank alternative is fixable.'),
      p: E('Marks 60 to 79 sit inside 40 to 79.'),
      q: E('Her skills do not include welding.'),
      r: E('Aged 17, which is at most 25.'),
    },
  },
  {
    slug: 'bharat',
    first_name: 'Bharat Fixture',
    description: 'FIXTURE persona. Over 18, degree student, answers everything.',
    answers: {
      f_district: pick(DISTRICT_ONE),
      f_education_stage: pick('degree'),
      f_birth_month: pick('2005-06'),
      f_gender: pick('male'),
      f_can_relocate: yes,
      f_fixture_marks: band(80, 100),
      f_fixture_skills: pick(['typing']),
      f_fixture_has_bank: yes,
      f_fixture_exam_passed: yes,
      f_fixture_hostel: yes,
      f_fixture_works: no,
      f_fixture_income: band(0, 149),
      f_fixture_category: pick('fixture_group_z'),
      f_fixture_disability: yes,
      f_fixture_minority: pick('fixture_community_y'),
      doc_fixture_marksheet: yes,
    },
    expected: {
      a: E('Degree is listed and marks 80 to 100 meet 60.'),
      b: X('Degree is not on the stage list, which cannot change.'),
      c: E('Bank account and exam both pass.'),
      d: E('Aged 21, at least 18.'),
      e: E('Bank, exam and mark sheet all pass.'),
      f: E('Male passes and the hostel answer is yes.'),
      g: N(['g_works'], 'Does not work: one fixable gap. Hours stay unknown.'),
      h: E('Income 0 to 149 is at most 200.'),
      i: X('Group Z is not on the list, which cannot change.'),
      j: E('The disability rule passes.'),
      k: E('Community Y matches.'),
      l: E('Degree is listed.'),
      m: E('Studying now passes and he can move.'),
      n: E('Gender alternative passes, so the group passes.'),
      o: E('Both alternatives pass.'),
      p: N(['p_marks'], 'Marks 80 to 100 are all above 79: one fixable gap.'),
      q: E('Typing is not welding.'),
      r: E('Aged 21, at most 25.'),
    },
  },
  {
    slug: 'chitra',
    first_name: 'Chitra Fixture',
    description: 'FIXTURE persona. Cannot move; her birthday month is the deciding month.',
    answers: {
      f_district: pick(DISTRICT_ONE),
      f_education_stage: pick('class_10'),
      f_birth_month: pick('2008-11'),
      f_gender: pick('female'),
      f_can_relocate: no,
      f_fixture_marks: band(40, 59),
      f_fixture_skills: pick([]),
      f_fixture_has_bank: yes,
      f_fixture_exam_passed: no,
      f_fixture_hostel: no,
      f_fixture_works: no,
      f_fixture_income: band(150, 250),
      f_fixture_category: dontKnow,
      f_fixture_disability: dontKnow,
      f_fixture_minority: pick('fixture_community_x'),
      doc_fixture_marksheet: no,
    },
    expected: {
      a: X('Class 10 is not on the stage list, which cannot change.'),
      b: N(['b_doc'], 'Class 10 is listed. No mark sheet is one fixable gap.'),
      c: N(['c_exam'], 'Bank passes, exam fails: one fixable gap.'),
      d: I('Born Nov 2008: 17 if born on the 30th, 18 if on the 1st, so unknown.'),
      e: N(['e_doc', 'e_exam'], 'Bank passes. Exam and mark sheet are two fixable gaps.'),
      f: X('Gender rule fails and cannot change.'),
      g: N(['g_works'], 'Does not work: one fixable gap. Hours stay unknown.'),
      h: I('Income band 150 to 250 straddles the 200 limit.'),
      i: I('Category answer is I do not know.'),
      j: I('Disability answer is I do not know.'),
      k: X('Community X does not match, which cannot change.'),
      l: X('Class 10 is not on the stage list.'),
      m: E('Studying now passes. She cannot move, so it is hidden, not failed.'),
      n: N(['n_skills'], 'Both alternatives fail. The skills alternative is fixable.'),
      o: E('Gender alternative fails, bank alternative passes.'),
      p: E('Marks 40 to 59 sit inside 40 to 79.'),
      q: E('An empty skills list contains no welding.'),
      r: E('Aged 17 or 18, at most 25 either way.'),
    },
  },
  {
    slug: 'dev',
    first_name: 'Dev Fixture',
    description: 'FIXTURE persona. Every sensitive answer is prefer not to say; age unknown.',
    answers: {
      f_district: pick(DISTRICT_ONE),
      f_education_stage: pick('iti'),
      f_birth_month: dontKnow,
      f_gender: pick('male'),
      f_can_relocate: dontKnow,
      f_fixture_marks: dontKnow,
      f_fixture_skills: dontKnow,
      f_fixture_has_bank: yes,
      f_fixture_exam_passed: no,
      f_fixture_hostel: dontKnow,
      f_fixture_works: dontKnow,
      f_fixture_income: refuse,
      f_fixture_category: refuse,
      f_fixture_disability: refuse,
      f_fixture_minority: refuse,
      doc_fixture_marksheet: refuse,
    },
    expected: {
      a: X('ITI is not on the stage list, which cannot change.'),
      b: I('ITI is listed. The mark sheet answer is prefer not to say.'),
      c: N(['c_exam'], 'Bank passes, exam fails: one fixable gap.'),
      d: I('Birth month is unknown.'),
      e: N(['e_exam'], 'Bank passes, exam fails. The mark sheet stays unknown.'),
      f: I('Male passes. The hostel answer is unknown.'),
      g: I('Works is unknown and hours are unanswered.'),
      h: I('Income is prefer not to say.'),
      i: I('Category is prefer not to say.'),
      j: I('Disability is prefer not to say.'),
      k: I('Community is prefer not to say.'),
      l: X('ITI is not on the stage list.'),
      m: E('Studying now passes. An unknown move answer keeps it visible.'),
      n: E('Gender alternative passes, so the group passes.'),
      o: E('Gender alternative passes, so the group passes.'),
      p: I('Marks are unknown.'),
      q: I('Skills are unknown.'),
      r: I('Birth month is unknown.'),
    },
  },
  {
    slug: 'blank',
    first_name: 'Blank Fixture',
    description: 'FIXTURE persona. Nothing answered, so nothing may ever be Not eligible.',
    answers: {},
    expected: Object.fromEntries(
      Object.keys(TIMING_BY_LETTER).map((letter) => [letter, I('Nothing is answered, so every group is unknown.')]),
    ),
  },
];

/** The second district's timing, worked by hand on D = 2026-11-23 from the windows in opportunities.mjs. */
export const TIMING_TWO = {
  two_a: 'rolling',
  two_b: 'open_now', // listed_open
  two_c: 'open_now', // D-2 to D+40
  two_d: 'open_now', // D-40 to D+30
  two_e: 'opens_later', // opens D+60
  two_f: 'open_now', // D-30 to D+40
  two_g: 'open_now', // D-30 to D+60
  two_h: 'closing_soon', // D-20 to D+7: closes in 7 days
  two_i: 'opens_later', // opens D+10
  two_j: 'rolling',
  two_k: 'closing_soon', // D-5 to D+5: closes in 5 days
};

/**
 * Esha answers only the final-year question. Gita, Ira and Hari answer everything the second district asks.
 * A field a persona does not list is unanswered, which the engine treats like "I do not know" (unknown, never a fail).
 */
export const SECOND_DISTRICT_PERSONAS = [
  {
    slug: 'two_esha',
    first_name: 'Esha Fixture',
    description: 'FIXTURE persona for the second district pack.',
    answers: { f_district: pick(DISTRICT_TWO), f_fixture_two_year: yes },
    expected: {
      two_a: E('Final year answer is yes.'),
      two_b: X('The rule needs no final year, which cannot change.'),
      two_c: I('Gender is unanswered, so the group is unknown.'),
      two_d: I('Disability and the UDID card are unanswered.'),
      two_e: I('Disability and the UDID card are unanswered.'),
      two_f: E('Final year is yes.'),
      two_g: E('Final year is yes, and the exam fix only matters when it fails.'),
      two_h: E('Final year is yes.'),
      two_i: E('Final year is yes.'),
      two_j: E('Final year is yes.'),
      two_k: I('Gender is unanswered, so the group is unknown.'),
    },
    timing: TIMING_TWO,
  },
  {
    slug: 'two_gita',
    first_name: 'Gita Fixture',
    description: 'FIXTURE persona. A girl in her final year with a disability and no UDID card yet.',
    answers: {
      f_district: pick(DISTRICT_TWO),
      f_fixture_two_year: yes,
      f_gender: pick('female'),
      f_fixture_disability: yes,
      doc_udid_card: no,
    },
    expected: {
      two_a: E('Final year is yes.'),
      two_b: X('The rule needs no final year, which cannot change.'),
      two_c: E('Female passes.'),
      two_d: N(['two_d_udid'], 'The disability rule passes. No UDID card is one fixable document gap.'),
      two_e: N(['two_e_udid'], 'The disability rule passes. No UDID card is one fixable document gap.'),
      two_f: E('Final year is yes.'),
      two_g: E('Final year is yes.'),
      two_h: E('Final year is yes.'),
      two_i: E('Final year is yes.'),
      two_j: E('Final year is yes.'),
      two_k: X('The rule needs a boy, which cannot change.'),
    },
    timing: TIMING_TWO,
  },
  {
    // Same as Gita, but she prefers not to say about disability: the PwD filter must stay off (DISC-3) and the
    // results are the same, because the UDID gap fails on its own and an unknown group never adds to a gap (row 6).
    slug: 'two_ira',
    first_name: 'Ira Fixture',
    description: 'FIXTURE persona. A girl in her final year. She prefers not to say about disability.',
    answers: {
      f_district: pick(DISTRICT_TWO),
      f_fixture_two_year: yes,
      f_gender: pick('female'),
      f_fixture_disability: refuse,
      doc_udid_card: no,
    },
    expected: {
      two_a: E('Final year is yes.'),
      two_b: X('The rule needs no final year, which cannot change.'),
      two_c: E('Female passes.'),
      two_d: N(['two_d_udid'], 'Disability is prefer not to say, so that group is unknown. No UDID card is one fixable gap.'),
      two_e: N(['two_e_udid'], 'Disability is prefer not to say, so that group is unknown. No UDID card is one fixable gap.'),
      two_f: E('Final year is yes.'),
      two_g: E('Final year is yes.'),
      two_h: E('Final year is yes.'),
      two_i: E('Final year is yes.'),
      two_j: E('Final year is yes.'),
      two_k: X('The rule needs a boy, which cannot change.'),
    },
    timing: TIMING_TWO,
  },
  {
    slug: 'two_hari',
    first_name: 'Hari Fixture',
    description: 'FIXTURE persona. A boy in his final year with no disability.',
    answers: {
      f_district: pick(DISTRICT_TWO),
      f_fixture_two_year: yes,
      f_gender: pick('male'),
      f_fixture_disability: no,
      doc_udid_card: dontKnow,
    },
    expected: {
      two_a: E('Final year is yes.'),
      two_b: X('The rule needs no final year, which cannot change.'),
      two_c: X('The rule needs a girl, which cannot change.'),
      two_d: X('No disability fails a rule that cannot change.'),
      two_e: X('No disability fails a rule that cannot change.'),
      two_f: E('Final year is yes.'),
      two_g: E('Final year is yes.'),
      two_h: E('Final year is yes.'),
      two_i: E('Final year is yes.'),
      two_j: E('Final year is yes.'),
      two_k: E('Male passes.'),
    },
    timing: TIMING_TWO,
  },
];

export function buildPersona(persona, timing = TIMING_BY_LETTER) {
  return {
    persona_id: `per_fixture_${persona.slug}`,
    first_name: persona.first_name,
    is_demo: false,
    description: persona.description,
    answers: persona.answers,
    interest_cards: [],
    interest_step_done: false,
    expected: Object.entries(persona.expected).map(([letter, item]) => ({
      opportunity_id: `opp_fixture_${letter}`,
      expected_status: item.status,
      expected_timing_state: (persona.timing ?? timing)[letter],
      expected_gap_condition_ids: item.gaps.map((slug) => `cond_fixture_${slug}`).sort(),
      worked_by_initials: 'FX',
      working_note: item.note,
    })),
  };
}
