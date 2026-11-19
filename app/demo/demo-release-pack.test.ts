import { describe, expect, test } from 'vitest';
import type { PackIndex, PackStore } from '../providers/packs';
import { checkDemo } from './demo-session';

const entry = (v: number) => ({ pack_id: `guntur-v${v}`, district: 'guntur', version: v, content_hash: `h${v}` });
const index = (entries: ReturnType<typeof entry>[]): PackIndex => ({
  schema_version: 1,
  data_packs: entries,
  language_packs: [],
});
const store = (releasePack: string | null): PackStore =>
  ({
    readRelease: async () => (releasePack ? { data_pack: { pack_id: releasePack, content_hash: `h${releasePack.slice(-1)}` }, language_packs: [] } : null),
    readJson: (async (packId: string) => ({ content_hash: `h${packId.slice(-1)}` })) as PackStore['readJson'],
  }) as unknown as PackStore;

describe('demo mode uses the release pack (DEM-1)', () => {
  test('[DEM-1] v1 and v2 listed, release names v1 gives v1', async () => {
    const r = await checkDemo(store('guntur-v1'), index([entry(2), entry(1)]), 'guntur');
    expect(r.entry?.pack_id).toBe('guntur-v1');
    expect(r.problems).toEqual([]);
  });
  test('[DEM-1] v1 and v2 listed, release names v2 gives v2', async () => {
    const r = await checkDemo(store('guntur-v2'), index([entry(1), entry(2)]), 'guntur');
    expect(r.entry?.pack_id).toBe('guntur-v2');
  });
  test('[DEM-1] release pack absent from the index is refused', async () => {
    const r = await checkDemo(store('guntur-v3'), index([entry(1), entry(2)]), 'guntur');
    expect(r.entry).toBeUndefined();
    expect('reason' in r && r.reason).toBe('not_on_phone');
  });
  test('[DEM-1] no release is refused', async () => {
    const r = await checkDemo(store(null), index([entry(1)]), 'guntur');
    expect(r.entry).toBeUndefined();
    expect(r.problems.length).toBeGreaterThan(0);
  });
});
