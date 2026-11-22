// "What if I...?" (DOCS-2, row 64): try one fixable gap and see, live, which opportunities would change status. The engine runs on a
// COPY of the answers (and, for a wait, at a later instant), so the stored profile is never touched. Nothing is saved unless the
// student confirms, and then it is the same stored answer the interview or the checklist writes. Only Near opportunities have gaps (ADR-0023).
import { evaluateOpportunities, type Answer, type DataPack, type EvaluationResult, type Instant, type OpportunityResult, type PackCondition, type PackOpportunity, type ProfileInput, type Status } from '../../core';
import { recordAnswer, setDocumentHeld, type ProfileState } from './profile-state';

/** One thing the student could do about one gap: the answer to one field becomes the one that passes the condition. */
export interface WhatIfStep {
  condition_id: string;
  field_id: string;
  answer: Answer;
  /** The step is getting a document, so confirming it is the checklist's own "have it". */
  document: boolean;
}

export interface StatusChange {
  opportunity_id: string;
  from: Status;
  to: Status;
}

const MONTH_DAYS = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The instant `months` calendar months later, at the same clock time and offset. A day that does not exist is moved back (31 Jan + 1 = 28 Feb). */
export function addMonthsToInstant(instant: Instant, months: number): Instant {
  const found = /^(\d{4})-(\d{2})-(\d{2})(T.*)$/.exec(instant);
  if (!found) return instant;
  const total = Number(found[1]) * 12 + (Number(found[2]) - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const day = Math.min(Number(found[3]), MONTH_DAYS(year, month));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}${found[4]}`;
}

/** The answer that makes a condition pass, when it is a plain one (a yes, a no, or one named value). Null when no single answer does. */
function passingAnswer(condition: PackCondition): Answer | null {
  switch (condition.operator) {
    case 'is_true':
    case 'has_document':
      return { state: 'answered', value: true };
    case 'is_false':
      return { state: 'answered', value: false };
    case 'eq':
      return typeof condition.value === 'string' ? { state: 'answered', value: condition.value } : null;
    case 'in':
      return Array.isArray(condition.value) && typeof condition.value[0] === 'string' ? { state: 'answered', value: condition.value[0] } : null;
    default:
      return null;
  }
}

/** The steps a Near opportunity's gaps allow: a yes or a named value for a document, action or exam. A gap no simple answer fixes (a number to reach, a wait) has none. */
export function whatIfSteps(result: Pick<OpportunityResult, 'gaps'>, opportunity: Pick<PackOpportunity, 'conditions'>): WhatIfStep[] {
  const steps: WhatIfStep[] = [];
  for (const gap of result.gaps) {
    if (gap.fix_type === 'wait') continue;
    const condition = opportunity.conditions.find((candidate) => candidate.condition_id === gap.condition_id);
    const answer = condition ? passingAnswer(condition) : null;
    if (condition && answer) steps.push({ condition_id: gap.condition_id, field_id: condition.field_id, answer, document: condition.condition_type === 'document' });
  }
  return steps;
}

/**
 * When the wait gaps of a Near opportunity are over. The gap says how many months, or gives a date; the engine counts a birth month
 * as certain only once it has ended, so the stated wait can fall a month short. This steps on, a month at a time (at most two more),
 * until the engine itself says every waited condition passes. Null when the opportunity has no wait gap.
 */
export function waitUntil(profile: ProfileInput, pack: DataPack, now: Instant, result: Pick<OpportunityResult, 'opportunity_id' | 'gaps'>): Instant | null {
  const waits = result.gaps.filter((gap) => gap.fix_type === 'wait');
  let stated: Instant | null = null;
  for (const gap of waits) {
    const date = gap.params.find((param) => param.kind === 'date');
    const months = gap.params.find((param) => param.kind === 'months');
    const until = date ? `${String(date.value)}T00:00:00+05:30` : months && typeof months.value === 'number' ? addMonthsToInstant(now, months.value) : null;
    if (until && (stated === null || until > stated)) stated = until;
  }
  if (stated === null) return null;
  for (let extra = 0; extra <= 2; extra += 1) {
    const at = addMonthsToInstant(stated, extra);
    const run = evaluateOpportunities(profile, pack, at).results.find((candidate) => candidate.opportunity_id === result.opportunity_id);
    if (waits.every((gap) => run?.conditions.find((condition) => condition.condition_id === gap.condition_id)?.outcome === 'pass')) return at;
  }
  return stated;
}

/** Getting one document, as the wallet offers it. */
export function documentStep(documentId: string): WhatIfStep {
  return { condition_id: documentId, field_id: documentId, answer: { state: 'answered', value: true }, document: true };
}

export interface WhatIfRun {
  /** The engine's run on the modified copy: exactly what a fresh run on that profile returns. */
  evaluation: EvaluationResult;
  /** Opportunities the student can see whose status differs from now, in the engine's order. */
  changes: StatusChange[];
}

/**
 * The engine on a copy of the profile with the steps applied (and, for a wait, at a later instant). The stored profile and the pack are
 * not changed. With no steps and no wait nothing changes.
 */
export function simulate(profile: ProfileInput, pack: DataPack, now: Instant, steps: readonly WhatIfStep[], until?: Instant | null): WhatIfRun {
  const before = evaluateOpportunities(profile, pack, now);
  const trial: ProfileInput = { ...profile, answers: { ...profile.answers, ...Object.fromEntries(steps.map((step) => [step.field_id, step.answer])) } };
  const evaluation = evaluateOpportunities(trial, pack, until ?? now);
  const after = new Map(evaluation.results.filter((result) => result.visible).map((result) => [result.opportunity_id, result.status]));
  const changes: StatusChange[] = [];
  for (const result of before.results) {
    const to = after.get(result.opportunity_id);
    if (result.visible && to !== undefined && to !== result.status) changes.push({ opportunity_id: result.opportunity_id, from: result.status, to });
  }
  return { evaluation, changes };
}

/** What "Yes, I did this" saves: the same stored answers the checklist or the interview would write. A wait saves nothing. */
export function confirmSteps(state: ProfileState, steps: readonly WhatIfStep[], now: Instant): ProfileState {
  return steps.reduce(
    (current, step) =>
      step.document ? setDocumentHeld(current, step.field_id, step.answer.state === 'answered' && step.answer.value === true, now) : recordAnswer(current, step.field_id, step.answer, now),
    state,
  );
}
