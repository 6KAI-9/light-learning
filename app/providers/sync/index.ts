// Sending one profile's waiting events to the server (SYN-1, CONTRACTS §6.4). The server only syncs;
// nothing a student does needs it.
import type { SyncEvent } from '../../core';

export interface SyncResult {
  event_id: string;
  result: 'accepted' | 'duplicate' | 'rejected';
  code?: string;
  retryable?: boolean;
}

export type SyncFailure = 'offline' | 'failed';

export class SyncError extends Error {
  constructor(readonly kind: SyncFailure) {
    super(kind);
  }
}

export interface SyncTransport {
  /** One profile, at most 100 events, in `seq` order. Rejects with SyncError. */
  send(profileId: string, events: SyncEvent[]): Promise<SyncResult[]>;
}

/** The most events one request may carry (CONTRACTS §6.4). */
export const MAX_EVENTS_PER_REQUEST = 100;
