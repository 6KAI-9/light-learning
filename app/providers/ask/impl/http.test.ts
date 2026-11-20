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

  describe('status', () => {
    const answer = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;
    test('[row 23] enabled true means Ask is on', async () => {
      expect(await createHttpAsk('', answer('{"enabled":true}')).status()).toBe(true);
    });
    test.each([
      ['503', answer('{}', 503)],
      ['enabled false', answer('{"enabled":false}')],
      ['bad JSON', answer('nope')],
      ['network error', (async () => { throw new TypeError('x'); }) as unknown as typeof fetch],
    ])('[row 23] %s means Ask is off, never a throw', async (_name, fetcher) => {
      expect(await createHttpAsk('', fetcher).status()).toBe(false);
    });
    test('[row 22] the request carries no credentials, body or identifying headers', async () => {
      let url = '';
      let seen: RequestInit | null = null;
      const fetcher = (async (u: string, init: RequestInit) => {
        url = u;
        seen = init;
        return new Response('{"enabled":true}', { status: 200 });
      }) as unknown as typeof fetch;
      await createHttpAsk('https://api.test', fetcher).status();
      expect(url).toBe('https://api.test/v1/ask/status');
      expect(seen!.credentials).toBe('omit');
      expect(seen!.body).toBeUndefined();
      expect(seen!.headers).toBeUndefined();
    });
  });
});
