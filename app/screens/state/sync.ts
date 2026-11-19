// Getting the outbox ready and applying the server's answers (SYN-1, SYN-2, CONTRACTS §5.2, §5.7, §6.4).
// Every event is made through queueEvent, so core's sync-payload rule checks it when made, and eventsToSend
// checks it again before it leaves. Nothing here talks to the network.
import {
  buildProgressSnapshot,
  updateGapTracker,
  type ConsentLevel,
  type DataPack,
  type EvaluationResult,
  type Instant,
  type SyncEvent,
} from '../../core';
import type { SyncResult } from '../../providers/sync';
import { eventsToSend, queueEvent } from './outbox';
import type { ProfileState } from './profile-state';

export interface SharedResult {
  status: string;
  gaps: string;
  applied: boolean;
}

export interface SyncErrorRecord {
  event_id: string;
  type: string;
  code: string;
  at: Instant;
}

const RANK: Record<ConsentLevel, number> = { none: 0, basic: 1, full: 2 };
const SHAREABLE = ['eligible', 'near', 'need_info'];

/**
 * Queues what the teacher may see now: one progress snapshot if it changed, and, at basic or full consent,
 * the per-opportunity results and "I applied" marks that changed. Unsent snapshots are replaced by the new one.
 */
export function prepareOutbox(
  start: ProfileState,
  who: { profile_id: string },
  evaluation: EvaluationResult,
  level: ConsentLevel,
  pack: DataPack,
  now: Instant,
  newId: () => string,
): ProfileState {
  let state = start;
  const tracker = updateGapTracker(state.gap_tracker ?? { gaps: {} }, evaluation, now);
  state = { ...state, gap_tracker: tracker.tracker };

  const snapshot = buildProgressSnapshot(evaluation, state.facts, start.gap_tracker ?? { gaps: {} }, now);
  const snapshotJson = JSON.stringify(snapshot);
  if (snapshotJson !== state.last_snapshot) {
    const withoutOld = { ...state, outbox: (state.outbox ?? []).filter((event) => event.type !== 'progress_snapshot') };
    const queued = queueEvent(withoutOld, who, 'progress_snapshot', { ...snapshot }, 'none', pack, now, newId);
    if (queued.ok) state = { ...queued.state, last_snapshot: snapshotJson };
  }

  const sensitive = new Set(pack.opportunities.filter((o) => o.sensitive).map((o) => o.opportunity_id));
  const allowed = (id: string) => RANK[level] >= (sensitive.has(id) ? 2 : 1);
  // The server deletes records above a lowered level itself, so they are forgotten here without an event.
  const shared: Record<string, SharedResult> = Object.fromEntries(Object.entries(state.shared ?? {}).filter(([id]) => allowed(id)));
  const applied = new Set(state.facts.applied_opportunity_ids);

  for (const result of evaluation.results) {
    const id = result.opportunity_id;
    if (!allowed(id)) continue;
    const before = shared[id];
    if (!result.visible || !SHAREABLE.includes(result.status)) {
      if (before) {
        const cleared = queueEvent(state, who, 'opportunity_result_cleared', { opportunity_id: id }, level, pack, now, newId);
        if (cleared.ok) state = cleared.state;
        delete shared[id];
      }
      continue;
    }
    const gaps = result.gaps.map((gap) => ({ fix_type: gap.fix_type, step_key: gap.step_key }));
    const now_: SharedResult = { status: result.status, gaps: JSON.stringify(gaps), applied: applied.has(id) };
    if (!before || before.status !== now_.status || before.gaps !== now_.gaps) {
      const queued = queueEvent(state, who, 'opportunity_result', { opportunity_id: id, status: result.status, gaps }, level, pack, now, newId);
      if (queued.ok) state = queued.state;
    }
    if ((before?.applied ?? false) !== now_.applied) {
      const queued = queueEvent(state, who, 'opportunity_applied', { opportunity_id: id, applied: now_.applied }, level, pack, now, newId);
      if (queued.ok) state = queued.state;
    }
    shared[id] = now_;
  }
  return { ...state, shared };
}

/** What waits to go, in `seq` order, each checked again against the consent level now (§5.5, §5.7). */
export function sendableEvents(state: ProfileState, level: ConsentLevel, pack: DataPack): SyncEvent[] {
  return [...eventsToSend(state, level, pack)].sort((a, b) => a.seq - b.seq);
}

export interface Applied {
  state: ProfileState;
  accepted: number;
  /** Refused for good. Their codes, so the screen can say what to fix. */
  refused: string[];
  waiting: number;
}

/** Accepted and duplicate leave the outbox; non-retryable refusals go to the local log; retryable ones stay. */
export function applySyncResults(state: ProfileState, results: SyncResult[], now: Instant): Applied {
  const byId = new Map(results.map((result) => [result.event_id, result]));
  const errors = [...(state.sync_errors ?? [])];
  const refused: string[] = [];
  let accepted = 0;
  const outbox = (state.outbox ?? []).filter((event) => {
    const result = byId.get(event.event_id);
    if (!result) return true;
    if (result.result === 'accepted' || result.result === 'duplicate') {
      accepted += 1;
      return false;
    }
    if (result.retryable) return true;
    const code = result.code ?? 'invalid_event';
    errors.push({ event_id: event.event_id, type: event.type, code, at: now });
    refused.push(code);
    return false;
  });
  return { state: { ...state, outbox, sync_errors: errors.slice(-50) }, accepted, refused, waiting: outbox.length };
}
