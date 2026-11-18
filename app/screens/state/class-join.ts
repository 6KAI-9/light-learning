// Joining a teacher's class (TCH-0): the code is kept on the phone and one class_joined event waits in
// the outbox until the next sync. The event is checked by core's sync-payload rule when it is made (§5.5);
// it carries only the class code and the first name, never anything sensitive.
import { eventAllowedForSync, type DataPack, type Instant, type SyncEvent } from '../../core';
import type { ProfileState } from './profile-state';

export type JoinResult = { ok: true; state: ProfileState } | { ok: false; reason: 'invalid_code' | 'not_allowed' };

const CLASS_CODE = /^\d{6}$/;

export const isValidClassCode = (code: string): boolean => CLASS_CODE.test(code);

/** The newest class code this student has entered, or null. */
export function pendingClassCode(state: ProfileState): string | null {
  const joined = (state.outbox ?? []).filter((event) => event.type === 'class_joined');
  const last = joined[joined.length - 1];
  return last ? String(last.payload.class_code) : null;
}

export function joinClass(
  state: ProfileState,
  who: { profile_id: string; first_name: string },
  classCode: string,
  pack: DataPack,
  now: Instant,
  newId: () => string,
): JoinResult {
  if (!isValidClassCode(classCode)) return { ok: false, reason: 'invalid_code' };
  const outbox = state.outbox ?? [];
  if (pendingClassCode(state) === classCode) return { ok: true, state };
  const seq = (state.last_seq ?? 0) + 1;
  const event: SyncEvent = {
    event_id: newId(),
    profile_id: who.profile_id,
    type: 'class_joined',
    seq,
    occurred_at: now,
    schema_version: 1,
    payload: { class_code: classCode, first_name: who.first_name },
  };
  if (!eventAllowedForSync(event, 'none', pack).allowed) return { ok: false, reason: 'not_allowed' };
  return { ok: true, state: { ...state, outbox: [...outbox, event], last_seq: seq } };
}
