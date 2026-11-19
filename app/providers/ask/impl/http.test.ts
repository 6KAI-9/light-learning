import { describe, expect, test } from 'vitest';
import { AskUnavailable } from '../index';
import { createHttpAsk } from './http';

describe('Ask transport (AI-2)', () => {
  test('[row 22] sends only the question, with credentials omitted and no Authorization header', async () => {
    let seen: RequestInit | null = null;
    const ask = createHttpAsk('https://api.test', (async (_url: string, init: RequestInit) => {
      seen = init;
      return new Response(JSON.stringify({ outcome: 'no_grounded_answer' }), { status: 200 });
    }) as unknown as typeof fetch);
    await ask.ask({ question: 'Can I apply?' });
    expect(JSON.parse(String(seen!.body))).toEqual({ question: 'Can I apply?' });
    expect(seen!.credentials).toBe('omit');
    expect(new Headers(seen!.headers).get('Authorization')).toBeNull();
  });
  test('[row 22] carries at most one opportunity ID and nothing else, even if given more', async () => {
    let body = '';
    const ask = createHttpAsk('', (async (_u: string, init: RequestInit) => {
      body = String(init.body);
      return new Response(JSON.stringify({ outcome: 'timeout' }), { status: 200 });
    }) as unknown as typeof fetch);
    await ask.ask({ question: 'q', opportunity_id: 'opp_a', profile: 'secret', language: 'hi' } as never);
    expect(JSON.parse(body)).toEqual({ question: 'q', opportunity_id: 'opp_a' });
  });
  test('[row 23] 503 and network errors are unavailable, so the saved answer shows', async () => {
    const off = createHttpAsk('', (async () => new Response('{}', { status: 503 })) as unknown as typeof fetch);
    await expect(off.ask({ question: 'q' })).rejects.toBeInstanceOf(AskUnavailable);
    const down = createHttpAsk('', (async () => {
      throw new TypeError('x');
    }) as unknown as typeof fetch);
    await expect(down.ask({ question: 'q' })).rejects.toBeInstanceOf(AskUnavailable);
  });
  test('[row 23] stops waiting at the limit and answers timeout', async () => {
    const slow = createHttpAsk('', ((_u: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('a', 'AbortError'))))) as unknown as typeof fetch, 20);
    expect(await slow.ask({ question: 'q' })).toEqual({ outcome: 'timeout' });
  });
});
