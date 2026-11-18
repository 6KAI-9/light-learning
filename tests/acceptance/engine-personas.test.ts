// ENG-1, ENG-3, ENG-4, DAT-5, TIM-1, TIM-3, INT-4, ENG-6, FAM-2. Every expected value is hand-worked
// in tests/fixtures/src (CONTRACTS §7.2, §7.3) or written here from the contract.
import { describe, expect, test } from 'vitest';
import { consentGrantor, evaluateOpportunities } from '../../app/core/index';
import type { EvaluationResult, OpportunityResult, PrepareItem, StatusCounts } from '../../app/core/index';
import { NOW, ONE, TWO, loadCases, loadPack, loadPersonas, persona, profileOf, singleConditionPack } from './support/packs';

const main = loadPack(ONE);
const result = (evaluation: EvaluationResult, letter: string): OpportunityResult => {
  const found = evaluation.results.find((item) => item.opportunity_id === `opp_fixture_${letter}`);
  if (!found) throw new Error(`no result for ${letter}`);
  return found;
};
const evaluatePersona = (id: string) => evaluateOpportunities(profileOf(persona(ONE, id).answers), main, NOW);

describe.each([ONE, TWO])('hand-worked personas in %s', (packId) => {
  const pack = loadPack(packId);
  const cases = loadPersonas(packId).flatMap((item) => item.expected.map((row) => ({ item, row })));

  test.each(cases.map(({ item, row }) => [item.persona_id, row.opportunity_id, item, row] as const))(
    '[row 4] %s gets the hand-worked status and gaps for %s',
    (_id, opportunityId, item, row) => {
      const evaluation = evaluateOpportunities(profileOf(item.answers), pack, NOW);
      const got = evaluation.results.find((entry) => entry.opportunity_id === opportunityId);
      expect(got?.status).toBe(row.expected_status);
      expect(got?.gaps.map((gap) => gap.condition_id).sort()).toEqual(row.expected_gap_condition_ids);
    },
  );

  test.each(cases.map(({ item, row }) => [item.persona_id, row.opportunity_id, item, row] as const))(
    '[row 9] %s sees the hand-worked timing state for %s',
    (_id, opportunityId, item, row) => {
      const evaluation = evaluateOpportunities(profileOf(item.answers), pack, NOW);
      expect(evaluation.results.find((entry) => entry.opportunity_id === opportunityId)?.timing.state).toBe(row.expected_timing_state);
    },
  );
});

describe('gaps name their fix (ENG-3)', () => {
  test('[row 4] each fix type gives its gap, with a step key and no sentence', () => {
    const asha = evaluatePersona('asha');
    expect(result(asha, 'b').gaps[0]).toMatchObject({
      fix_type: 'document',
      document_id: 'doc_fixture_marksheet',
      step_key: 'cond.cond_fixture_b_doc.step',
    });
    const byCondition = new Map(result(asha, 'c').gaps.map((gap) => [gap.condition_id, gap.fix_type]));
    expect(byCondition.get('cond_fixture_c_bank')).toBe('action');
    expect(byCondition.get('cond_fixture_c_exam')).toBe('exam');
    expect(result(asha, 'd').gaps[0]).toMatchObject({
      fix_type: 'wait',
      step_key: 'cond.cond_fixture_d_age.step',
      params: [{ name: 'months', kind: 'months', value: 4 }],
    });
  });

  interface WaitCase {
    operator: 'age_gte' | 'age_gt' | 'age_between';
    value: number;
    value_2: number | null;
    birth_month: string;
    months: number;
    note: string;
  }
  test.each(loadCases<{ cases: WaitCase[] }>('wait-months').cases)(
    '[row 4] $operator $value, born $birth_month, waits $months months ($note)',
    ({ operator, value, value_2, birth_month, months }) => {
      const pack = singleConditionPack(main, {
        field_id: 'f_birth_month',
        condition_type: 'age',
        operator,
        value,
        value_2,
        fix_type: 'wait',
      });
      const evaluation = evaluateOpportunities(profileOf({ f_birth_month: { state: 'answered', value: birth_month } }), pack, NOW);
      expect(evaluation.results[0]?.status).toBe('near');
      expect(evaluation.results[0]?.gaps[0]?.params).toEqual([{ name: 'months', kind: 'months', value: months }]);
    },
  );
});

describe('deterministic and fast (ENG-4)', () => {
  test('[row 4] the same input gives an identical result and leaves the input unchanged', () => {
    for (const item of loadPersonas(ONE)) {
      const profile = profileOf(item.answers);
      const before = JSON.stringify([profile, main]);
      const first = JSON.stringify(evaluateOpportunities(profile, main, NOW));
      expect(JSON.stringify(evaluateOpportunities(profile, main, NOW))).toBe(first);
      expect(JSON.stringify([profile, main])).toBe(before);
    }
  });

  test('[row 4] every persona is evaluated across all opportunities in under 100 ms', () => {
    for (const item of loadPersonas(ONE)) {
      const started = performance.now();
      evaluateOpportunities(profileOf(item.answers), main, NOW);
      expect(performance.now() - started, item.persona_id).toBeLessThan(100);
    }
  });
});

