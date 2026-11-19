// ADR-0031 item 5, INT-4, ADR-0003: a goal card tagged with an opportunity `type` lifts matching
// opportunities within the same status and timing, and never changes a status or hides anything.
// Expected values come from the fixture pack's own `type` column, not from engine output.
import { describe, expect, test } from 'vitest';
import { evaluateOpportunities } from '../../app/core/index';
import type { DataPack } from '../../app/core/index';
import { NOW, ONE, loadPack, persona, profileOf } from './support/packs';

const CARD = 'opt_fixture_goal_exam';

function packWithGoalCard(): DataPack {
  const pack = loadPack(ONE);
  const goal = {
    question_id: 'q_fixture_goal',
    field_id: 'f_fixture_goal',
    value_type: 'multi_enum' as const,
    tier: 2 as const,
    sensitive_class: 'none',
    priority: 1,
    options: [{ option_id: CARD, value: 'exam', interest_tags: ['entrance_exam'] }],
  };
  return { ...pack, questions: [...pack.questions, goal as DataPack['questions'][number]] };
}

describe('[row 31] a goal card tagged with a type (ADR-0031)', () => {
  const pack = packWithGoalCard();
  const answers = persona(ONE, 'asha').answers;
  const without = evaluateOpportunities(profileOf(answers), pack, NOW);
  const withCard = evaluateOpportunities(profileOf(answers, [CARD]), pack, NOW);
  const typeOf = (id: string) => pack.opportunities.find((o) => o.opportunity_id === id)?.type;

  test('fit is 1 exactly for the opportunities of that type, from the sheet data', () => {
    for (const item of withCard.results) {
      expect(item.interest_fit, item.opportunity_id).toBe(typeOf(item.opportunity_id) === 'entrance_exam' ? 1 : 0);
    }
    expect(withCard.results.some((item) => item.interest_fit === 1)).toBe(true);
  });

  test('no status, timing state, gap or visibility changes, and nothing is hidden', () => {
    const strip = (r: typeof withCard) =>
      r.results.map((item) => ({ ...item, interest_fit: 0 }));
    expect(strip(withCard)).toEqual(strip(without));
    expect([...withCard.shown].sort()).toEqual([...without.shown].sort());
    expect([...withCard.see_all].sort()).toEqual([...without.see_all].sort());
    expect(withCard.counts).toEqual(without.counts);
  });

  test('within one status and timing state a matching type is never listed after a non-matching one', () => {
    const info = new Map(withCard.results.map((r) => [r.opportunity_id, r]));
    const order = withCard.shown.map((id) => info.get(id)!);
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const [a, b] = [order[i]!, order[j]!];
        if (a.status === b.status && a.timing.state === b.timing.state) {
          expect(a.interest_fit, `${a.opportunity_id} before ${b.opportunity_id}`).toBeGreaterThanOrEqual(b.interest_fit);
        }
      }
    }
  });
});
