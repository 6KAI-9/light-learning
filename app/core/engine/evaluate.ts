// evaluateOpportunities: status, timing, Prepare now and ranking (CONTRACTS §1.6, §1.7).
import { istDate } from '../clock';
import { computeTiming } from '../timing/state';
import type {
  DataPack,
  EvaluationResult,
  Instant,
  OpportunityResult,
  PackOpportunity,
  PrepareItem,
  PrepareNow,
  ProfileInput,
  Status,
  StatusCounts,
  Timing,
  TimingState,
} from '../types';
import { readBoolean, readList } from './normalize';
import { assessOpportunity, type Assessment } from './status';

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const NOT_OPEN: TimingState[] = ['opens_later', 'closed_this_cycle'];
const STATUS_ORDER: Status[] = ['eligible', 'near', 'need_info'];

function buildPrepareNow(
  opportunity: PackOpportunity,
  assessment: Assessment,
  timing: Timing,
  profile: ProfileInput,
): PrepareNow {
  const applies =
    (assessment.status === 'eligible' || assessment.status === 'near') && NOT_OPEN.includes(timing.state);
  if (!applies) return { shown: false, items: [] };

  const items: PrepareItem[] = assessment.gaps.map((gap) => ({ kind: 'gap', ...gap }));
  const inGaps = new Set(assessment.gaps.map((gap) => gap.document_id));
  for (const { document_id, required } of opportunity.documents) {
    const answer = profile.answers[document_id];
    const held = answer?.state === 'answered' && answer.value === true;
    if (readBoolean(required) && !held && !inGaps.has(document_id)) {
      items.push({
        kind: 'document',
        document_id,
        name_key: `doc.${document_id}.name`,
        where_key: `doc.${document_id}.where`,
      });
    }
  }
  const steps = opportunity.pathway_steps
    .filter((step) => step.step_phase === 'prepare')
    .sort((a, b) => a.step_order - b.step_order);
  for (const { step_id } of steps) items.push({ kind: 'step', step_id, text_key: `step.${step_id}.text` });
  return { shown: true, items };
}

function selectedCardTags(profile: ProfileInput, pack: DataPack): string[][] {
  const options = pack.questions.filter((q) => q.tier === 2).flatMap((q) => q.options);
  return profile.interest_cards.flatMap((id) => {
    const option = options.find((o) => o.option_id === id);
    return option ? [readList(option.interest_tags)] : [];
  });
}

function timingBucket(result: OpportunityResult): number {
  if (result.timing.state === 'open_now') return 0;
  if (result.timing.state === 'closing_soon') return 1;
  if (result.timing.state === 'rolling') return 2;
  return result.prepare_now.shown ? 3 : 4;
}

function compareShown(a: OpportunityResult, b: OpportunityResult): number {
  return (
    timingBucket(a) - timingBucket(b) ||
    STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
    b.interest_fit - a.interest_fit ||
    NOT_OPEN.indexOf(a.timing.state) - NOT_OPEN.indexOf(b.timing.state) ||
    compare(a.opportunity_id, b.opportunity_id)
  );
}

function compareSeeAll(a: OpportunityResult, b: OpportunityResult): number {
  return b.interest_fit - a.interest_fit || compare(a.opportunity_id, b.opportunity_id);
}

export function evaluateOpportunities(profile: ProfileInput, pack: DataPack, now: Instant): EvaluationResult {
  const today = istDate(now);
  const cards = selectedCardTags(profile, pack);
  const relocation = profile.answers.f_can_relocate;
  const cannotMove = relocation?.state === 'answered' && relocation.value === false;

  const results = pack.opportunities.map((opportunity): OpportunityResult => {
    const assessment = assessOpportunity(opportunity, profile.answers, pack.questions, today);
    const timing = computeTiming(opportunity.timing_rows, today);
    const tradeTags = readList(opportunity.trade_tags);
    return {
      opportunity_id: opportunity.opportunity_id,
      sensitive: opportunity.sensitive,
      ...assessment,
      timing,
      prepare_now: buildPrepareNow(opportunity, assessment, timing, profile),
      visible: !(cannotMove && readBoolean(opportunity.needs_relocation)),
      interest_fit: cards.filter((tags) => tags.some((tag) => tradeTags.includes(tag) || tag === opportunity.type)).length,
    };
  });

  const visible = results.filter((result) => result.visible);
  const counts: StatusCounts = { eligible: 0, near: 0, need_info: 0, not_eligible: 0 };
  for (const result of visible) counts[result.status] += 1;
  const idsOf = (list: OpportunityResult[]) => list.map((result) => result.opportunity_id);

  return {
    evaluated_at: now,
    pack_id: pack.manifest.pack_id,
    pack_hash: pack.manifest.content_hash,
    results,
    shown: idsOf(visible.filter((r) => r.status !== 'not_eligible').sort(compareShown)),
    see_all: idsOf(visible.filter((r) => r.status === 'not_eligible').sort(compareSeeAll)),
    hidden: idsOf(results.filter((result) => !result.visible)),
    counts,
  };
}
