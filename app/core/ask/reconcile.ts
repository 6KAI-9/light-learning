// "The engine wins" (CONTRACTS §6.8, §8.1 item 2, AI-2). Ask is anonymous, so the server cannot
// know the student's result. This check runs on the phone, against the local evaluation.
import type { EvaluationResult, OpportunityResult, Status, TimingState } from '../types';

export interface AskCitation {
  opportunity_id: string;
  eligibility_claim: 'says_can_apply' | 'says_cannot_apply' | 'no_claim';
  timing_claim: 'says_open' | 'says_closed' | 'no_claim';
}
export interface AskResponse {
  outcome: 'answered' | 'no_grounded_answer' | 'timeout';
  language?: string;
  answer_text?: string;
  citations?: AskCitation[];
}
export interface AskContradiction {
  opportunity_id: string;
  status: Status;
  timing_state: TimingState;
}
export type AskDisplay =
  | { show: 'answer'; language: string | undefined; answer_text: string; citations: AskCitation[] }
  | { show: 'engine_result'; sentence_key: 'ask.engine_wins'; contradictions: AskContradiction[] }
  | { show: 'saved_answer'; sentence_key: 'ask.saved_answer' };

const SAVED: AskDisplay = { show: 'saved_answer', sentence_key: 'ask.saved_answer' };
const OPEN_STATES: TimingState[] = ['open_now', 'closing_soon', 'rolling'];

function contradicts(citation: AskCitation, result: OpportunityResult): boolean {
  const { status, timing } = result;
  const eligibility =
    (status === 'eligible' && citation.eligibility_claim === 'says_cannot_apply') ||
    ((status === 'near' || status === 'not_eligible') && citation.eligibility_claim === 'says_can_apply');
  const contradictingTiming = OPEN_STATES.includes(timing.state) ? 'says_closed' : 'says_open';
  return eligibility || citation.timing_claim === contradictingTiming;
}

export function reconcileAskAnswer(response: AskResponse, evaluation: EvaluationResult): AskDisplay {
  if (response.outcome !== 'answered' || !response.answer_text) return SAVED;
  const byId = new Map(evaluation.results.map((result) => [result.opportunity_id, result]));
  const citations = (response.citations ?? []).filter((citation) => byId.has(citation.opportunity_id));
  if (citations.length === 0) return SAVED;

  const contradictions = citations.flatMap((citation): AskContradiction[] => {
    const result = byId.get(citation.opportunity_id) as OpportunityResult;
    if (!contradicts(citation, result)) return [];
    return [{ opportunity_id: result.opportunity_id, status: result.status, timing_state: result.timing.state }];
  });
  if (contradictions.length > 0) {
    return { show: 'engine_result', sentence_key: 'ask.engine_wins', contradictions };
  }
  return { show: 'answer', language: response.language, answer_text: response.answer_text, citations };
}
