// The teacher's "Last active" time. Expected strings are worked by hand from the timestamps written in them.
import { describe, expect, test } from 'vitest';
import { formatWhen } from './format-time';

describe('formatWhen', () => {
  test('writes the day, month and 12-hour time as given, in the timestamp\'s own offset', () => {
    expect(formatWhen('2026-11-22T18:20:00+05:30')).toBe('22 Nov, 6:20 pm');
    expect(formatWhen('2026-11-15T11:00:00+05:30')).toBe('15 Nov, 11:00 am');
  });

  test('midnight is 12 am and noon is 12 pm', () => {
    expect(formatWhen('2026-01-05T00:05:00+05:30')).toBe('5 Jan, 12:05 am');
    expect(formatWhen('2026-12-31T12:00:00+05:30')).toBe('31 Dec, 12:00 pm');
  });

  test('the same wall time in another offset is not shifted into the phone\'s zone', () => {
    expect(formatWhen('2026-11-22T18:20:00Z')).toBe('22 Nov, 6:20 pm');
  });

  test('a value that is not a timestamp comes back unchanged', () => {
    expect(formatWhen('yesterday')).toBe('yesterday');
    expect(formatWhen('2026-13-01T10:00:00+05:30')).toBe('2026-13-01T10:00:00+05:30');
    expect(formatWhen('2026-11-22T25:00:00+05:30')).toBe('2026-11-22T25:00:00+05:30');
  });
});