interface RankingCase {
  name: string;
  persona_id: string;
  interest_cards: string[];
  shown: string[];
  see_all: string[];
  hidden: string[];
  counts: StatusCounts;
}

describe('ranking and filtering (§1.7)', () => {
  const cases = loadCases<{ cases: RankingCase[] }>('ranking').cases;
  const evaluateCase = (item: RankingCase) => {
    const answers = persona(ONE, item.persona_id.replace('per_fixture_', '')).answers;
    return evaluateOpportunities(profileOf(answers, item.interest_cards), main, NOW);
  };

  test.each(cases)('[row 4] $name: order, See all, hidden and counts', (item) => {
    const evaluation = evaluateCase(item);
    expect(evaluation.shown).toEqual(item.shown);
    expect(evaluation.see_all).toEqual(item.see_all);
    expect(evaluation.hidden).toEqual(item.hidden);
    expect(evaluation.counts).toEqual(item.counts);
  });

  test('[row 31] an interest card reorders matches and changes no status', () => {
    const [plain, withCard] = cases;
    if (!plain || !withCard) throw new Error('ranking cases are missing');
    const statuses = (evaluation: EvaluationResult) => evaluation.results.map((item) => [item.opportunity_id, item.status]);
    expect(evaluateCase(withCard).shown).not.toEqual(evaluateCase(plain).shown);
    expect(statuses(evaluateCase(withCard))).toEqual(statuses(evaluateCase(plain)));
  });

  test('[row 37] a student who cannot move never sees an opportunity that needs moving', () => {
    const chitra = evaluatePersona('chitra');
    const hidden = main.opportunities.filter((item) => item.needs_relocation).map((item) => item.opportunity_id);
    expect(hidden).toEqual(['opp_fixture_m']);
    expect(chitra.shown).not.toContain('opp_fixture_m');
    expect(chitra.see_all).not.toContain('opp_fixture_m');
    expect(result(chitra, 'm').visible).toBe(false);
  });
});

// Not tagged for rows 10 and 13: those rows need their end-to-end proof, and a tag here would
// let the unit test turn them green alone.
describe('Prepare now items (TIM-3, §1.6.2)', () => {
  const ids = (items: PrepareItem[], kind: PrepareItem['kind']) =>
    items.flatMap((item) => {
      if (item.kind !== kind) return [];
      return [item.kind === 'gap' ? item.condition_id : item.kind === 'document' ? item.document_id : item.step_id];
    });

  test('an eligible opportunity that is closed lists its documents and prepare steps', () => {
    const prepare = result(evaluatePersona('asha'), 'i').prepare_now;
    expect(prepare.shown).toBe(true);
    expect(ids(prepare.items, 'gap')).toEqual([]);
    expect(ids(prepare.items, 'document')).toEqual(['doc_fixture_id']);
    expect(ids(prepare.items, 'step')).toEqual(['step_fixture_i_prepare']);
  });

  test('gaps come first, and a document already listed as a gap is not repeated', () => {
    const prepare = result(evaluatePersona('chitra'), 'e').prepare_now;
    expect(prepare.shown).toBe(true);
    expect(prepare.items.slice(0, 2).every((item) => item.kind === 'gap')).toBe(true);
    expect(ids(prepare.items, 'gap').sort()).toEqual(['cond_fixture_e_doc', 'cond_fixture_e_exam']);
    expect(ids(prepare.items, 'document')).toEqual(['doc_fixture_id']);
    expect(ids(prepare.items, 'step')).toEqual(['step_fixture_e_prepare']);
  });

  test('it is not shown for an open opportunity or for Need info', () => {
    const asha = evaluatePersona('asha');
    expect(result(asha, 'a').prepare_now.shown).toBe(false);
    expect(result(asha, 'h').prepare_now.shown).toBe(false);
  });
});

describe('who may grant consent (FAM-2, §5.5)', () => {
  test.each([
    ['asha', 'parent_guardian', 'aged 17'],
    ['bharat', 'self', 'aged 21'],
    ['chitra', 'parent_guardian', 'her birthday month leaves her age unsettled'],
    ['dev', 'parent_guardian', 'age unknown'],
    ['blank', 'parent_guardian', 'nothing answered'],
  ])('%s: %s, %s', (id, grantor) => {
    expect(consentGrantor(profileOf(persona(ONE, id).answers), NOW)).toBe(grantor);
  });
});
