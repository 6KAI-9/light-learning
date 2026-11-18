import { describe, expect, test } from 'vitest';
import { whereLine } from './content';

const record = { opportunity_id: 'opp_a', where_text_en: 'Ward office' };

describe('whereLine', () => {
  test('[row 8] uses the opp.<id>.where item when a pack has it', () => {
    const line = whereLine({ has: (key) => key === 'opp.opp_a.where' }, record);
    expect(line).toEqual({ key: 'opp.opp_a.where', hasItem: true, fallbackText: 'Ward office' });
  });
  test('[row 8] falls back to the English source when no pack has the item', () => {
    expect(whereLine({ has: () => false }, record).hasItem).toBe(false);
    expect(whereLine(null, record).hasItem).toBe(false);
  });
});
