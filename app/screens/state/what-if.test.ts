// Row 64, unit half: "What if I...?". Expected statuses are worked by hand from the core fixture pack and Asha's answers
// (docs/TEST_PLAN.md section 7.2): B (Near) needs only doc_fixture_plain; C (Near) lacks a form and an exam; D (Near) lacks 7 months
// of age; O (Near) lacks a hostel. The stored profile is never changed by a trial, and a trial equals a fresh engine run.
// The property across every persona of every pack is tests/acceptance/what-if.test.ts.
import { describe, expect, test } from 'vitest';
import { DEMO_NOW, evaluateOpportunities } from '../../core';
import { ashaProfile, fixturePack } from '../../core/testing/fixture-pack';
import { createProfileState, documentHeld } from './profile-state';
import { addMonthsToInstant, confirmSteps, documentStep, simulate, waitUntil, whatIfSteps } from './what-if';

const pack = fixturePack();
const resultOf = (id: string) => evaluateOpportunities(ashaProfile(), pack, DEMO_NOW).results.find((r) => r.opportunity_id === id)!;
const recordOf = (id: string) => pack.opportunities.find((o) => o.opportunity_id === id)!;
const stepsOf = (id: string) => whatIfSteps(resultOf(id), recordOf(id));

describe('[row 64] the steps a gap allows', () => {
  test('[row 64] B has one step, getting the plain document; C has a form step and an exam step that set their flags to yes; D (a wait) has none', () => {
    expect(stepsOf('opp_fixture_b')).toEqual([{ condition_id: expect.any(String), field_id: 'doc_fixture_plain', answer: { state: 'answered', value: true }, document: true }]);
    expect(stepsOf('opp_fixture_c').map((s) => [s.field_id, s.answer, s.document])).toEqual([
      ['f_form', { state: 'answered', value: true }, false],
      ['f_exam', { state: 'answered', value: true }, false],
    ]);
    expect(stepsOf('opp_fixture_d')).toEqual([]);
  });

  test('[row 64] a wait lasts until the engine says the age is certain: D says 7 months, Asha turns 18 in June 2027, and a birth month counts once it has ended, so July', () => {
    expect(waitUntil(ashaProfile(), pack, DEMO_NOW, resultOf('opp_fixture_d'))).toBe('2027-07-23T11:00:00+05:30');
    expect(waitUntil(ashaProfile(), pack, DEMO_NOW, resultOf('opp_fixture_b'))).toBeNull();
  });
});

describe('[row 64] what if', () => {
  test('[row 64] getting the plain document turns B from Near to Eligible and changes nothing else', () => {
    expect(simulate(ashaProfile(), pack, DEMO_NOW, [documentStep('doc_fixture_plain')]).changes).toEqual([{ opportunity_id: 'opp_fixture_b', from: 'near', to: 'eligible' }]);
  });

  test('[row 64] one of C\'s two steps is not enough, and both together make C Eligible', () => {
    const [form, exam] = stepsOf('opp_fixture_c');
    expect(simulate(ashaProfile(), pack, DEMO_NOW, [form!]).changes.find((c) => c.opportunity_id === 'opp_fixture_c')).toBeUndefined();
    expect(simulate(ashaProfile(), pack, DEMO_NOW, [form!, exam!]).changes.find((c) => c.opportunity_id === 'opp_fixture_c')).toEqual({ opportunity_id: 'opp_fixture_c', from: 'near', to: 'eligible' });
  });

  test('[row 64] waiting the months D lacks turns D from Near to Eligible, and the clock is only moved on the copy', () => {
    const until = waitUntil(ashaProfile(), pack, DEMO_NOW, resultOf('opp_fixture_d'))!;
    expect(simulate(ashaProfile(), pack, DEMO_NOW, [], until).changes.find((c) => c.opportunity_id === 'opp_fixture_d')).toEqual({ opportunity_id: 'opp_fixture_d', from: 'near', to: 'eligible' });
  });

  test('[row 64] with no step and no wait nothing changes, and the evaluation is the real one', () => {
    const run = simulate(ashaProfile(), pack, DEMO_NOW, []);
    expect(run.changes).toEqual([]);
    expect(run.evaluation).toEqual(evaluateOpportunities(ashaProfile(), pack, DEMO_NOW));
  });

  test('[row 64] never mutates the stored profile or the pack', () => {
    const input = ashaProfile();
    const before = JSON.stringify([input, pack]);
    simulate(input, pack, DEMO_NOW, stepsOf('opp_fixture_c'), '2027-06-23T11:00:00+05:30');
    simulate(input, pack, DEMO_NOW, [documentStep('doc_fixture_plain')]);
    expect(JSON.stringify([input, pack])).toBe(before);
  });

  test('[row 64] the result equals a fresh engine run on the modified profile', () => {
    const modified = { ...ashaProfile(), answers: { ...ashaProfile().answers, doc_fixture_plain: { state: 'answered' as const, value: true } } };
    expect(simulate(ashaProfile(), pack, DEMO_NOW, [documentStep('doc_fixture_plain')]).evaluation).toEqual(evaluateOpportunities(modified, pack, DEMO_NOW));
  });
});

describe('[row 64] confirming', () => {
  const start = { ...createProfileState('fixture_district_one'), input: ashaProfile() };

  test('[row 64] a trial saves nothing; only confirming saves, as the same answer the checklist writes', () => {
    const step = documentStep('doc_fixture_plain');
    simulate(start.input, pack, DEMO_NOW, [step]);
    expect(documentHeld(start, 'doc_fixture_plain')).toBe(false);
    expect(documentHeld(confirmSteps(start, [step], DEMO_NOW), 'doc_fixture_plain')).toBe(true);
  });

  test('[row 64] an action step saves its flag answer, and no steps save nothing', () => {
    expect(confirmSteps(start, stepsOf('opp_fixture_c'), DEMO_NOW).input.answers.f_form).toEqual({ state: 'answered', value: true });
    expect(confirmSteps(start, [], DEMO_NOW)).toBe(start);
  });
});

describe('[row 64] months', () => {
  test('[row 64] adds calendar months at the same clock time, and moves a missing day back', () => {
    expect(addMonthsToInstant('2026-11-23T11:00:00+05:30', 7)).toBe('2027-06-23T11:00:00+05:30');
    expect(addMonthsToInstant('2026-01-31T09:30:00+05:30', 1)).toBe('2026-02-28T09:30:00+05:30');
    expect(addMonthsToInstant('2026-12-15T11:00:00+05:30', 1)).toBe('2027-01-15T11:00:00+05:30');
  });
});
