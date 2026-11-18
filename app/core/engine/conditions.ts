// Three-valued condition logic (CONTRACTS §1.4, ENG-2, INT-3).
// Anything that doesn't settle a condition is `unknown`, never `fail`.
import { addYearsToMonth } from '../clock';
import type { Answer, AnswerValue, CalendarDate, NumberRange, Operator, Outcome, PackCondition } from '../types';
import { readLimit } from './normalize';

interface Band {
  a: number;
  b: number;
}

const BIRTH_MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function compareBand({ a, b }: Band, operator: string, low: number | null, high: number | null): Outcome {
  if (low === null) return 'unknown';
  const decide = (passes: boolean, fails: boolean): Outcome => (passes ? 'pass' : fails ? 'fail' : 'unknown');
  switch (operator) {
    case 'gte':
      return decide(a >= low, b < low);
    case 'gt':
      return decide(a > low, b <= low);
    case 'lte':
      return decide(b <= low, a > low);
    case 'lt':
      return decide(b < low, a >= low);
    case 'between':
      if (high === null) return 'unknown';
      return decide(a >= low && b <= high, b < low || a > high);
    default:
      return 'unknown';
  }
}

function ageOn(year: number, month: number, day: number, date: CalendarDate): number {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  const hadBirthday = m > month || (m === month && d >= day);
  return y - year - (hadBirthday ? 0 : 1);
}

/** Age range on a date for a birth month: `min` if born on the last day, `max` if on the first. */
export function ageRange(birthMonth: string, onDate: CalendarDate): { min: number; max: number } {
  const year = Number(birthMonth.slice(0, 4));
  const month = Number(birthMonth.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { min: ageOn(year, month, lastDay, onDate), max: ageOn(year, month, 1, onDate) };
}

/** The calendar month by whose end the student certainly meets a lower age bound. */
export function monthWhenAgeCertain(birthMonth: string, limit: number, operator: Operator): string {
  return addYearsToMonth(birthMonth, operator === 'age_gt' ? limit + 1 : limit);
}

function isRange(value: AnswerValue): value is NumberRange {
  return typeof value === 'object' && !Array.isArray(value);
}

function evaluateChoice(condition: PackCondition, value: AnswerValue): Outcome {
  if (typeof value !== 'string') return 'unknown';
  const limit = condition.value;
  const { operator } = condition;
  if (operator === 'eq' || operator === 'neq') {
    if (typeof limit !== 'string') return 'unknown';
    return (limit === value) === (operator === 'eq') ? 'pass' : 'fail';
  }
  if (operator === 'in' || operator === 'not_in') {
    if (!Array.isArray(limit)) return 'unknown';
    return limit.includes(value) === (operator === 'in') ? 'pass' : 'fail';
  }
  return 'unknown';
}

function evaluateMultiChoice(condition: PackCondition, value: AnswerValue): Outcome {
  if (!Array.isArray(value)) return 'unknown';
  const wanted = condition.value;
  if (!Array.isArray(wanted)) return 'unknown';
  const overlaps = value.some((item) => wanted.includes(item));
  if (condition.operator === 'contains_any') return overlaps ? 'pass' : 'fail';
  if (condition.operator === 'contains_none') return overlaps ? 'fail' : 'pass';
  return 'unknown';
}

function evaluateNumber(condition: PackCondition, value: AnswerValue): Outcome {
  if (!isRange(value)) return 'unknown';
  const band = { a: value.min ?? -Infinity, b: value.max ?? Infinity };
  return compareBand(band, condition.operator, readLimit(condition.value), readLimit(condition.value_2));
}

function evaluateAge(condition: PackCondition, value: AnswerValue, today: CalendarDate): Outcome {
  if (typeof value !== 'string' || !BIRTH_MONTH.test(value)) return 'unknown';
  const { min, max } = ageRange(value, condition.as_of_date || today);
  const operator = condition.operator.replace(/^age_/, '');
  return compareBand({ a: min, b: max }, operator, readLimit(condition.value), readLimit(condition.value_2));
}

function evaluateBoolean(value: AnswerValue, passWhen: boolean): Outcome {
  if (typeof value !== 'boolean') return 'unknown';
  return value === passWhen ? 'pass' : 'fail';
}

export function evaluateCondition(
  condition: PackCondition,
  answer: Answer | undefined,
  today: CalendarDate,
): Outcome {
  if (answer?.state !== 'answered') return 'unknown';
  const { value } = answer;
  switch (condition.condition_type) {
    case 'choice':
      return evaluateChoice(condition, value);
    case 'multi_choice':
      return evaluateMultiChoice(condition, value);
    case 'number':
      return evaluateNumber(condition, value);
    case 'age':
      return evaluateAge(condition, value, today);
    case 'flag':
      if (condition.operator === 'is_true') return evaluateBoolean(value, true);
      if (condition.operator === 'is_false') return evaluateBoolean(value, false);
      return 'unknown';
    case 'document':
      return condition.operator === 'has_document' ? evaluateBoolean(value, true) : 'unknown';
    default:
      return 'unknown';
  }
}
