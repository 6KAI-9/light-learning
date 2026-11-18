import { describe, expect, test } from 'vitest';
import { DEMO_NOW, addYearsToMonth, daysBetween, fixedClock, istDate, monthsBetween } from './clock';

describe('injected clock (TIM-1, DEM-1)', () => {
  test('the demo clock is the contract instant and does not advance', () => {
    const clock = fixedClock(DEMO_NOW);
    expect(DEMO_NOW).toBe('2026-11-23T11:00:00+05:30');
    expect(clock.now()).toBe(DEMO_NOW);
    expect(clock.now()).toBe(DEMO_NOW);
  });

  test('a fixed clock refuses an instant with no offset', () => {
    expect(() => fixedClock('2026-11-23T11:00:00')).toThrow(RangeError);
  });

  test('the calendar date is the IST date, whatever offset the instant uses', () => {
    expect(istDate('2026-11-22T18:29:59Z')).toBe('2026-11-22');
    expect(istDate('2026-11-22T18:30:00Z')).toBe('2026-11-23');
    expect(istDate('2026-11-23T00:00:00+05:30')).toBe('2026-11-23');
    expect(istDate('2026-11-22T23:59:59-08:00')).toBe('2026-11-23');
  });

  test('istDate refuses a malformed instant', () => {
    expect(() => istDate('yesterday')).toThrow(RangeError);
    expect(() => istDate('2026-13-45T00:00:00+05:30')).toThrow(RangeError);
  });

  test('date arithmetic crosses months and leap days', () => {
    expect(daysBetween('2026-11-23', '2026-12-07')).toBe(14);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2026-11-23', '2026-11-22')).toBe(-1);
    expect(monthsBetween('2026-11', '2027-06')).toBe(7);
    expect(addYearsToMonth('2009-06', 18)).toBe('2027-06');
  });
});
