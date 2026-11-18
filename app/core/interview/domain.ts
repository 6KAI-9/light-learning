// The answers a field could still take, for the "can this question change a result?" test (§1.8).
import { addMonths, addYearsToMonth } from '../clock';
import { readBoolean, readLimit, readList } from '../engine/normalize';
import type { Answer, AnswerValue, CalendarDate, PackCondition, PackOption, PackQuestion } from '../types';

export type Possible = Answer | undefined;
export type Answers = Record<string, Answer | undefined>;

export function optionValue(question: PackQuestion, option: PackOption): AnswerValue {
  switch (question.value_type) {
    case 'boolean':
    case 'document':
      return readBoolean(option.value);
    case 'number_range':
      return { min: option.range_min ?? null, max: option.range_max ?? null };
    default:
      return String(option.value);
  }
}

/** True when the parent has an answered value this follow-up depends on. */
export function dependencyMet(question: PackQuestion, answers: Answers): boolean {
  if (!question.depends_on_field) return true;
  const parent = answers[question.depends_on_field];
  if (parent?.state !== 'answered') return false;
  const wanted = readList(question.depends_on_values);
  const values = Array.isArray(parent.value) ? parent.value : [String(parent.value)];
  return values.some((value) => wanted.includes(value));
}

function canStillBeAsked(question: PackQuestion, answers: Answers): boolean {
  if (!question.depends_on_field || answers[question.depends_on_field] === undefined) return true;
  return dependencyMet(question, answers);
}

/** Birth months on each side of every age limit: enough to reach every outcome of those conditions. */
function representativeMonths(conditions: PackCondition[], today: CalendarDate): string[] {
  const months = new Set<string>();
  for (const condition of conditions) {
    const asOf = (condition.as_of_date || today).slice(0, 7);
    for (const limit of [readLimit(condition.value), readLimit(condition.value_2)]) {
      if (limit === null) continue;
      for (const years of [limit, limit + 1]) {
        const deciding = addYearsToMonth(asOf, -years);
        for (const offset of [-1, 0, 1]) months.add(addMonths(deciding, offset));
      }
    }
  }
  return [...months].sort();
}

function candidateValues(question: PackQuestion, conditions: PackCondition[], today: CalendarDate): AnswerValue[] {
  const fromOptions = question.options.map((option) => optionValue(question, option));
  switch (question.value_type) {
    case 'boolean':
    case 'document':
      return fromOptions.length > 0 ? fromOptions : [true, false];
    case 'month':
      return representativeMonths(conditions, today);
    case 'multi_enum':
      return [[], ...fromOptions.map((value) => [String(value)]), fromOptions.map(String)];
    default:
      return fromOptions;
  }
}

/**
 * Every value the field could end up with. A field already answered, or already marked
 * "I don't know" or "Prefer not to say", is never asked again, so it has one value. So does a
 * field with no question, or one whose follow-up can no longer open. `undefined` stands for
 * "stays unknown", which a student can always choose.
 */
export function fieldDomain(
  fieldId: string,
  question: PackQuestion | undefined,
  conditions: PackCondition[],
  answers: Answers,
  today: CalendarDate,
): Possible[] {
  const entry = answers[fieldId];
  if (entry !== undefined) return [entry];
  if (!question || !canStillBeAsked(question, answers)) return [undefined];
  const onField = conditions.filter((condition) => condition.field_id === fieldId);
  const values = candidateValues(question, onField, today);
  return [...values.map((value): Possible => ({ state: 'answered', value })), undefined];
}
