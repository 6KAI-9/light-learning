// The family summary (FAM-1): about a minute, whole sentences only (VOI-3). It opens with the student's
// name, then the top matches, the next step, and when the first one is due. Each sentence is one language
// item, spoken as its own utterance. Nothing is invented: a sentence with no data behind it is left out.
import type { EvaluationResult, OpportunityResult } from '../../core';
import type { SlotValues } from '../../providers/language';

export interface SummarySentence {
  key: string;
  values?: SlotValues;
}

const MAX_MATCHES = 3;

export interface SummaryInput {
  firstName: string;
  evaluation: EvaluationResult;
  /** Name of an opportunity, in the family's language. */
  opportunityName(opportunityId: string): string;
  /** A calendar date written for the family's language. */
  formatDate(date: string): string;
}

export function buildFamilySummary(input: SummaryInput): SummarySentence[] {
  const { evaluation } = input;
  const top = evaluation.shown
    .map((id) => evaluation.results.find((result) => result.opportunity_id === id))
    .filter((result): result is OpportunityResult => result !== undefined && (result.status === 'eligible' || result.status === 'near'))
    .slice(0, MAX_MATCHES);

  const sentences: SummarySentence[] = [{ key: 'summary.opening', values: { name: input.firstName } }];
  for (const result of top) {
    sentences.push({ key: 'summary.top_match', values: { opportunity: input.opportunityName(result.opportunity_id) } });
  }
  if (top.length > 0) sentences.push({ key: 'summary.next_step' });
  const due = top.find((result) => result.timing.state === 'closing_soon' && result.timing.closes_on);
  if (due?.timing.closes_on) sentences.push({ key: 'summary.due', values: { date: input.formatDate(due.timing.closes_on) } });
  sentences.push({ key: 'summary.closing', values: { name: input.firstName } });
  return sentences;
}
