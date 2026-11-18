import { describe, expect, test } from 'vitest';
import type { EvaluationResult, OpportunityResult } from '../../core';
import { buildFamilySummary } from './family-summary';

const result = (id: string, status: string, state: string, closes: string | null = null) =>
  ({ opportunity_id: id, status, timing: { state, closes_on: closes } }) as unknown as OpportunityResult;

const evaluation = (results: OpportunityResult[]) =>
  ({ results, shown: results.map((r) => r.opportunity_id) }) as unknown as EvaluationResult;

const base = { firstName: 'Lakshmi', opportunityName: (id: string) => `Name of ${id}`, formatDate: (d: string) => `on ${d}` };

describe('buildFamilySummary (FAM-1)', () => {
  test('[row 12] opens with the student name, then matches, next step, due date and a closing sentence', () => {
    const sentences = buildFamilySummary({
      ...base,
      evaluation: evaluation([result('opp_a', 'eligible', 'closing_soon', '2026-12-01'), result('opp_b', 'near', 'rolling')]),
    });
    expect(sentences).toEqual([
      { key: 'summary.opening', values: { name: 'Lakshmi' } },
      { key: 'summary.top_match', values: { opportunity: 'Name of opp_a' } },
      { key: 'summary.top_match', values: { opportunity: 'Name of opp_b' } },
      { key: 'summary.next_step' },
      { key: 'summary.due', values: { date: 'on 2026-12-01' } },
      { key: 'summary.closing', values: { name: 'Lakshmi' } },
    ]);
  });

  test('[row 12] leaves out the due sentence when no top match has a closing date, and never invents one', () => {
    const sentences = buildFamilySummary({ ...base, evaluation: evaluation([result('opp_a', 'eligible', 'rolling')]) });
    expect(sentences.map((s) => s.key)).not.toContain('summary.due');
  });

  test('[row 12] skips need-info matches, keeps at most three, and still opens with the name when nothing matches', () => {
    const many = ['a', 'b', 'c', 'd'].map((id) => result(`opp_${id}`, 'eligible', 'rolling'));
    const top = buildFamilySummary({ ...base, evaluation: evaluation([result('opp_x', 'need_info', 'rolling'), ...many]) });
    expect(top.filter((s) => s.key === 'summary.top_match')).toHaveLength(3);
    const none = buildFamilySummary({ ...base, evaluation: evaluation([result('opp_x', 'need_info', 'rolling')]) });
    expect(none.map((s) => s.key)).toEqual(['summary.opening', 'summary.closing']);
  });
});
