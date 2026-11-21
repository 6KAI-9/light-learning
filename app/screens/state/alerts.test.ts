// Row 56, unit half: which deadline alerts the bell shows. The windows are the second fixture district's, worked by hand against
// the demo date 23 Nov 2026 (tests/e2e/notifications.spec.ts): H closes in 7 days, I opens in 10, C opened 2 days ago, and K closes
// in 5 days but is Not eligible, so it is not shown and has no alert.
import { describe, expect, test } from 'vitest';
import type { EvaluationResult, OpportunityResult, Status, TimingState } from '../../core';
import { computeAlerts, markAlertRead, unreadAlerts } from './alerts';
import { createProfileState } from './profile-state';

const TODAY = '2026-11-23';
const result = (id: string, status: Status, state: TimingState, opens_on: string | null, closes_on: string | null, days_to_close: number | null): OpportunityResult =>
  ({
    opportunity_id: id,
    status,
    timing: { state, opens_on, closes_on, days_to_close, checked_on: null, label_key: `timing.${state}`, source: null },
  }) as OpportunityResult;

const evaluation = (results: OpportunityResult[], shown: string[]): EvaluationResult => ({ results, shown, see_all: [], hidden: [] }) as unknown as EvaluationResult;

const GIRL = evaluation(
  [
    result('a', 'eligible', 'rolling', null, null, null),
    result('c', 'eligible', 'open_now', '2026-11-21', '2027-01-02', 40),
    result('d', 'near', 'open_now', '2026-10-14', '2026-12-23', 30),
    result('e', 'near', 'opens_later', '2027-01-22', '2027-02-21', 90),
    result('h', 'eligible', 'closing_soon', '2026-11-03', '2026-11-30', 7),
    result('i', 'eligible', 'opens_later', '2026-12-03', '2027-01-02', 40),
    result('k', 'not_eligible', 'closing_soon', '2026-11-18', '2026-11-28', 5),
  ],
  ['a', 'c', 'd', 'e', 'h', 'i'],
);

describe('[row 56] deadline alerts', () => {
  test('[row 56] a girl gets exactly H closes in 7 days, I opens, C now open, in that order', () => {
    expect(computeAlerts(GIRL, TODAY).map((alert) => [alert.id, alert.days])).toEqual([
      ['h-closes', 7],
      ['i-opens', null],
      ['c-open', null],
    ]);
  });

  test('[row 56] an opportunity that is not shown has no alert, even when it closes in 5 days', () => {
    expect(computeAlerts(GIRL, TODAY).some((alert) => alert.opportunity_id === 'k')).toBe(false);
  });

  test('[row 56] rolling, long-open and far-future opportunities have none', () => {
    const ids = computeAlerts(GIRL, TODAY).map((alert) => alert.opportunity_id);
    for (const quiet of ['a', 'd', 'e']) expect(ids).not.toContain(quiet);
  });

  test('[row 56] the limits: opens soon at 14 days but not 15; now open at 7 days but not 8; closing soon comes from the engine', () => {
    const edges = evaluation(
      [
        result('o14', 'eligible', 'opens_later', '2026-12-07', '2027-01-01', 39),
        result('o15', 'eligible', 'opens_later', '2026-12-08', '2027-01-01', 40),
        result('n7', 'eligible', 'open_now', '2026-11-16', '2027-01-01', 39),
        result('n8', 'eligible', 'open_now', '2026-11-15', '2027-01-01', 39),
        result('c0', 'eligible', 'closing_soon', '2026-10-01', '2026-11-23', 0),
      ],
      ['o14', 'o15', 'n7', 'n8', 'c0'],
    );
    expect(computeAlerts(edges, TODAY).map((alert) => alert.id)).toEqual(['c0-closes', 'o14-opens', 'n7-open']);
  });

  test('[row 56] a last-cycle row never gives an alert', () => {
    const past = evaluation([result('z', 'eligible', 'closed_this_cycle', null, null, null)], ['z']);
    expect(computeAlerts(past, TODAY)).toEqual([]);
  });

  test('[row 56] opening an alert marks it read, once, and the others stay unread', () => {
    const alerts = computeAlerts(GIRL, TODAY);
    const start = createProfileState('district');
    const read = markAlertRead(markAlertRead(start, 'h-closes'), 'h-closes');
    expect(read.alerts_read).toEqual(['h-closes']);
    expect(unreadAlerts(read, alerts).map((alert) => alert.id)).toEqual(['i-opens', 'c-open']);
    expect(unreadAlerts(start, alerts)).toHaveLength(3);
  });
});
