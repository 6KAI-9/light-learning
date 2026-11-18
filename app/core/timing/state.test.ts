import { describe, expect, test } from 'vitest';
import { computeTiming } from './state';
import { D, day, fixturePack, timing } from '../testing/fixture-pack';

const window = (id: string, from: number | null, to: number | null) =>
  timing(id, 'announced_window', from === null ? null : day(from), to === null ? null : day(to));

describe('[row 9] timing states from official dates only (TIM-1, §1.6.1)', () => {
  test.each([
    ['a', 'open_now'],
    ['b', 'closing_soon'],
    ['c', 'rolling'],
    ['d', 'opens_later'],
    ['e', 'closed_this_cycle'],
    ['f', 'closed_this_cycle'],
    ['g', 'open_now'],
    ['h', 'opens_later'],
    ['i', 'closed_this_cycle'],
    ['j', 'rolling'],
    ['k', 'open_now'],
    ['l', 'closing_soon'],
    ['m', 'rolling'],
    ['n', 'open_now'],
    ['o', 'open_now'],
  ])('fixture opportunity %s is %s (CONTRACTS §7.2)', (letter, expected) => {
    const o = fixturePack().opportunities.find((x) => x.opportunity_id === `opp_fixture_${letter}`);
    expect(computeTiming(o?.timing_rows ?? [], D).state).toBe(expected);
  });

  test('closing boundaries: day 0 and day 14 are closing soon, day 15 is open', () => {
    expect(computeTiming([window('w', -1, 0)], D)).toMatchObject({ state: 'closing_soon', days_to_close: 0 });
    expect(computeTiming([window('w', -1, 14)], D)).toMatchObject({ state: 'closing_soon', days_to_close: 14 });
    expect(computeTiming([window('w', -1, 15)], D)).toMatchObject({ state: 'open_now', days_to_close: 15 });
  });

  test('a closing date counts through the end of that day; the next day is closed', () => {
    expect(computeTiming([window('w', -9, -1)], D).state).toBe('closed_this_cycle');
  });

  test('a window opening today is open, and one opening tomorrow is later', () => {
    expect(computeTiming([window('w', 0, 40)], D).state).toBe('open_now');
    expect(computeTiming([window('w', 1, 40)], D).state).toBe('opens_later');
  });

  test('blank opening counts as open; blank closing never becomes closing soon', () => {
    expect(computeTiming([window('w', null, 3)], D).state).toBe('closing_soon');
    expect(computeTiming([window('w', -5, null)], D)).toMatchObject({
      state: 'open_now',
      closes_on: null,
      days_to_close: null,
    });
    expect(computeTiming([window('w', 5, null)], D).state).toBe('opens_later');
    expect(computeTiming([window('w', null, -1)], D).state).toBe('closed_this_cycle');
  });

  test('rolling beats listed-open, which beats any window', () => {
    expect(computeTiming([window('w', -1, 3), timing('r', 'rolling')], D).state).toBe('rolling');
    expect(computeTiming([window('w', -1, 3), timing('l', 'listed_open')], D).state).toBe('open_now');
  });

  test('a listed-open row shows when it was checked and its source', () => {
    expect(computeTiming([timing('l', 'listed_open')], D)).toMatchObject({
      checked_on: '2026-11-01',
      source: 'tim_l',
      opens_on: null,
      closes_on: null,
      label_key: 'timing.open_now',
    });
  });

  test('with several windows the earliest deciding date wins', () => {
    expect(computeTiming([window('late', -1, 10), window('soon', -1, 5)], D)).toMatchObject({
      state: 'closing_soon',
      closes_on: day(5),
      source: 'tim_soon',
    });
    expect(computeTiming([window('open', -1, null), window('dated', -1, 40)], D).source).toBe('tim_dated');
    expect(computeTiming([window('none', -1, null), window('none2', -2, null)], D).source).toBe('tim_none');
    expect(computeTiming([window('late', 20, 30), window('early', 10, 15)], D)).toMatchObject({
      state: 'opens_later',
      opens_on: day(10),
      source: 'tim_early',
    });
  });

  test('a closing-soon window takes priority over a longer open one', () => {
    expect(computeTiming([window('long', -1, 60), window('short', -1, 2)], D).state).toBe('closing_soon');
  });
});

describe('[row 9] last cycle is labelled as last cycle and never predicts (TIM-2)', () => {
  test('a last-cycle row alone is closed and never open or upcoming', () => {
    const result = computeTiming([timing('old', 'last_cycle', day(-300), day(-270))], D);
    expect(result).toMatchObject({
      state: 'closed_this_cycle',
      opens_on: null,
      closes_on: null,
      days_to_close: null,
      source: 'tim_old',
      label_key: 'timing.closed_this_cycle',
      last_cycle: { opened_month: '2026-01', closed_month: '2026-02', timing_id: 'tim_old' },
    });
  });

  test('the latest last-cycle row is used, and its closing month may be blank', () => {
    const rows = [timing('older', 'last_cycle', '2024-02-01', '2024-03-01'), timing('newer', 'last_cycle', '2025-02-10')];
    expect(computeTiming(rows, D).last_cycle).toEqual({
      opened_month: '2025-02',
      closed_month: null,
      timing_id: 'tim_newer',
    });
  });

  test('with no last-cycle row, the latest past window stands in', () => {
    const rows = [window('past1', -90, -60), window('past2', null, -30)];
    expect(computeTiming(rows, D).last_cycle).toEqual({
      opened_month: null,
      closed_month: '2026-10',
      timing_id: 'tim_past2',
    });
  });

  test('opens-later keeps last-cycle facts beside the announced window', () => {
    const result = computeTiming([window('next', 30, 60), timing('old', 'last_cycle', day(-300), day(-270))], D);
    expect(result.state).toBe('opens_later');
    expect(result.opens_on).toBe(day(30));
    expect(result.last_cycle?.timing_id).toBe('tim_old');
  });

  test('opens-later with no history has no last_cycle key', () => {
    expect(computeTiming([window('next', 30, 60)], D)).not.toHaveProperty('last_cycle');
  });

  test('open states never carry last-cycle facts', () => {
    const rows = [window('now', -1, 40), timing('old', 'last_cycle', day(-300), day(-270))];
    expect(computeTiming(rows, D)).not.toHaveProperty('last_cycle');
  });
});
