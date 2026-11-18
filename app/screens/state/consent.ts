// Consent for sharing with the teacher (FAM-2, FAM-3, CONTRACTS §5.5). Who may grant it is decided
// by core's consentGrantor: 18 or over is the student, under 18 or age unknown is a parent or guardian.
// `granted_by` stays in the encrypted state and never enters an event.
import { consentGrantor, type ConsentGrantor, type ConsentLevel, type DataPack, type Instant } from '../../core';
import { queueEvent } from './outbox';
import type { ProfileState } from './profile-state';

export interface ConsentRecord {
  level: ConsentLevel;
  granted_by: ConsentGrantor;
  at: Instant;
  notice_key: string;
}

export const consentLevel = (state: ProfileState): ConsentLevel => state.consent?.level ?? 'none';

export const whoMayConsent = (state: ProfileState, now: Instant): ConsentGrantor => consentGrantor(state.input, now);

const RANK: Record<ConsentLevel, number> = { none: 0, basic: 1, full: 2 };

export type ConsentResult = { ok: true; state: ProfileState } | { ok: false; reason: 'parent_required' | 'not_allowed' };

/**
 * Records the choice and queues one consent_recorded event. A parent or guardian must confirm when the
 * student is under 18 or the age is unknown. A lower level removes unsent events above it.
 */
export function recordConsent(
  state: ProfileState,
  who: { profile_id: string },
  level: ConsentLevel,
  parentConfirmed: boolean,
  pack: DataPack,
  now: Instant,
  newId: () => string,
): ConsentResult {
  const grantor = whoMayConsent(state, now);
  if (grantor === 'parent_guardian' && !parentConfirmed) return { ok: false, reason: 'parent_required' };
  const notice_key = `consent.${level}.notice`;
  const queued = queueEvent(state, who, 'consent_recorded', { level, notice_key }, 'none', pack, now, newId);
  if (!queued.ok) return { ok: false, reason: 'not_allowed' };
  const keep = (queued.state.outbox ?? []).filter((event) => {
    const opportunity = pack.opportunities.find((o) => o.opportunity_id === event.payload.opportunity_id);
    if (!opportunity) return true;
    return RANK[level] >= (opportunity.sensitive ? 2 : 1);
  });
  const record: ConsentRecord = { level, granted_by: grantor, at: now, notice_key };
  return { ok: true, state: { ...queued.state, outbox: keep, consent: record } };
}
