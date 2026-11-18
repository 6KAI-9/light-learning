// The injected clock and IST calendar arithmetic (§0, TIM-1, DEM-1, ADR-0009).
// Nothing here reads the system time: every function works from a value passed in.
import type { CalendarDate, Instant } from './types';

export const DEMO_NOW: Instant = '2026-11-23T11:00:00+05:30';

export interface Clock {
  now(): Instant;
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** Milliseconds since the epoch. An instant with no offset is refused: it would depend on the device's zone. */
export function instantMs(instant: Instant): number {
  const ms = INSTANT.test(instant) ? Date.parse(instant) : Number.NaN;
  if (Number.isNaN(ms)) throw new RangeError('Not an ISO 8601 instant with an offset.');
  return ms;
}

export function fixedClock(instant: Instant): Clock {
  instantMs(instant);
  return { now: () => instant };
}

export function istDate(instant: Instant): CalendarDate {
  return new Date(instantMs(instant) + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function monthNumber(month: string): number {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}

export function monthsBetween(from: string, to: string): number {
  return monthNumber(to) - monthNumber(from);
}

export function addMonths(month: string, count: number): string {
  const total = monthNumber(month) + count;
  const year = Math.floor(total / 12);
  return `${String(year).padStart(4, '0')}-${String(total - year * 12 + 1).padStart(2, '0')}`;
}

export function addYearsToMonth(month: string, years: number): string {
  return addMonths(month, years * 12);
}
