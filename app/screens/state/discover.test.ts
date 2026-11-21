// Row 53 (tab counts), row 54 (filters and search) and row 55 (the PwD default), unit halves. The results are written out by hand
// from the second fixture district's hand-worked table (tests/e2e/support/discover-tables.ts, the demo date 23 Nov 2026), so no
// expected value comes from the code under test.
import { describe, expect, test } from 'vitest';
import type { OpportunityResult, Status, TimingState } from '../../core';
import {
  CATEGORIES,
  answeredDisability,
  matchesSearch,
  resultMap,
  startingFilters,
  tabCounts,
  toggle,
  visibleIds,
  type DiscoverFilters,
  type DiscoverRecord,
  type FilterContext,
} from './discover';

const result = (id: string, status: Status, timing: TimingState, prepare = false): OpportunityResult =>
  ({
    opportunity_id: id,
    sensitive: false,
    status,
    conditions: [],
    gaps: [],
    unknown_question_ids: [],
    timing: { state: timing, opens_on: null, closes_on: null, days_to_close: null, checked_on: null, label_key: `timing.${timing}`, source: null },
    prepare_now: { shown: prepare, items: [] },
    visible: true,
    interest_fit: 0,
  }) as OpportunityResult;

const record = (id: string, type: string, more: Partial<DiscoverRecord> = {}): DiscoverRecord => ({
  opportunity_id: id,
  name_key: `opp.${id}.name`,
  explanation_key: `opp.${id}.explanation`,
  type,
  geographic_scope: 'district',
  streams: [],
  ...more,
});

