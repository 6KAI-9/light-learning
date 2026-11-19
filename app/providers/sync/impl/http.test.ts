import { describe, expect, test } from 'vitest';
import type { SyncEvent } from '../../../core';
import { SyncError } from '../index';
import { createHttpSync } from './http';

const event = { event_id: 'e', profile_id: 'p', type: 'progress_snapshot', seq: 1, occurred_at: 't', schema_version: 1, payload: {} } as SyncEvent;

describe('sync transport (SYN-1)', () => {
  test('[row 14] posts the profile and its events and returns one result per event', async () => {
    let seen: { url: string; body: string } | null = null;
    const api = createHttpSync('https://api.test', (async (url: string, init: RequestInit) => {
      seen = { url, body: String(init.body) };
      return new Response(JSON.stringify({ results: [{ event_id: 'e', result: 'accepted' }] }), { status: 200 });
    }) as unknown as typeof fetch);
    expect(await api.send('p', [event])).toEqual([{ event_id: 'e', result: 'accepted' }]);
    expect(seen).toEqual({ url: 'https://api.test/v1/sync', body: JSON.stringify({ profile_id: 'p', events: [event] }) });
  });
  test('[row 14] a network error is offline and a server error is failed', async () => {
    const down = createHttpSync('', (async () => {
      throw new TypeError('x');
    }) as unknown as typeof fetch);
    await expect(down.send('p', [event])).rejects.toMatchObject({ kind: 'offline' });
    const broken = createHttpSync('', (async () => new Response('', { status: 500 })) as unknown as typeof fetch);
    await expect(broken.send('p', [event])).rejects.toBeInstanceOf(SyncError);
  });
});
