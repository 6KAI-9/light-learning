// The outbox inside the encrypted profile state (CONTRACTS §5.4, §5.7). Every event is checked by
// core's sync-payload rule when it is made, and again just before it is sent (§5.5).
import { eventAllowedForSync, type ConsentLevel, type DataPack, type Instant, type SyncEvent } from '../../core';
import type { ProfileState } from './profile-state';

export type QueueResult = { ok: true; state: ProfileState; event: SyncEvent } | { ok: false; reason: string };

export function queueEvent(
  state: ProfileState,
  who: { profile_id: string },
  type: string,
  payload: Record<string, unknown>,
  level: ConsentLevel,
  pack: DataPack,
  now: Instant,
  newId: () => string,
): QueueResult {
  const seq = (state.last_seq ?? 0) + 1;
  const event: SyncEvent = {
    event_id: newId(),
    profile_id: who.profile_id,
    type,
    seq,
    occurred_at: now,
    schema_version: 1,
    payload,
  };
  const verdict = eventAllowedForSync(event, level, pack);
  if (!verdict.allowed) return { ok: false, reason: verdict.reason };
  return { ok: true, event, state: { ...state, outbox: [...(state.outbox ?? []), event], last_seq: seq } };
}

/** What may be sent now: each waiting event is checked again against the current consent level. */
export function eventsToSend(state: ProfileState, level: ConsentLevel, pack: DataPack): SyncEvent[] {
  return (state.outbox ?? []).filter((event) => eventAllowedForSync(event, level, pack).allowed);
}
