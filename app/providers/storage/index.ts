// Storage on the phone (PRO-1, PRO-2, APP-2). Only picker data is readable here; everything
// else about a student arrives already sealed by app/core's vault.
import type { PickerData, SealedBlock } from '../../core';

export interface DeviceSettings {
  language: string | null;
  district: string | null;
  /** Demo mode is on: the clock is fixed and the two demo students are on the phone (DEM-1). */
  demo: boolean;
}

export interface AppStorage {
  listProfiles(): Promise<PickerData[]>;
  createProfile(plain: PickerData, sealed: SealedBlock): Promise<void>;
  readSealed(profileId: string): Promise<SealedBlock | null>;
  /** Resolves only after the write is committed, so a saved answer survives a kill. */
  saveSealed(profileId: string, sealed: SealedBlock): Promise<void>;
  markUsed(profileId: string, at: string): Promise<void>;
  /** The student's recorded name: its own sealed record, apart from the main state block (PRO-2, PRO-3). */
  readNameClip(profileId: string): Promise<SealedBlock | null>;
  saveNameClip(profileId: string, sealed: SealedBlock): Promise<void>;
  deleteNameClip(profileId: string): Promise<void>;
  /** The student's photo (PROF-1, ADR-0040): its own sealed record, apart from the main state. Never on the picker. */
  readPhoto(profileId: string): Promise<SealedBlock | null>;
  savePhoto(profileId: string, sealed: SealedBlock): Promise<void>;
  deletePhoto(profileId: string): Promise<void>;
  /** Rewrites the picker's plain data (first name, picture) after an edit. */
  updatePicker(plain: PickerData): Promise<void>;
  /** Removes one profile and every record of it: plain data, state, name clip and photo (RIGHTS-1). */
  deleteProfile(profileId: string): Promise<void>;
  readSettings(): Promise<DeviceSettings>;
  saveSettings(settings: DeviceSettings): Promise<void>;
  /** Removes every profile and its sealed state, and nothing else. The demo reset uses it (CONTRACTS §6.7). */
  clearProfiles(): Promise<void>;
}
