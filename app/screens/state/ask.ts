// One Ask round trip (AI-2): the question out, the answer checked against the engine on the phone.
// The server is anonymous and cannot know the student's result, so the engine wins here (CONTRACTS §6.8).
import { reconcileAskAnswer, type AskDisplay, type EvaluationResult } from '../../core';
import type { AskTransport } from '../../providers/ask';

export const QUESTION_MAX = 500;
const SAVED: AskDisplay = { show: 'saved_answer', sentence_key: 'ask.saved_answer' };

export const cleanQuestion = (text: string): string => text.trim().replace(/\s+/g, ' ').slice(0, QUESTION_MAX);

/** Never throws: any failure, a 503 or a timeout becomes the saved answer. */
export async function runAsk(
  transport: AskTransport,
  text: string,
  opportunityId: string | null,
  evaluation: EvaluationResult | null,
): Promise<AskDisplay | null> {
  const question = cleanQuestion(text);
  if (!question || !evaluation) return null;
  try {
    const response = await transport.ask(opportunityId ? { question, opportunity_id: opportunityId } : { question });
    return reconcileAskAnswer(response, evaluation);
  } catch {
    return SAVED;
  }
}

/**
 * The microphone shows only when the phone is online and can listen, and never for a question about a
 * sensitive-flagged opportunity, which is tap-only (VIN-1).
 */
export const micVisible = (online: boolean, supported: boolean, contextIsSensitive: boolean): boolean =>
  online && supported && !contextIsSensitive;
