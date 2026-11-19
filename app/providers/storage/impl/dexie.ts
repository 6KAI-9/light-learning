// IndexedDB storage through Dexie, with numbered migrations (ROADMAP §6).
import Dexie, { type Table } from 'dexie';
import type { PickerData, SealedBlock } from '../../../core';
import type { AppStorage, DeviceSettings } from '../index';

interface VaultRow {
  profile_id: string;
  sealed: SealedBlock;
}

interface SettingsRow extends DeviceSettings {
  id: 'device';
}

class LightLearningDb extends Dexie {
  profiles!: Table<PickerData, string>;
  vaults!: Table<VaultRow, string>;
  settings!: Table<SettingsRow, string>;
  nameClips!: Table<VaultRow, string>;

  constructor() {
    super('light-learning');
    this.version(1).stores({ profiles: 'profile_id', vaults: 'profile_id', settings: 'id' });
    this.version(2).stores({ nameClips: 'profile_id' });
  }
}

export function createDexieStorage(): AppStorage {
  const db = new LightLearningDb();
  return {
    listProfiles: () => db.profiles.toArray(),
    createProfile: (plain, sealed) =>
      db.transaction('rw', db.profiles, db.vaults, async () => {
        await db.profiles.put(plain);
        await db.vaults.put({ profile_id: plain.profile_id, sealed });
      }),
    readSealed: async (profileId) => (await db.vaults.get(profileId))?.sealed ?? null,
    saveSealed: async (profileId, sealed) => {
      await db.vaults.put({ profile_id: profileId, sealed });
    },
    markUsed: async (profileId, at) => {
      await db.profiles.update(profileId, { last_used_at: at });
    },
    readNameClip: async (profileId) => (await db.nameClips.get(profileId))?.sealed ?? null,
    saveNameClip: async (profileId, sealed) => {
      await db.nameClips.put({ profile_id: profileId, sealed });
    },
    deleteNameClip: async (profileId) => {
      await db.nameClips.delete(profileId);
    },
    readSettings: async () => {
      const row = await db.settings.get('device');
      return { language: row?.language ?? null, district: row?.district ?? null, demo: row?.demo ?? false };
    },
    saveSettings: async (settings) => {
      await db.settings.put({ id: 'device', ...settings });
    },
    clearProfiles: () =>
      db.transaction('rw', db.profiles, db.vaults, db.nameClips, async () => {
        await db.profiles.clear();
        await db.vaults.clear();
        await db.nameClips.clear();
      }),
  };
}
