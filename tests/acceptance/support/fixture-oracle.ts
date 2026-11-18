// An independent reading of CONTRACTS §1.4, §1.5 and §1.6.1, used only to catch mistakes in the
// hand-worked fixture tables. It never supplies an expected value: those are typed by hand in
// tests/fixtures/src. It shares no code with app/core, so the two can disagree.

export type Outcome = 'pass' | 'fail' | 'unknown';
export interface Answer {
  state: string;
  value?: unknown;
}
export interface Condition {
  condition_id: string;
  group_id: string;
  field_id: string;
  condition_type: string;
  operator: string;
  value: unknown;
  value_2: unknown;
  as_of_date: string | null;
  fix_type: string;
}
export interface TimingRow {
  timing_id: string;
  timing_kind: string;
  opens_on: string | null;
  closes_on: string | null;
}

const compare = (a: number, b: number, operator: string, low: number, high: number): Outcome => {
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
    default:
      return decide(a >= low && b <= high, b < low || a > high);
  }
};

function ageOn(year: number, month: number, dayOfMonth: number, date: string): number {
  const [y = 0, m = 0, d = 0] = date.split('-').map(Number);
  return y - year - (m > month || (m === month && d >= dayOfMonth) ? 0 : 1);
}

export function conditionOutcome(condition: Condition, answer: Answer | null | undefined, today: string): Outcome {
  if (!answer || answer.state !== 'answered') return 'unknown';
  const { operator, value } = condition;
  const given = answer.value;
  const list = (value ?? []) as string[];
  const verdict = (passes: boolean): Outcome => (passes ? 'pass' : 'fail');
  switch (condition.condition_type) {
    case 'choice':
      if (operator === 'eq') return verdict(given === value);
      if (operator === 'neq') return verdict(given !== value);
      if (operator === 'in') return verdict(list.includes(given as string));
      return verdict(!list.includes(given as string));
    case 'multi_choice': {
      const shared = (given as string[]).some((item) => list.includes(item));
      return verdict(operator === 'contains_any' ? shared : !shared);
    }
    case 'flag':
      return verdict(operator === 'is_true' ? given === true : given === false);
    case 'document':
      return verdict(given === true);
    case 'number': {
      const range = given as { min?: number; max?: number };
      const a = range.min ?? Number.NEGATIVE_INFINITY;
      const b = range.max ?? Number.POSITIVE_INFINITY;
      return compare(a, b, operator, value as number, (condition.value_2 ?? 0) as number);
    }
    default: {
      const [year = 0, month = 0] = (given as string).split('-').map(Number);
      const on = condition.as_of_date ?? today;
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const a = ageOn(year, month, lastDay, on);
      const b = ageOn(year, month, 1, on);
      return compare(a, b, operator.replace('age_', ''), value as number, (condition.value_2 ?? 0) as number);
    }
  }
}

export function statusOf(
  conditions: Condition[],
  answers: Record<string, Answer>,
  today: string,
): { status: string; gaps: string[] } {
  const groups = new Map<string, { condition: Condition; outcome: Outcome }[]>();
  for (const condition of conditions) {
    const entry = { condition, outcome: conditionOutcome(condition, answers[condition.field_id], today) };
    groups.set(condition.group_id, [...(groups.get(condition.group_id) ?? []), entry]);
  }
  const failed = [...groups.values()].filter((group) => group.every((item) => item.outcome === 'fail'));
  const passed = (group: { outcome: Outcome }[]) => group.some((item) => item.outcome === 'pass');
  const fixable = failed.filter((group) => group.some((item) => item.condition.fix_type !== 'cannot_change'));
  const gaps = fixable
    .map(
      (group) =>
        group
          .filter((item) => item.condition.fix_type !== 'cannot_change')
          .map((item) => item.condition.condition_id)
          .sort()[0] ?? '',
    )
    .sort();
  if (fixable.length < failed.length || fixable.length > 2) return { status: 'not_eligible', gaps: [] };
  if (fixable.length > 0) return { status: 'near', gaps };
  return { status: [...groups.values()].every(passed) ? 'eligible' : 'need_info', gaps: [] };
}

const daysBetween = (from: string, to: string): number => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

export function timingState(rows: TimingRow[], today: string): string {
  if (rows.some((row) => row.timing_kind === 'rolling')) return 'rolling';
  if (rows.some((row) => row.timing_kind === 'listed_open')) return 'open_now';
  const windows = rows.filter((row) => row.timing_kind === 'announced_window');
  const open = windows.filter(
    (row) => (row.opens_on === null || row.opens_on <= today) && (row.closes_on === null || row.closes_on >= today),
  );
  if (open.some((row) => row.closes_on !== null && daysBetween(today, row.closes_on) <= 14)) return 'closing_soon';
  if (open.length > 0) return 'open_now';
  if (windows.some((row) => row.opens_on !== null && row.opens_on > today)) return 'opens_later';
  return 'closed_this_cycle';
}
