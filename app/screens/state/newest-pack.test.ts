import { describe, expect, test } from 'vitest';
import type { DataPackEntry } from '../../providers/packs';
import { newestPackFor, regionChoices } from './newest-pack';

const entry = (district: string, version: number): DataPackEntry =>
  ({ pack_id: `${district}-v${version}`, district, version }) as unknown as DataPackEntry;

describe('newest data pack per district (ADR-0031)', () => {
  test('[APP-1] picks the highest version for the district, v1 listed first', () => {
    expect(newestPackFor([entry('guntur', 1), entry('guntur', 2)], 'guntur')?.pack_id).toBe('guntur-v2');
  });
  test('[APP-1] picks the highest version for the district, v2 listed first', () => {
    expect(newestPackFor([entry('guntur', 2), entry('guntur', 1)], 'guntur')?.pack_id).toBe('guntur-v2');
  });
  test('[APP-1] compares versions as numbers, so v10 beats v9', () => {
    expect(newestPackFor([entry('guntur', 9), entry('guntur', 10)], 'guntur')?.pack_id).toBe('guntur-v10');
  });
  test('[APP-1] another district\'s higher version is ignored', () => {
    expect(newestPackFor([entry('guntur', 1), entry('krishna', 5)], 'guntur')?.pack_id).toBe('guntur-v1');
  });
  test('[APP-1] no pack for the district gives undefined', () => {
    expect(newestPackFor([entry('krishna', 5)], 'guntur')).toBeUndefined();
  });
  test('[APP-1] two Guntur entries give one region row, the newest', () => {
    const rows = regionChoices([entry('guntur', 1), entry('krishna', 1), entry('guntur', 2)]);
    expect(rows.map((r) => r.pack_id)).toEqual(['guntur-v2', 'krishna-v1']);
  });
});
