// Group logic, status rules and gaps (CONTRACTS §1.4, §1.5, ENG-1, ENG-3).
import { monthsBetween } from '../clock';
import type {
  Answer,
  CalendarDate,
  ConditionResult,
  Gap,
  GapFixType,
  GapParam,
  Outcome,
  PackCondition,
  PackOpportunity,
  PackQuestion,
  Status,
} from '../types';
import { evaluateCondition, monthWhenAgeCertain } from './conditions';
import { readLimit } from './normalize';

export const MAX_FIXABLE_GAPS = 2;

export interface GapCounts {
  cannotChange: boolean;
  fixable: number;
  unknown: boolean;
}

/** §1.5, rules 1 to 5, in order. */
export function statusFromCounts({ cannotChange, fixable, unknown }: GapCounts): Status {
  if (cannotChange) return 'not_eligible';
  if (fixable > MAX_FIXABLE_GAPS) return 'not_eligible';
  if (fixable > 0) return 'near';
  return unknown ? 'need_info' : 'eligible';
}

/** A group passes if any condition passes, fails if all fail, and is otherwise unknown. */
export function groupOutcome(outcomes: Outcome[]): Outcome {
  if (outcomes.includes('pass')) return 'pass';
  return outcomes.every((outcome) => outcome === 'fail') ? 'fail' : 'unknown';
}

export function groupConditions(conditions: PackCondition[]): Map<string, PackCondition[]> {
  const groups = new Map<string, PackCondition[]>();
  for (const condition of conditions) {
    const members = groups.get(condition.group_id);
    if (members) members.push(condition);
    else groups.set(condition.group_id, [condition]);
  }
  return groups;
}

export const isFixable = (condition: PackCondition): boolean => condition.fix_type !== 'cannot_change';

const byString = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

function waitMonths(condition: PackCondition, answer: Answer | undefined, today: CalendarDate): GapParam[] {
  const lowerBound = ['age_gte', 'age_gt', 'age_between'].includes(condition.operator);
  if (condition.fix_type !== 'wait' || !lowerBound || answer?.state !== 'answered') return [];
  const limit = readLimit(condition.value);
  if (limit === null || typeof answer.value !== 'string') return [];
  const months = monthsBetween(today.slice(0, 7), monthWhenAgeCertain(answer.value, limit, condition.operator));
  // No positive wait means the student is failing an upper bound, or a bound fixed to a past date.
  return months > 0 ? [{ name: 'months', kind: 'months', value: months }] : [];
}

function buildGap(members: PackCondition[], answers: Record<string, Answer | undefined>, today: CalendarDate): Gap {
  const [chosen] = members.filter(isFixable).sort((a, b) => byString(a.condition_id, b.condition_id));
  if (!chosen) throw new Error('A fixable group has a fixable condition.');
  const gap: Gap = {
    condition_id: chosen.condition_id,
    group_id: chosen.group_id,
    fix_type: chosen.fix_type as GapFixType,
    step_key: `cond.${chosen.condition_id}.step`,
    params: waitMonths(chosen, answers[chosen.field_id], today),
  };
  if (chosen.operator === 'has_document') gap.document_id = chosen.field_id;
  return gap;
}

export interface Assessment {
  status: Status;
  conditions: ConditionResult[];
  gaps: Gap[];
  unknown_question_ids: string[];
}

export function assessOpportunity(
  opportunity: PackOpportunity,
  answers: Record<string, Answer | undefined>,
  questions: PackQuestion[],
  today: CalendarDate,
): Assessment {
  const outcomes = new Map<PackCondition, Outcome>();
  for (const condition of opportunity.conditions) {
    outcomes.set(condition, evaluateCondition(condition, answers[condition.field_id], today));
  }

  const counts: GapCounts = { cannotChange: false, fixable: 0, unknown: false };
  const gaps: Gap[] = [];
  const unknownFields = new Set<string>();
  for (const members of groupConditions(opportunity.conditions).values()) {
    const outcome = groupOutcome(members.map((member) => outcomes.get(member) as Outcome));
    if (outcome === 'unknown') {
      counts.unknown = true;
      for (const member of members) {
        const open = outcomes.get(member) === 'unknown' && answers[member.field_id]?.state !== 'answered';
        if (open) unknownFields.add(member.field_id);
      }
    } else if (outcome === 'fail') {
      if (members.some(isFixable)) {
        counts.fixable += 1;
        gaps.push(buildGap(members, answers, today));
      } else {
        counts.cannotChange = true;
      }
    }
  }

  const status = statusFromCounts(counts);
  return {
    status,
    conditions: opportunity.conditions.map((condition) => ({
      condition_id: condition.condition_id,
      group_id: condition.group_id,
      outcome: outcomes.get(condition) as Outcome,
    })),
    // ADR-0023: a student who can't qualify is never told to go and fix something.
    gaps: status === 'near' ? gaps : [],
    unknown_question_ids: questions
      .filter((question) => unknownFields.has(question.field_id))
      .map((question) => question.question_id)
      .sort(byString),
  };
}
