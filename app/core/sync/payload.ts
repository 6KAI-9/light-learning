// The sync-payload rule: the phone's privacy boundary (CONTRACTS §5.1, §5.2, §5.4, §5.5, SYN-2).
// It is an allow-list. An event passes only if every key and value is one the contract permits.
import { instantMs } from '../clock';
import type { DataPack, PackOpportunity } from '../types';

export type ConsentLevel = 'none' | 'basic' | 'full';
export type SyncRefusal = 'invalid_event' | 'consent_required' | 'full_consent_required' | 'unknown_opportunity';
export type SyncVerdict = { allowed: true } | { allowed: false; reason: SyncRefusal };

export interface SyncEvent {
  event_id: string;
  profile_id: string;
  type: string;
  seq: number;
  occurred_at: string;
  schema_version: number;
  payload: Record<string, unknown>;
}

type Fields = Record<string, unknown>;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const CLASS_CODE = /^\d{6}$/;
const LOOKS_LIKE_ID = /(^|[^a-z0-9])(opp|cond|doc)_/i;
const MAX_NAME_LENGTH = 60;
const ENVELOPE_KEYS = ['event_id', 'profile_id', 'type', 'seq', 'occurred_at', 'schema_version', 'payload'];
const SNAPSHOT_KEYS = ['journey_stage', 'counts', 'applied_total', 'near_gap_stuck', 'last_active_at'];
const COUNT_KEYS = ['eligible', 'near', 'need_info', 'not_eligible'];
const JOURNEY_STAGES = ['discover', 'learn', 'apply', 'family'];
const CONSENT_LEVELS = ['none', 'basic', 'full'];
const SYNCABLE_STATUSES = ['eligible', 'near', 'need_info'];
const GAP_FIX_TYPES = ['document', 'action', 'wait', 'exam'];

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const hasExactKeys = (value: Fields, keys: string[]): boolean => {
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => actual.includes(key));
};
const isCount = (value: unknown): boolean => Number.isSafeInteger(value) && (value as number) >= 0;
const isUuid = (value: unknown): boolean => typeof value === 'string' && UUID_V4.test(value);

function isInstant(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    instantMs(value);
    return true;
  } catch {
    return false;
  }
}

function validEnvelope(event: SyncEvent): boolean {
  return (
    isObject(event) &&
    hasExactKeys(event as unknown as Fields, ENVELOPE_KEYS) &&
    isUuid(event.event_id) &&
    isUuid(event.profile_id) &&
    isCount(event.seq) &&
    isInstant(event.occurred_at) &&
    event.schema_version === 1 &&
    isObject(event.payload)
  );
}

function validClassJoined(p: Fields): boolean {
  const name = p.first_name;
  return (
    hasExactKeys(p, ['class_code', 'first_name']) &&
    typeof p.class_code === 'string' &&
    CLASS_CODE.test(p.class_code) &&
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= MAX_NAME_LENGTH &&
    !LOOKS_LIKE_ID.test(name)
  );
}

function validSnapshot(p: Fields): boolean {
  return (
    hasExactKeys(p, SNAPSHOT_KEYS) &&
    JOURNEY_STAGES.includes(p.journey_stage as string) &&
    isObject(p.counts) &&
    hasExactKeys(p.counts, COUNT_KEYS) &&
    Object.values(p.counts).every(isCount) &&
    isCount(p.applied_total) &&
    typeof p.near_gap_stuck === 'boolean' &&
    isInstant(p.last_active_at)
  );
}

function validConsent(p: Fields): boolean {
  return (
    hasExactKeys(p, ['level', 'notice_key']) &&
    CONSENT_LEVELS.includes(p.level as string) &&
    p.notice_key === `consent.${String(p.level)}.notice`
  );
}

function validGap(gap: unknown, opportunity: PackOpportunity): boolean {
  if (!isObject(gap) || !hasExactKeys(gap, ['fix_type', 'step_key'])) return false;
  if (!GAP_FIX_TYPES.includes(gap.fix_type as string)) return false;
  return opportunity.conditions.some((c) => gap.step_key === `cond.${c.condition_id}.step`);
}

/** The payload is valid for this type, given its opportunity. */
function validOpportunityPayload(type: string, p: Fields, opportunity: PackOpportunity): boolean {
  switch (type) {
    case 'opportunity_result':
      return (
        hasExactKeys(p, ['opportunity_id', 'status', 'gaps']) &&
        SYNCABLE_STATUSES.includes(p.status as string) &&
        Array.isArray(p.gaps) &&
        p.gaps.every((gap) => validGap(gap, opportunity))
      );
    case 'opportunity_result_cleared':
      return hasExactKeys(p, ['opportunity_id']);
    default:
      return hasExactKeys(p, ['opportunity_id', 'applied']) && typeof p.applied === 'boolean';
  }
}

const OPPORTUNITY_EVENTS = ['opportunity_result', 'opportunity_result_cleared', 'opportunity_applied'];
const refuse = (reason: SyncRefusal): SyncVerdict => ({ allowed: false, reason });
const verdict = (valid: boolean): SyncVerdict => (valid ? { allowed: true } : refuse('invalid_event'));

/** Run when an event is created and again when it is sent (§5.5). */
export function eventAllowedForSync(event: SyncEvent, level: ConsentLevel, pack: DataPack): SyncVerdict {
  if (!validEnvelope(event)) return refuse('invalid_event');
  const { type, payload } = event;
  if (type === 'class_joined') return verdict(validClassJoined(payload));
  if (type === 'progress_snapshot') return verdict(validSnapshot(payload));
  if (type === 'consent_recorded') return verdict(validConsent(payload));
  if (!OPPORTUNITY_EVENTS.includes(type)) return refuse('invalid_event');

  const opportunity = pack.opportunities.find((o) => o.opportunity_id === payload.opportunity_id);
  if (!opportunity) return refuse(typeof payload.opportunity_id === 'string' ? 'unknown_opportunity' : 'invalid_event');
  if (!validOpportunityPayload(type, payload, opportunity)) return refuse('invalid_event');
  if (level !== 'basic' && level !== 'full') return refuse('consent_required');
  if (opportunity.sensitive && level !== 'full') return refuse('full_consent_required');
  return { allowed: true };
}