// A girl's view of the second fixture district: B and K are Not eligible, so they sit behind "See all".
const RECORDS = [
  record('a', 'scholarship'),
  record('b', 'apprenticeship'),
  record('c', 'scholarship', { girls_only: true }),
  record('d', 'scholarship', { pwd_relevant: true }),
  record('e', 'iti_seat', { pwd_relevant: true }),
  record('f', 'entrance_exam', { streams: ['science'], exam_needed: true }),
  record('g', 'polytechnic_seat', { streams: ['technical'], exam_needed: true }),
  record('h', 'apprenticeship'),
  record('i', 'internship', { geographic_scope: 'national', streams: ['commerce'] }),
  record('j', 'apprenticeship', { geographic_scope: 'state' }),
  record('k', 'scholarship'),
];
const RESULTS = [
  result('a', 'eligible', 'rolling'),
  result('b', 'not_eligible', 'open_now'),
  result('c', 'eligible', 'open_now'),
  result('d', 'near', 'open_now'),
  result('e', 'near', 'opens_later', true),
  result('f', 'eligible', 'open_now'),
  result('g', 'eligible', 'open_now'),
  result('h', 'eligible', 'closing_soon'),
  result('i', 'eligible', 'opens_later', true),
  result('j', 'eligible', 'rolling'),
  result('k', 'not_eligible', 'closing_soon'),
];
const SHOWN = ['a', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
const records = new Map(RECORDS.map((item) => [item.opportunity_id, item]));
const results = resultMap({ results: RESULTS } as never);
const own = { state: 'state_two', district: 'district_two' };
const context: FilterContext = {
  records,
  pack: own,
  words: (item) => (item.opportunity_id === 'c' ? 'Scholarship for girls' : item.opportunity_id === 'g' ? 'Diploma seat' : `Item ${item.opportunity_id}`),
};
const for_you = CATEGORIES[0]!;
const show = (filters: DiscoverFilters, category = for_you) => visibleIds(SHOWN, category, filters, results, context);
const base = startingFilters(own, false);

describe('[row 53] the category tabs', () => {
  test('[row 53] counts by status cover the shown opportunities only, per category', () => {
    const shown = SHOWN.map((id) => results.get(id)!);
    const byId = Object.fromEntries(CATEGORIES.map((category) => [category.id, tabCounts(category, shown, records)]));
    expect(byId.for_you).toEqual({ eligible: 7, near: 2, need_info: 0 });
    expect(byId.scholarships).toEqual({ eligible: 2, near: 1, need_info: 0 });
    expect(byId.exams).toEqual({ eligible: 1, near: 0, need_info: 0 });
    expect(byId.admissions).toEqual({ eligible: 1, near: 1, need_info: 0 });
    expect(byId.courses).toEqual({ eligible: 0, near: 0, need_info: 0 });
    expect(byId.certifications).toEqual({ eligible: 0, near: 0, need_info: 0 });
    expect(byId.apprenticeships).toEqual({ eligible: 2, near: 0, need_info: 0 });
    expect(byId.internships).toEqual({ eligible: 1, near: 0, need_info: 0 });
  });

  test('[row 53] the six category tabs together hold every shown opportunity exactly once', () => {
    const held = CATEGORIES.filter((category) => category.id !== 'for_you').flatMap((category) => show(base, category));
    expect([...held].sort()).toEqual([...SHOWN].sort());
  });
});

describe('[row 54] filters and search', () => {
  test('[row 54] no filter shows the whole list in the engine order', () => {
    expect(show(base)).toEqual(SHOWN);
  });

  test('[row 54] each filter keeps its hand-worked set', () => {
    expect(show(toggle(base, 'closing_14', true))).toEqual(['h']);
    expect(show(toggle(base, 'prepare_now', true))).toEqual(['e', 'i']);
    expect(show(toggle(base, 'girls_only', true))).toEqual(['c']);
    expect(show(toggle(base, 'pwd', true))).toEqual(['d', 'e']);
    expect(show(toggle(base, 'no_exam', true))).toEqual(['a', 'c', 'd', 'e', 'h', 'i', 'j']);
    const open = show(toggle(base, 'open_now', true));
    expect(open).toEqual(expect.arrayContaining(['c', 'd', 'f', 'g']));
    expect(open).not.toContain('e');
    expect(open).not.toContain('i');
  });

  test('[row 54] a stream keeps "any stream" opportunities and the chosen one', () => {
    expect(show({ ...base, stream: 'science' })).toEqual(['a', 'c', 'd', 'e', 'f', 'h', 'j']);
    expect(show({ ...base, stream: 'technical' })).toEqual(['a', 'c', 'd', 'e', 'g', 'h', 'j']);
    expect(show({ ...base, stream: 'commerce' })).toEqual(['a', 'c', 'd', 'e', 'h', 'i', 'j']);
    expect(show({ ...base, stream: 'any' })).toEqual(SHOWN);
  });

  test('[row 54] filters combine with AND', () => {
    expect(show(toggle(toggle(base, 'girls_only', true), 'open_now', true))).toEqual(['c']);
    expect(show(toggle(toggle(base, 'girls_only', true), 'closing_14', true))).toEqual([]);
    expect(show(toggle(toggle(base, 'pwd', true), 'prepare_now', true))).toEqual(['e']);
    expect(show(toggle({ ...base, stream: 'science' }, 'no_exam', true))).toEqual(['a', 'c', 'd', 'e', 'h', 'j']);
  });

  test('[row 54] another region keeps national opportunities and drops the rest', () => {
    expect(show({ ...base, state: 'state_one', district: 'district_one' })).toEqual(['i']);
    // Only the state changed: a state-scope opportunity goes, a district one stays.
    expect(show({ ...base, state: 'state_one' })).toEqual(SHOWN.filter((id) => id !== 'j'));
    expect(show({ ...base, state: 'state_two', district: 'district_two' })).toEqual(SHOWN);
  });

  test('[row 54] a filter never changes a status: the same results are read, only fewer shown', () => {
    const before = RESULTS.map((item) => item.status);
    show(toggle(base, 'girls_only', true));
    expect(RESULTS.map((item) => item.status)).toEqual(before);
  });

  test('[row 54] search is case-insensitive, over the words given, and combines with a filter', () => {
    expect(show({ ...base, search: 'GIRLS' })).toEqual(['c']);
    expect(show({ ...base, search: 'diploma' })).toEqual(['g']);
    expect(show({ ...base, search: 'zzzz' })).toEqual([]);
    expect(show({ ...base, search: '  ' })).toEqual(SHOWN);
    expect(show(toggle({ ...base, search: 'item' }, 'closing_14', true))).toEqual(['h']);
    expect(matchesSearch('पाठ', 'Scholarship for girls')).toBe(false);
    expect(matchesSearch('पाठ', 'FIXTURE हिन्दी पाठ: girls')).toBe(true);
  });

  test('[row 54] a record from an older pack, with none of the new fields, passes every stream and is not girls-only or PwD', () => {
    const old = new Map([['x', { opportunity_id: 'x', name_key: 'n', explanation_key: 'e' } as DiscoverRecord]]);
    const oldResults = new Map([['x', result('x', 'eligible', 'open_now')]]);
    const oldContext: FilterContext = { records: old, pack: own, words: () => '' };
    const ids = (filters: DiscoverFilters) => visibleIds(['x'], for_you, filters, oldResults, oldContext);
    expect(ids({ ...base, stream: 'arts' })).toEqual(['x']);
    expect(ids(toggle(base, 'girls_only', true))).toEqual([]);
    expect(ids(toggle(base, 'no_exam', true))).toEqual(['x']);
  });
});

describe('[row 55] the PwD default', () => {
  const questions = [
    { field_id: 'f_disability', value_type: 'boolean', sensitive_class: 'disability' },
    { field_id: 'f_gender', value_type: 'enum', sensitive_class: 'none' },
  ];
  const input = (answer: unknown) => ({ answers: { f_disability: answer }, interest_cards: [], interest_step_done: false }) as never;

  test('[row 55] only a "yes" turns the filter on by default', () => {
    expect(answeredDisability(input({ state: 'answered', value: true }), questions)).toBe(true);
    expect(answeredDisability(input({ state: 'answered', value: false }), questions)).toBe(false);
    expect(answeredDisability(input({ state: 'unknown' }), questions)).toBe(false);
    expect(answeredDisability(input({ state: 'prefer_not_to_say' }), questions)).toBe(false);
    expect(answeredDisability({ answers: {}, interest_cards: [], interest_step_done: false } as never, questions)).toBe(false);
  });

  test('[row 55] the starting filters carry the PwD chip only when asked, and it can be switched off', () => {
    expect(startingFilters(own, true).toggles).toEqual(['pwd']);
    expect(startingFilters(own, false).toggles).toEqual([]);
    expect(toggle(startingFilters(own, true), 'pwd', false).toggles).toEqual([]);
  });
});
