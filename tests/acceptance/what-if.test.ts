// DOCS-2 (row 64), acceptance half: the "What if" simulator never mutates the stored profile, and its results equal a fresh engine run on
// the modified profile (FEATURES_V3 DOCS-2 acceptance), for every Near opportunity of every persona of every pack. The pure module is
// app/screens/state/what-if.ts (interface in docs/reviews/v3-should-whatif.md). Expected values are of two kinds, neither taken from the
// module's output: the engine's own fresh run (the property), and a hand-worked table for the fixture's Near opportunities.
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities, type Answer, type DataPack, type ProfileInput } from '../../app/core';
import { findPersonaPacks, loadPack, type Persona } from '../data/personas/runner';
import { simulate, whatIfSteps } from '../../app/screens/state/what-if';

const ROOT = path.resolve('.');
const loaded = findPersonaPacks([path.join(ROOT, 'data/packs'), path.join(ROOT, 'tests/fixtures/packs')]).map((dir) => loadPack(dir));
const NOW = (pack: DataPack & { manifest: { demo_clock?: string } }): string => pack.manifest.demo_clock ?? '2026-11-23T11:00:00+05:30';
const profileOf = (persona: Persona): ProfileInput => ({ answers: persona.answers, interest_cards: persona.interest_cards, interest_step_done: persona.interest_step_done });

/** The statuses of the opportunities the student can see (not hidden by the relocation filter). */
const visibleStatuses = (profile: ProfileInput, pack: DataPack, now: string): Map<string, string> =>
  new Map(evaluateOpportunities(profile, pack, now).results.filter((r) => r.visible).map((r) => [r.opportunity_id, r.status]));

const withAnswers = (profile: ProfileInput, overrides: Record<string, Answer>): ProfileInput => ({ ...profile, answers: { ...profile.answers, ...overrides } });

for (const { pack, personas, dir } of loaded) {
  describe(`[row 64] ${path.basename(dir)}`, () => {
    for (const persona of personas) {
      test(`${persona.persona_id}: every Near opportunity's steps, alone and together, equal a fresh engine run, and the profile is never changed`, () => {
        const now = NOW(pack as never);
        const profile = profileOf(persona);
        const frozen = JSON.stringify(profile);
        const before = evaluateOpportunities(profile, pack, now);
        const beforeStatus = visibleStatuses(profile, pack, now);
        for (const result of before.results.filter((r) => r.status === 'near' && r.visible)) {
          const opportunity = pack.opportunities.find((o) => o.opportunity_id === result.opportunity_id)!;
          const steps = whatIfSteps(result, opportunity);
          for (const group of [...steps.map((step) => [step]), ...(steps.length > 1 ? [steps] : [])]) {
            const label = `${result.opportunity_id} ${group.map((s) => s.condition_id).join('+')}`;
            const overrides = Object.fromEntries(group.map((s) => [s.field_id, s.answer]));
            const fresh = evaluateOpportunities(withAnswers(profile, overrides), pack, now);
            const out = simulate(profile, pack, now, group);
            expect(out.evaluation, `${label}: the simulated run equals a fresh run on the modified profile`).toEqual(fresh);
            const freshStatus = visibleStatuses(withAnswers(profile, overrides), pack, now);
            const expectedChanges = [...beforeStatus].filter(([id, status]) => freshStatus.get(id) !== status).map(([id, status]) => ({ opportunity_id: id, from: status, to: freshStatus.get(id) }));
            expect(out.changes, `${label}: the changes are exactly the opportunities whose status differs`).toEqual(expectedChanges);
            expect(JSON.stringify(profile), `${label}: the stored profile is not mutated`).toBe(frozen);
          }
          // Each step, applied, makes its own condition pass: the answer it sets is the right one for that condition.
          for (const step of steps) {
            const run = evaluateOpportunities(withAnswers(profile, { [step.field_id]: step.answer }), pack, now);
            const outcome = run.results.find((r) => r.opportunity_id === result.opportunity_id)!.conditions.find((c) => c.condition_id === step.condition_id)?.outcome;
            expect(outcome, `${result.opportunity_id} ${step.condition_id}`).toBe('pass');
          }
        }
      });
    }
  });
}

describe('[row 64] hand-worked fixture cases (worked from the conditions, not from the engine)', () => {
  // Asha (Class 12, no bank account, no mark sheet, exam not passed):
  //   B near, one gap, the mark sheet (has_document): one step; with it B is Eligible, and E (bank, exam, mark sheet) goes from three gaps, Not eligible,
  //   to two gaps, Near.
  //   C near, two gaps (bank is_true action, exam is_true exam): two steps; bank alone leaves one gap, C stays Near; both together make C Eligible.
  //   O near, one gap (bank, is_true) in the alternative group: with a bank account O is Eligible.
  //   D near on age (wait): not a simple answer, so no step is required of the module.
  const asha = () => {
    const found = loaded.find((l) => path.basename(l.dir) === 'fixture_district_one-v1')!;
    const persona = found.personas.find((p) => p.persona_id === 'per_fixture_asha')!;
    return { found, profile: profileOf(persona), now: NOW(found.pack as never) };
  };
  const stepsOf = (id: string) => {
    const { found, profile, now } = asha();
    const result = evaluateOpportunities(profile, found.pack, now).results.find((r) => r.opportunity_id === id)!;
    return whatIfSteps(result, found.pack.opportunities.find((o) => o.opportunity_id === id)!);
  };

  test('B has one step, the mark sheet: B becomes Eligible and E becomes Near', () => {
    const { found, profile, now } = asha();
    const steps = stepsOf('opp_fixture_b');
    expect(steps.map((s) => [s.condition_id, s.field_id, s.answer])).toEqual([['cond_fixture_b_doc', 'doc_fixture_marksheet', { state: 'answered', value: true }]]);
    expect(simulate(profile, found.pack, now, steps).changes).toEqual([
      { opportunity_id: 'opp_fixture_b', from: 'near', to: 'eligible' },
      { opportunity_id: 'opp_fixture_e', from: 'not_eligible', to: 'near' },
    ]);
  });

  test('C has a bank step and an exam step: the bank alone changes nothing visible, both together make C Eligible', () => {
    const { found, profile, now } = asha();
    const steps = stepsOf('opp_fixture_c');
    expect(steps.map((s) => s.field_id).sort()).toEqual(['f_fixture_exam_passed', 'f_fixture_has_bank']);
    const bank = steps.find((s) => s.field_id === 'f_fixture_has_bank')!;
    const bankChanges = simulate(profile, found.pack, now, [bank]).changes;
    expect(bankChanges.find((c) => c.opportunity_id === 'opp_fixture_c'), 'C still has the exam gap').toBeUndefined();
    expect(bankChanges.find((c) => c.opportunity_id === 'opp_fixture_o'), 'O needs only a bank account').toEqual({ opportunity_id: 'opp_fixture_o', from: 'near', to: 'eligible' });
    expect(simulate(profile, found.pack, now, steps).changes.find((c) => c.opportunity_id === 'opp_fixture_c')).toEqual({ opportunity_id: 'opp_fixture_c', from: 'near', to: 'eligible' });
  });

  test('with no step nothing changes and the evaluation equals the real one', () => {
    const { found, profile, now } = asha();
    const out = simulate(profile, found.pack, now, []);
    expect(out.changes).toEqual([]);
    expect(out.evaluation).toEqual(evaluateOpportunities(profile, found.pack, now));
  });
});
