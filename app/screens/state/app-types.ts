// The shapes the running app shares with every screen: its services, the open session and everything useApp returns.
import type { Clock, EvaluationResult, PickerData } from '../../core';
import type { LanguageBundle, SlotValues } from '../../providers/language';
import type { OfflineShell } from '../../providers/offline';
import type { PackIndex, PackStore } from '../../providers/packs';
import type { AppStorage, DeviceSettings } from '../../providers/storage';
import type { AskTransport } from '../../providers/ask';
import type { ClipRecorder } from '../../providers/recorder';
import type { SpeechIn } from '../../providers/speech';
import type { TeacherApi } from '../../providers/teacher';
import type { SyncTransport } from '../../providers/sync';
import type { VoiceOut } from '../../providers/voice';
import type { DemoStart } from '../../demo/demo-session';
import type { LoadedPack } from './content';
import type { NameClip } from './name-clip';
import type { ProfileState } from './profile-state';

export interface Services {
  shell: OfflineShell;
  packs: PackStore;
  storage: AppStorage;
  voice: VoiceOut;
  clock: Clock;
  teacher: TeacherApi;
  sync: SyncTransport;
  ask: AskTransport;
  speech: SpeechIn;
  recorder: ClipRecorder;
}

export type SyncOutcome =
  | { status: 'done'; accepted: number; refused: string[]; waiting: number }
  | { status: 'nothing' }
  | { status: 'offline' | 'failed'; waiting: number };

export interface Session {
  profile: PickerData;
  state: ProfileState;
  /** Made a moment ago by sign-up, not opened with a PIN: there is nothing to "welcome back" yet (VOX-1). */
  fresh?: boolean;
}

export type Boot = 'loading' | 'failed' | 'ready';

export interface AppValue {
  services: Services;
  boot: Boot;
  retryBoot(): void;
  index: PackIndex | null;
  settings: DeviceSettings;
  bundle: LanguageBundle | null;
  pack: LoadedPack | null;
  chooseLanguage(language: string): Promise<void>;
  chooseDistrict(district: string): Promise<void>;
  /** A language pack for the family summary, which can differ from the student's (FAM-1). */
  loadFamilyBundle(language: string): Promise<LanguageBundle>;
  /** Starts demo mode, or resets it: the two demo students come back under new profile IDs (DEM-1, DEM-3). */
  startDemoMode(): Promise<DemoStart>;
  leaveDemoMode(): Promise<void>;
  /** Every file this student needs is stored on the phone (CONTRACTS §4.5). */
  packsComplete: boolean;
  /** A language or district choice is still being downloaded and saved, so the phone is not yet "ready offline". */
  choosing: boolean;
  profiles: PickerData[];
  session: Session | null;
  /** Makes the profile on this phone, with no network. `details` are the engine's own fields, so the interview skips them. */
  createProfile(firstName: string, picture: string, pin: string, details?: { birth: string; stage: string }): Promise<void>;
  unlock(profile: PickerData, pin: string): Promise<boolean>;
  lock(): void;
  /** Checks a PIN against the unlocked student's own vault, without opening anything again. For actions that ask for the PIN twice (RIGHTS-1). */
  verifyPin(pin: string): Promise<boolean>;
  /** Sends the unlocked profile's waiting events (SYN-1, CONTRACTS §5.7). Never needed for the core flow. */
  syncNow(): Promise<SyncOutcome>;
  /** Tries one sync when online, then locks. */
  syncAndLock(): Promise<void>;
  update(change: (state: ProfileState, now: string) => ProfileState): Promise<void>;
  /** The student's recorded name, kept as its own encrypted record (PRO-3). Null when there is none. */
  readNameClip(): Promise<NameClip | null>;
  saveNameClip(clip: NameClip): Promise<void>;
  deleteNameClip(): Promise<void>;
  /** The student's photo bytes (a square JPEG or WebP), kept as its own encrypted record, never synced (PROF-1). Null when there is none. */
  readPhoto(): Promise<Uint8Array | null>;
  savePhoto(bytes: Uint8Array): Promise<void>;
  deletePhoto(): Promise<void>;
  /** Changes the first name or picture shown on the picker (plain data) for the unlocked student. */
  updatePicker(change: { first_name?: string; picture?: string }): Promise<void>;
  /** Removes the unlocked student's profile and every record of it from this phone, then locks (RIGHTS-1). */
  deleteProfile(): Promise<void>;
  evaluation: EvaluationResult | null;
  now(): string;
  t(key: string, values?: SlotValues): string;
  say(key: string, values?: SlotValues): void;
}
