import { describe, expect, test } from 'vitest';
import { countByType, isDismissed, nearestDeadline } from './notice';
import type { LoadedPack, OpportunityRecord } from './content';

function opportunity(id: string, rows: { kind: string; opens?: string; closes?: string }[]): OpportunityRecord {
  return {
    opportunity_id: id,
    name_key: `opp.${id}.name`,
    name_en: `Name ${id}`,
    sensitive: false,
    needs_relocation: false,
    conditions: [],
    documents: [],
    pathway_steps: [],
    timing_rows: rows.map((row, index) => ({
      timing_id: `${id}_t${index}`,
      timing_kind: row.kind,
      opens_on: row.opens ?? null,
      closes_on: row.closes ?? null,
      source: { date_checked: '2026-11-01' },
    })),
  } as unknown as OpportunityRecord;
}

const pack = (items: OpportunityRecord[]): LoadedPack =>
  ({ manifest: { pack_id: 'p', content_hash: 'h' }, opportunities: items, questions: [] }) as unknown as LoadedPack;

describe('nearestDeadline (UI-2)', () => {
  const items = [
    opportunity('far', [{ kind: 'announced_window', opens: '2026-11-01', closes: '2026-12-20' }]),
    opportunity('near', [{ kind: 'announced_window', opens: '2026-11-01', closes: '2026-12-01' }]),
    opportunity('closed', [{ kind: 'announced_window', opens: '2026-09-01', closes: '2026-10-01' }]),
    opportunity('later', [{ kind: 'announced_window', opens: '2026-12-10', closes: '2026-11-30' }]),
    opportunity('rolling', [{ kind: 'rolling' }]),
  ];

  test('[row 42] picks the open window that closes first, from the engine timing', () => {
    expect(nearestDeadline(pack(items), '2026-11-20T10:00:00+05:30')?.opportunity.opportunity_id).toBe('near');
  });

  test('[row 42] a window closing today still counts; one that closed yesterday does not', () => {
    const today = [opportunity('today', [{ kind: 'announced_window', opens: '2026-11-01', closes: '2026-11-23' }])];
    expect(nearestDeadline(pack(today), '2026-11-23T11:00:00+05:30')?.closesOn).toBe('2026-11-23');
    expect(nearestDeadline(pack(today), '2026-11-24T11:00:00+05:30')).toBeNull();
  });

  test('[row 42] no dated open window means no notice', () => {
    expect(nearestDeadline(pack([items[2] as OpportunityRecord, items[4] as OpportunityRecord]), '2026-11-20T10:00:00+05:30')).toBeNull();
  });
});

describe('dismissal (UI-2)', () => {
  test('[row 42] a dismissed notice stays hidden while a different notice still shows', () => {
    const dismissed = 'opp_a@2026-11-23';
    expect(isDismissed({ id: 'opp_a@2026-11-23' }, dismissed)).toBe(true);
    expect(isDismissed({ id: 'opp_b@2026-11-28' }, dismissed)).toBe(false);
    expect(isDismissed({ id: 'opp_a@2026-12-01' }, dismissed)).toBe(false);
    expect(isDismissed({ id: 'opp_a@2026-11-23' }, null)).toBe(false);
  });
});

describe('countByType (UI-2 category bar)', () => {
  test('[row 42] counts opportunities per type and shows nothing for a type the pack lacks', () => {
    const typed = (id: string, type?: string) => ({ ...opportunity(id, []), type }) as OpportunityRecord;
    const counts = countByType([pack([typed('a', 'scholarship'), typed('b', 'scholarship'), typed('c', 'entrance_exam'), typed('d')])]);
    expect(counts).toEqual({ scholarship: 2, entrance_exam: 1 });
    expect(counts.apprenticeship).toBeUndefined();
  });
});
