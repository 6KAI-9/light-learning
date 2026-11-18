// Journey stage, stuck flag and the default progress snapshot (CONTRACTS §5.3, §5.6, SYN-2, TCH-1).
import { instantMs } from '../clock';
import type { EvaluationResult, Instant, StatusCounts } from '../types';

const STUCK_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export type JourneyStage = 'discover' | 'learn' | 'apply' | 'family';

export interface ProgressFacts {
  interview_started: boolean;
  pathway_opened: boolean;
  checklist_ticked: boolean;
  applied_opportunity_ids: string[];
  family_summary_played: boolean;
  last_active_at: Instant | null;
}

/** Kept only in the encrypted state: opportunity ID, then condition ID, then when it was first seen. */
export interface GapTracker {
  gaps: Record<string, Record<string, Instant>>;
}

export interface ProgressSnapshot {
  journey_stage: JourneyStage;
  counts: StatusCounts;
  applied_total: number;
  near_gap_stuck: boolean;
  last_active_at: Instant;
}

export function journeyStage(facts: ProgressFacts): JourneyStage {
  if (facts.family_summary_played) return 'family';
  if (facts.checklist_ticked || facts.applied_opportunity_ids.length > 0) return 'apply';
  return facts.pathway_opened ? 'learn' : 'discover';
}

export function updateGapTracker(
  previous: GapTracker,
  evaluation: EvaluationResult,
  now: Instant,
): { tracker: GapTracker; near_gap_stuck: boolean } {
  const nowMs = instantMs(now);
  const gaps: GapTracker['gaps'] = {};
  let stuck = false;
  for (const result of evaluation.results) {
    if (result.status !== 'near' || !result.visible) continue;
    const seen: Record<string, Instant> = {};
    for (const { condition_id } of result.gaps) {
      const firstSeen = previous.gaps[result.opportunity_id]?.[condition_id] ?? now;
      seen[condition_id] = firstSeen;
      if (nowMs - instantMs(firstSeen) >= STUCK_AFTER_MS) stuck = true;
    }
    gaps[result.opportunity_id] = seen;
  }
  return { tracker: { gaps }, near_gap_stuck: stuck };
}

export function buildProgressSnapshot(
  evaluation: EvaluationResult,
  facts: ProgressFacts,
  tracker: GapTracker,
  now: Instant,
): ProgressSnapshot {
  return {
    journey_stage: journeyStage(facts),
    counts: { ...evaluation.counts },
    applied_total: new Set(facts.applied_opportunity_ids).size,
    near_gap_stuck: updateGapTracker(tracker, evaluation, now).near_gap_stuck,
    last_active_at: facts.last_active_at ?? now,
  };
}
