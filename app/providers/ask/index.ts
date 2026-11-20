// Ask (AI-2, CONTRACTS §6.8). The question goes to the server with nothing else: no profile, no language,
// no identifier, no cookies. The server holds the LLM key; the phone never does.
import type { AskResponse } from '../../core';

export const ASK_WAIT_MS = 4000;
export const ASK_STATUS_WAIT_MS = 2000;

export interface AskRequest {
  question: string;
  /** At most one opportunity the question is about. */
  opportunity_id?: string;
}

/** The server is off, unreachable or answered in error: show the saved answer. */
export class AskUnavailable extends Error {}

export interface AskTransport {
  /** Resolves with `timeout` after 4 s. Rejects with AskUnavailable on 503, a network error or a bad reply. */
  ask(request: AskRequest): Promise<AskResponse>;
  /** Whether the server says Ask is on (GET /v1/ask/status). Never throws: any failure is `false`. */
  status(): Promise<boolean>;
}
