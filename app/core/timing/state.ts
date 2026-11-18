// Timing state from official dates only (CONTRACTS §1.6.1, TIM-1, TIM-2, ADR-0009).
import { daysBetween } from '../clock';
import type { CalendarDate, LastCycle, Timing, TimingRow, TimingState } from '../types';

const CLOSING_SOON_DAYS = 14;

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const blankLast = (a?: string | null, b?: string | null): number => {
  if (a && b) return compare(a, b);
  return a ? -1 : b ? 1 : 0;
};
const earliestClosing = (a: TimingRow, b: TimingRow): number =>
  blankLast(a.closes_on, b.closes_on) || compare(a.timing_id, b.timing_id);

function lastCycleFacts(rows: TimingRow[], pastWindows: TimingRow[]): LastCycle | undefined {
  const latest = (key: 'opens_on' | 'closes_on', candidates: TimingRow[]): TimingRow | undefined =>
    [...candidates].sort(
      (a, b) => compare(b[key] ?? '', a[key] ?? '') || compare(a.timing_id, b.timing_id),
    )[0];
  const row =
    latest('opens_on', rows.filter((r) => r.timing_kind === 'last_cycle')) ?? latest('closes_on', pastWindows);
  if (!row) return undefined;
  return {
    opened_month: row.opens_on?.slice(0, 7) ?? null,
    closed_month: row.closes_on?.slice(0, 7) ?? null,
    timing_id: row.timing_id,
  };
}

function build(state: TimingState, row: TimingRow | undefined, today: CalendarDate): Timing {
  const closes_on = row?.closes_on ?? null;
  return {
    state,
    opens_on: row?.opens_on ?? null,
    closes_on,
    days_to_close: closes_on ? daysBetween(today, closes_on) : null,
    checked_on: row?.source.date_checked ?? null,
    label_key: `timing.${state}`,
    source: row?.timing_id ?? null,
  };
}

export function computeTiming(rows: TimingRow[], today: CalendarDate): Timing {
  const rolling = rows.find((r) => r.timing_kind === 'rolling');
  if (rolling) return build('rolling', rolling, today);
  const listed = rows.find((r) => r.timing_kind === 'listed_open');
  if (listed) return build('open_now', listed, today);

  const windows = rows.filter((r) => r.timing_kind === 'announced_window');
  const isPast = (r: TimingRow) => Boolean(r.closes_on) && (r.closes_on as string) < today;
  const isFuture = (r: TimingRow) => Boolean(r.opens_on) && (r.opens_on as string) > today;
  const current = windows.filter((r) => !isPast(r) && !isFuture(r)).sort(earliestClosing);

  const closingSoon = current.find(
    (r) => r.closes_on && daysBetween(today, r.closes_on) <= CLOSING_SOON_DAYS,
  );
  if (closingSoon) return build('closing_soon', closingSoon, today);
  if (current[0]) return build('open_now', current[0], today);

  const history = lastCycleFacts(rows, windows.filter(isPast));
  const withHistory = (timing: Timing): Timing => (history ? { ...timing, last_cycle: history } : timing);

  const [next] = windows
    .filter(isFuture)
    .sort((a, b) => compare(a.opens_on as string, b.opens_on as string) || compare(a.timing_id, b.timing_id));
  if (next) return withHistory(build('opens_later', next, today));

  // No date is presented as this cycle's: only the labelled last-cycle facts remain.
  return withHistory({ ...build('closed_this_cycle', undefined, today), source: history?.timing_id ?? null });
}
