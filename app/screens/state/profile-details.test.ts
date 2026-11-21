import { describe, expect, test } from 'vitest';
import { applyProfileEdit, birthOf, districtOf, progressOf, relocateOf, stageOf } from './profile-details';
import { createProfileState, markPathwayOpened, setApplied } from './profile-state';

const NOW = '2026-11-23T11:00:00+05:30';
const made = () => createProfileState('guntur', { birth: '2009-03', stage: 'class_12' });

describe('the details asked at sign-up (AUTH-2)', () => {
  test('[row 48] the birth month and stage are the engine\'s own fields, so the interview never asks them again', () => {
    const state = made();
    expect(state.input.answers.f_birth_month).toEqual({ state: 'answered', value: '2009-03' });
    expect(state.input.answers.f_education_stage).toEqual({ state: 'answered', value: 'class_12' });
    expect(birthOf(state)).toEqual({ year: '2009', month: '03' });
    expect(stageOf(state)).toBe('class_12');
    expect(districtOf(state)).toBe('guntur');
  });
  test('[row 48] a profile made without them (the old way) has neither', () => {
    const state = createProfileState('guntur');
    expect(birthOf(state)).toBeNull();
    expect(stageOf(state)).toBeNull();
  });
});

describe('editing the profile (PROF-1, row 50)', () => {
  test('[row 50] changing the stage or birth month writes the engine field, which re-runs matching', () => {
    const edited = applyProfileEdit(made(), { stage: 'class_10', birth: '2008-03' }, NOW);
    expect(edited.input.answers.f_education_stage).toEqual({ state: 'answered', value: 'class_10' });
    expect(edited.input.answers.f_birth_month).toEqual({ state: 'answered', value: '2008-03' });
    expect(edited.input).not.toBe(made().input);
  });
  test('[row 50] saving with no real change returns the same state, so matching is not disturbed', () => {
    const state = made();
    expect(applyProfileEdit(state, { stage: 'class_12', birth: '2009-03', district: 'guntur' }, NOW)).toBe(state);
  });
  test('[row 50] relocation is yes, no or unknown, and unknown is never a no', () => {
    const state = made();
    expect(relocateOf(state)).toBeNull();
    expect(relocateOf(applyProfileEdit(state, { relocate: true }, NOW))).toBe(true);
    expect(relocateOf(applyProfileEdit(state, { relocate: false }, NOW))).toBe(false);
    const unknown = applyProfileEdit(applyProfileEdit(state, { relocate: false }, NOW), { relocate: null }, NOW);
    expect(unknown.input.answers.f_can_relocate).toEqual({ state: 'unknown' });
    expect(relocateOf(unknown)).toBeNull();
  });
  test('[row 50] stream and languages spoken are display details: kept in the state, never in the engine input', () => {
    const edited = applyProfileEdit(made(), { stream: 'science', languages: ['en', 'hi'] }, NOW);
    expect(edited.details).toEqual({ stream: 'science', languages: ['en', 'hi'] });
    expect(JSON.stringify(edited.input)).not.toContain('science');
    expect(JSON.stringify(edited.input)).not.toContain('"hi"');
  });
});

describe('the progress line (PROF-1)', () => {
  test('[row 50] counts only what the student has really done', () => {
    expect(progressOf(made(), false, null)).toEqual({ done: 1, total: 9 });
    let state = markPathwayOpened(made(), NOW);
    state = setApplied(state, 'opp_a', true, NOW);
    expect(progressOf(state, true, null)).toEqual({ done: 4, total: 9 });
  });
});
