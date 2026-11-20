import type { AskResponse } from '../../../core';
import { ASK_STATUS_WAIT_MS, ASK_WAIT_MS, AskUnavailable, type AskRequest, type AskTransport } from '../index';

export function createHttpAsk(baseUrl: string, fetcher: typeof fetch = (input, init) => window.fetch(input, init), waitMs = ASK_WAIT_MS): AskTransport {
  return {
    async status(): Promise<boolean> {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ASK_STATUS_WAIT_MS);
      try {
        // Anonymous like Ask itself: no body, no identifying headers, no cookies.
        const response = await fetcher(`${baseUrl}/v1/ask/status`, { method: 'GET', credentials: 'omit', signal: controller.signal });
        if (!response.ok) return false;
        const body = (await response.json()) as { enabled?: unknown };
        return body.enabled === true;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    },
    async ask(request: AskRequest): Promise<AskResponse> {
      // Only these two fields ever leave the phone (AI-2).
      const body: AskRequest = request.opportunity_id ? { question: request.question, opportunity_id: request.opportunity_id } : { question: request.question };
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), waitMs);
      try {
        const response = await fetcher(`${baseUrl}/v1/ask`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'omit',
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!response.ok) throw new AskUnavailable(String(response.status));
        return (await response.json()) as AskResponse;
      } catch (error) {
        if (error instanceof AskUnavailable) throw error;
        if (controller.signal.aborted) return { outcome: 'timeout' };
        throw new AskUnavailable('network');
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
