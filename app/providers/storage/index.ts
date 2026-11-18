// Storage on the phone (PRO-1, PRO-2, APP-2). Only picker data is readable here; everything
// else about a student arrives already sealed by app/core's vault.
import type { PickerData, SealedBlock } from '../../core';

export interface DeviceSettings {
  language: string | null;
  district: string | null;
}

export interface AppStorage {
  listProfiles(): Promise<PickerData[]>;
  createProfile(plain: PickerData, sealed: SealedBlock): Promise<void>;
  readSealed(profileId: string): Promise<SealedBlock | null>;
  /** Resolves only after the write is committed, so a saved answer survives a kill. */
  saveSealed(profileId: string, sealed: SealedBlock): Promise<void>;
  markUsed(profileId: string, at: string): Promise<void>;
  readSettings(): Promise<DeviceSettings>;
  saveSettings(settings: DeviceSettings): Promise<void>;
}
