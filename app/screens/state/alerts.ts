// Deadline alerts for the bell (NAV-1, row 56). Only for opportunities in the student's shown matches (eligible, near, need info),
// and only from an announced or listed window the engine itself reports: never from a last-cycle row (TIM-2). Days come from the
// engine's timing output and the injected clock's date, never from the screen's own arithmetic.
import type { CalendarDate, EvaluationResult, OpportunityResult } from '../../core';
import type { ProfileState } from './profile-state';

export type AlertKind = 'closes' | 'opens' | 'open';

export interface DeadlineAlert {
  /** `<opportunity_id>-<kind>`: the key the read mark is stored under. */
  id: string;
  opportunity_id: string;
  kind: AlertKind;
  /** Days until the window closes; only for `closes`. */
  days: number | null;
}

/** "Closes soon" is the engine's own closing_soon (0 to 14 days). Opens within this many days gives "opens soon". */
export const OPENS_SOON_DAYS = 14;
/** A window that opened within this many days gives "now open". */
export const NEWLY_OPEN_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from one calendar date to another (both `YYYY-MM-DD`). Mirrors `daysBetween` in app/core/clock.ts, which core does not export. Pure: it reads no clock. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

const ORDER: Record<AlertKind, number> = { closes: 0, opens: 1, open: 2 };

function alertsFor(result: OpportunityResult, today: CalendarDate): DeadlineAlert[] {
  const { timing } = result;
  const make = (kind: AlertKind, days: number | null): DeadlineAlert => ({ id: `${result.opportunity_id}-${kind}`, opportunity_id: result.opportunity_id, kind, days });
  const found: DeadlineAlert[] = [];
  if (timing.state === 'closing_soon' && timing.days_to_close !== null && timing.days_to_close >= 0) found.push(make('closes', timing.days_to_close));
  if (timing.state === 'opens_later' && timing.opens_on) {
    const until = daysBetween(today, timing.opens_on);
    if (until >= 0 && until <= OPENS_SOON_DAYS) found.push(make('opens', null));
  }
  // Rolling and last-cycle rows have no opening date of their own to announce.
  if ((timing.state === 'open_now' || timing.state === 'closing_soon') && timing.opens_on) {
    const since = daysBetween(timing.opens_on, today);
    if (since >= 0 && since <= NEWLY_OPEN_DAYS) found.push(make('open', null));
  }
  return found;
}

/** Every alert for the shown opportunities, closing first, then opening soon, then newly open; ties by opportunity ID. */
export function computeAlerts(evaluation: EvaluationResult, today: CalendarDate): DeadlineAlert[] {
  const shown = new Set(evaluation.shown);
  return evaluation.results
    .filter((result) => shown.has(result.opportunity_id))
    .flatMap((result) => alertsFor(result, today))
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.opportunity_id.localeCompare(b.opportunity_id));
}

export function isRead(state: ProfileState, alert: DeadlineAlert): boolean {
  return (state.alerts_read ?? []).includes(alert.id);
}

export function unreadAlerts(state: ProfileState, alerts: readonly DeadlineAlert[]): DeadlineAlert[] {
  return alerts.filter((alert) => !isRead(state, alert));
}

/** Marks one alert read. Stays in the vault with the profile and is never synced. */
export function markAlertRead(state: ProfileState, alertId: string): ProfileState {
  const read = state.alerts_read ?? [];
  return read.includes(alertId) ? state : { ...state, alerts_read: [...read, alertId] };
}
