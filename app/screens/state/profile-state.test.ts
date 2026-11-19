import { describe, expect, test } from 'vitest';
import {
  acknowledgeWhyWeAsk,
  appliedCount,
  createProfileState,
  documentHeld,
  finishInterestStep,
  markPathwayOpened,
  recordAnswer,
  setApplied,
  heardAnswer,
  heardTally,
  setDocumentHeld,
  setHeard,
} from './profile-state';

const NOW = '2026-11-23T11:00:00+05:30';

describe('createProfileState', () => {
  test('fills the district from the region picker, so it is never asked (LNG-3)', () => {
    const state = createProfileState('fixture_district_one');
    expect(state.input.answers.f_district).toEqual({ state: 'answered', value: 'fixture_district_one' });
    expect(state.facts.interview_started).toBe(false);
  });
});

describe('recordAnswer', () => {
  test('stores the answer and marks the interview as started', () => {
    const state = recordAnswer(createProfileState('d'), 'f_gender', { state: 'answered', value: 'female' }, NOW);
    expect(state.input.answers.f_gender).toEqual({ state: 'answered', value: 'female' });
    expect(state.facts.interview_started).toBe(true);
    expect(state.facts.last_active_at).toBe(NOW);
  });

  test('keeps "I don\'t know" as unknown rather than dropping it (INT-3)', () => {
    const state = recordAnswer(createProfileState('d'), 'f_gender', { state: 'unknown' }, NOW);
    expect(state.input.answers.f_gender).toEqual({ state: 'unknown' });
  });

  test('does not change the state it was given', () => {
    const before = createProfileState('d');
    recordAnswer(before, 'f_gender', { state: 'unknown' }, NOW);
    expect(before.input.answers.f_gender).toBeUndefined();
  });
});

describe('interview steps', () => {
  test('the interest step records its cards and is not asked again', () => {
    const state = finishInterestStep(createProfileState('d'), ['opt_a'], NOW);
    expect(state.input.interest_cards).toEqual(['opt_a']);
    expect(state.input.interest_step_done).toBe(true);
  });

  test('the "why we ask" screen is acknowledged with the reserved answer (CONTRACTS §1.8)', () => {
    const state = acknowledgeWhyWeAsk(createProfileState('d'), NOW);
    expect(state.input.answers.f_why_we_ask_ack).toEqual({ state: 'answered', value: true });
  });
});

describe('checklist (PTH-2, CONTRACTS §1.3)', () => {
  test('a tick writes the document answer, so it can resolve a gap', () => {
    const state = setDocumentHeld(createProfileState('d'), 'doc_id', true, NOW);
    expect(state.input.answers.doc_id).toEqual({ state: 'answered', value: true });
    expect(documentHeld(state, 'doc_id')).toBe(true);
    expect(state.facts.checklist_ticked).toBe(true);
  });

  test('removing a tick records that the document is not held', () => {
    const ticked = setDocumentHeld(createProfileState('d'), 'doc_id', true, NOW);
    const state = setDocumentHeld(ticked, 'doc_id', false, NOW);
    expect(state.input.answers.doc_id).toEqual({ state: 'answered', value: false });
    expect(documentHeld(state, 'doc_id')).toBe(false);
  });

  test('an unanswered document is not held', () => {
    expect(documentHeld(createProfileState('d'), 'doc_id')).toBe(false);
  });
});

describe('"I applied" (PTH-6)', () => {
  test('counts each opportunity once', () => {
    const once = setApplied(createProfileState('d'), 'opp_a', true, NOW);
    const twice = setApplied(once, 'opp_a', true, NOW);
    expect(appliedCount(twice)).toBe(1);
  });

  test('can be undone', () => {
    const state = setApplied(setApplied(createProfileState('d'), 'opp_a', true, NOW), 'opp_a', false, NOW);
    expect(appliedCount(state)).toBe(0);
  });
});

test('opening a pathway is recorded for the journey stage', () => {
  expect(markPathwayOpened(createProfileState('d'), NOW).facts.pathway_opened).toBe(true);
});

describe('"have you heard of this before?" (PTH-3)', () => {
  test('[row 29] is recorded per opportunity and starts unanswered', () => {
    const base = createProfileState('d');
    expect(heardAnswer(base, 'opp_a')).toBeNull();
    const state = setHeard(setHeard(base, 'opp_a', true, NOW), 'opp_b', false, NOW);
    expect(heardAnswer(state, 'opp_a')).toBe(true);
    expect(heardAnswer(state, 'opp_b')).toBe(false);
    expect(heardAnswer(state, 'opp_c')).toBeNull();
  });
  test('[row 29] counts how many answered matches were new to the student', () => {
    const state = setHeard(setHeard(setHeard(createProfileState('d'), 'a', true, NOW), 'b', false, NOW), 'c', false, NOW);
    expect(heardTally(state, ['a', 'b', 'c', 'd'])).toEqual({ answered: 3, new_to_you: 2 });
    expect(heardTally(state, ['d'])).toEqual({ answered: 0, new_to_you: 0 });
  });
  test('[row 29] an answer changes nothing the server would be sent', () => {
    const state = setHeard(createProfileState('d'), 'a', false, NOW);
    expect(state.outbox).toBeUndefined();
  });
});
