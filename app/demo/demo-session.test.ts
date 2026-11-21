import { describe, expect, test } from 'vitest';
import { unlockProfileVault, type PickerData, type SealedBlock } from '../core';
import type { PackIndex, PackStore } from '../providers/packs';
import type { AppStorage, DeviceSettings } from '../providers/storage';
import type { ProfileState } from '../screens/state/profile-state';
import { endDemo, startDemo } from './demo-session';
import { DEMO_PIN } from './personas';

const files: Record<string, unknown> = {
  'guntur-v1/manifest.json': { content_hash: 'aaa' },
  'lang-en-v1/manifest.json': { content_hash: 'bbb' },
  'guntur-v1/personas.json': {
    personas: [
      { persona_id: 'lakshmi', first_name: 'Lakshmi', is_demo: 'yes', answers: { f_gender: { state: 'answered', value: 'female' } } },
      { persona_id: 'ravi', first_name: 'Ravi', is_demo: 'yes', answers: {} },
      { persona_id: 'other', first_name: 'Other', is_demo: 'no', answers: {} },
    ],
  },
};
const release = {
  data_pack: { pack_id: 'guntur-v1', content_hash: 'aaa' },
  language_packs: [{ pack_id: 'lang-en-v1', content_hash: 'bbb' }],
};
const index: PackIndex = {
  schema_version: 1,
  data_packs: [{ pack_id: 'guntur-v1', district: 'guntur', version: 1, content_hash: 'aaa' }],
  language_packs: [
    { pack_id: 'lang-en-v1', language: 'en', version: 1, native_name: 'English', speech_lang: 'en-IN', name_spoken: 'English', bundled: true, review_status: 'reviewed', data_packs: ['guntur-v1'], content_hash: 'bbb' },
  ],
};

const fakePacks = (overrides: { release?: unknown; files?: Record<string, unknown> } = {}): PackStore => ({
  loadIndex: async () => index,
  ensurePack: async () => ({ packId: '', state: 'ready', doneFiles: 0, totalFiles: 0, downloadedFiles: 0 }),
  readJson: (async (packId: string, path: string) => {
    const merged = { ...files, ...overrides.files };
    const found = merged[`${packId}/${path}`];
    if (!found) throw new Error('missing');
    return found;
  }) as PackStore['readJson'],
  readRelease: async () => ((overrides.release === undefined ? release : overrides.release) as never),
});

function memoryStorage() {
  const profiles = new Map<string, PickerData>();
  const sealed = new Map<string, SealedBlock>();
  let settings: DeviceSettings = { language: 'en', district: 'guntur', demo: false };
  const storage: AppStorage = {
    listProfiles: async () => [...profiles.values()],
    createProfile: async (plain, block) => {
      profiles.set(plain.profile_id, plain);
      sealed.set(plain.profile_id, block);
    },
    readSealed: async (id) => sealed.get(id) ?? null,
    saveSealed: async (id, block) => void sealed.set(id, block),
    readNameClip: async () => null,
    saveNameClip: async () => undefined,
    deleteNameClip: async () => undefined,
    readPhoto: async () => null,
    savePhoto: async () => undefined,
    deletePhoto: async () => undefined,
    updatePicker: async (plain) => void profiles.set(plain.profile_id, plain),
    deleteProfile: async (id) => {
      profiles.delete(id);
      sealed.delete(id);
    },
    markUsed: async () => undefined,
    readSettings: async () => settings,
    saveSettings: async (next) => void (settings = next),
    clearProfiles: async () => {
      profiles.clear();
      sealed.clear();
    },
  };
  return { storage, profiles, sealed, get settings() { return settings; } };
}

const run = (packs: PackStore, store: ReturnType<typeof memoryStorage>, ids: string[]) =>
  startDemo({ packs, storage: store.storage, index, settings: store.settings, now: '2026-11-23T11:00:00+05:30', newId: () => ids.shift() ?? 'x' });

describe('demo mode start and reset (DEM-1, DEM-3)', () => {
  test('[row 27] starts on the frozen release: two students with the demo PIN, flag on', async () => {
    const store = memoryStorage();
    const result = await run(fakePacks(), store, ['p1', 'p2']);
    expect(result.ok).toBe(true);
    expect([...store.profiles.values()].map((p) => p.first_name)).toEqual(['Lakshmi', 'Ravi']);
    expect(store.settings.demo).toBe(true);
    const opened = await unlockProfileVault<ProfileState>(DEMO_PIN, store.sealed.get('p1')!);
    expect(opened.ok && opened.state.input.answers.f_gender).toEqual({ state: 'answered', value: 'female' });
  }, 30000);

  test('[row 27] reset removes everything and gives new profile IDs', async () => {
    const store = memoryStorage();
    await run(fakePacks(), store, ['p1', 'p2']);
    await store.storage.createProfile({ profile_id: 'real', first_name: 'Real', picture: 'a', last_used_at: '' }, store.sealed.get('p1')!);
    await run(fakePacks(), store, ['n1', 'n2']);
    expect([...store.profiles.keys()]).toEqual(['n1', 'n2']);
  }, 30000);

  test('[row 27] refuses a fixture release and changes nothing', async () => {
    const store = memoryStorage();
    const result = await run(fakePacks({ release: { ...release, fixture: true } }), store, ['p1', 'p2']);
    expect(result.ok).toBe(false);
    expect(store.profiles.size).toBe(0);
    expect(store.settings.demo).toBe(false);
  });

  test('[row 27] refuses a pack that is not the release, and a missing release', async () => {
    const store = memoryStorage();
    const changed = await run(fakePacks({ files: { 'guntur-v1/manifest.json': { content_hash: 'zzz' } } }), store, []);
    expect(changed.ok === false && changed.problems).toContainEqual({ kind: 'not_the_release', pack_id: 'guntur-v1' });
    const none = await run(fakePacks({ release: null }), store, []);
    expect(none.ok).toBe(false);
  });

  test('[row 27] refuses a placeholder pack', async () => {
    const store = memoryStorage();
    const result = await run(fakePacks({ files: { 'lang-en-v1/manifest.json': { content_hash: 'bbb', has_placeholders: true } } }), store, []);
    expect(result.ok === false && result.problems).toContainEqual({ kind: 'placeholder', pack_id: 'lang-en-v1' });
  });

  test('[row 27] leaving demo mode removes the students and turns the flag off', async () => {
    const store = memoryStorage();
    await run(fakePacks(), store, ['p1', 'p2']);
    await endDemo(store.storage, store.settings);
    expect(store.profiles.size).toBe(0);
    expect(store.settings.demo).toBe(false);
  }, 30000);

  test('[DEM-1] a successful start returns the release pack entry, so the screens load it and not a newer one', async () => {
    const store = memoryStorage();
    const newer: PackIndex = {
      ...index,
      data_packs: [{ pack_id: 'guntur-v2', district: 'guntur', version: 2, content_hash: 'ccc' }, ...index.data_packs],
    };
    const result = await startDemo({ packs: fakePacks(), storage: store.storage, index: newer, settings: store.settings, now: '2026-11-23T11:00:00+05:30', newId: () => 'id' });
    expect(result.ok && result.entry.pack_id).toBe('guntur-v1');
  }, 30000);
});
