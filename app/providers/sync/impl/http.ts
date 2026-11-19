import type { SyncEvent } from '../../../core';
import { SyncError, type SyncResult, type SyncTransport } from '../index';

export function createHttpSync(baseUrl: string, fetcher: typeof fetch = (input, init) => window.fetch(input, init)): SyncTransport {
  return {
    async send(profileId: string, events: SyncEvent[]): Promise<SyncResult[]> {
      let response: Response;
      try {
        response = await fetcher(`${baseUrl}/v1/sync`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ profile_id: profileId, events }),
        });
      } catch {
        throw new SyncError('offline');
      }
      if (!response.ok) throw new SyncError('failed');
      return ((await response.json()) as { results: SyncResult[] }).results;
    },
  };
}
