// The running app: services chosen at the root, the loaded packs, and the unlocked profile.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  createProfileVault,
  evaluateOpportunities,
  fixedClock,
  openNameClip,
  sealNameClip,
  sealProfileState,
  unlockProfileVault,
  type Clock,
  type EvaluationResult,
  type PickerData,
  type VaultSession,
} from '../../core';
import type { LanguageBundle, SlotValues } from '../../providers/language';
import type { OfflineShell } from '../../providers/offline';
import type { PackIndex, PackStore } from '../../providers/packs';
import type { AppStorage, DeviceSettings } from '../../providers/storage';
import type { AskTransport } from '../../providers/ask';
import type { ClipRecorder } from '../../providers/recorder';
import type { SpeechIn } from '../../providers/speech';
import type { TeacherApi } from '../../providers/teacher';
import { MAX_EVENTS_PER_REQUEST, SyncError, type SyncTransport } from '../../providers/sync';
import type { VoiceOut } from '../../providers/voice';
import { endDemo, startDemo, type DemoStart } from '../../demo/demo-session';
import { loadBundle, prefetchBundledLanguages, loadDataPack, stopBackgroundFetches, type LoadedPack } from './content';
import { consentLevel } from './consent';
import { newestPackFor } from './newest-pack';
import { packNameClip, unpackNameClip, type NameClip } from './name-clip';
import { createProfileState, type ProfileState } from './profile-state';
import { applySyncResults, prepareOutbox, sendableEvents } from './sync';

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
}

type Boot = 'loading' | 'failed' | 'ready';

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
  profiles: PickerData[];
  session: Session | null;
  createProfile(firstName: string, picture: string, pin: string): Promise<void>;
  unlock(profile: PickerData, pin: string): Promise<boolean>;
  lock(): void;
  /** Sends the unlocked profile's waiting events (SYN-1, CONTRACTS §5.7). Never needed for the core flow. */
  syncNow(): Promise<SyncOutcome>;
  /** Tries one sync when online, then locks. */
  syncAndLock(): Promise<void>;
  update(change: (state: ProfileState, now: string) => ProfileState): Promise<void>;
  /** The student's recorded name, kept as its own encrypted record (PRO-3). Null when there is none. */
  readNameClip(): Promise<NameClip | null>;
  saveNameClip(clip: NameClip): Promise<void>;
  deleteNameClip(): Promise<void>;
  evaluation: EvaluationResult | null;
  now(): string;
  t(key: string, values?: SlotValues): string;
  say(key: string, values?: SlotValues): void;
}

const AppContext = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

/** For parts of the shell that also appear on screens outside the student app (teacher, device check). */
export function useAppOptional(): AppValue | null {
  return useContext(AppContext);
}

export function AppProvider({
  services,
  onBootError,
  children,
}: {
  services: Services;
  /** Start-up failed: the error goes to the local log (DEM-3, row 28). */
  onBootError?: (error: unknown) => void;
  children: ReactNode;
}) {
  const { packs, storage, voice } = services;
  const [boot, setBoot] = useState<Boot>('loading');
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState<PackIndex | null>(null);
  const [settings, setSettings] = useState<DeviceSettings>({ language: null, district: null, demo: false });
  const [bundle, setBundle] = useState<LanguageBundle | null>(null);
  const [pack, setPack] = useState<LoadedPack | null>(null);
  const [packStates, setPackStates] = useState<Record<string, boolean>>({});
  const [profiles, setProfiles] = useState<PickerData[]>([]);
  const [session, setSession] = useState<Session | null>(null);
  const vault = useRef<VaultSession | null>(null);
  const current = useRef<Session | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => stopBackgroundFetches, []);

  // Screen readers and the browser's own translation need the page language (WCAG 3.1.1).
  useEffect(() => {
    document.documentElement.lang = settings.language ?? 'en';
  }, [settings.language]);

  const track = useCallback((packId: string, complete: boolean) => {
    setPackStates((states) => ({ ...states, [packId]: complete }));
  }, []);

  const openDistrict = useCallback(
    async (loaded: PackIndex, district: string) => {
      const entry = newestPackFor(loaded.data_packs, district);
      if (!entry) throw new Error(`no pack for district ${district}`);
      setPack(await loadDataPack(packs, entry, track));
    },
    [packs, track],
  );

  useEffect(() => {
    let active = true;
    setBoot('loading');
    void (async () => {
      try {
        const [loaded, saved, people] = await Promise.all([packs.loadIndex(), storage.readSettings(), storage.listProfiles()]);
        const nextBundle = saved.language ? await loadBundle(packs, loaded, saved.language, saved.district, track) : null;
        if (saved.district) await openDistrict(loaded, saved.district);
        if (!active) return;
        setIndex(loaded);
        setSettings(saved);
        setBundle(nextBundle);
        setProfiles(people);
        setBoot('ready');
        if (saved.language) void prefetchBundledLanguages(packs, loaded);
      } catch (failure) {
        if (active) {
          onBootError?.(failure);
          setBoot('failed');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [attempt, openDistrict, packs, storage, track]);

  const clock = useMemo(
    () => ((pack?.manifest.fixture || settings.demo) && pack?.manifest.demo_clock ? fixedClock(pack.manifest.demo_clock) : services.clock),
    [pack, services.clock, settings.demo],
  );

  const chooseLanguage = useCallback(
    async (language: string) => {
      if (!index) return;
      setBundle(await loadBundle(packs, index, language, settings.district, track));
      const next = { ...settings, language };
      setSettings(next);
      await storage.saveSettings(next);
      void prefetchBundledLanguages(packs, index);
    },
    [index, packs, settings, storage, track],
  );

  const loadFamilyBundle = useCallback(
    async (language: string) => {
      if (!index) throw new Error('packs are not loaded');
      return loadBundle(packs, index, language, settings.district, () => undefined);
    },
    [index, packs, settings.district],
  );

  const startDemoMode = useCallback(async () => {
    if (!index) return { ok: false, problems: [], reason: 'not_on_phone' } satisfies DemoStart;
    vault.current = null;
    current.current = null;
    setSession(null);
    voice.stop();
    const result = await startDemo({
      packs,
      storage,
      index,
      settings,
      now: pack?.manifest.demo_clock ?? services.clock.now(),
    });
    if (result.ok) {
      // Demo runs on the release pack only, never a newer unverified one (DEM-1).
      setPack(await loadDataPack(packs, result.entry, track));
      setSettings({ ...settings, demo: true });
      setProfiles(await storage.listProfiles());
    }
    return result;
  }, [index, pack, packs, services.clock, settings, storage, track, voice]);

  const leaveDemoMode = useCallback(async () => {
    vault.current = null;
    current.current = null;
    setSession(null);
    await endDemo(storage, settings);
    setSettings({ ...settings, demo: false });
    setProfiles(await storage.listProfiles());
  }, [settings, storage]);

  const chooseDistrict = useCallback(
    async (district: string) => {
      if (!index || !settings.language) return;
      await openDistrict(index, district);
      setBundle(await loadBundle(packs, index, settings.language, district, track));
      const next = { ...settings, district };
      setSettings(next);
      await storage.saveSettings(next);
      void prefetchBundledLanguages(packs, index);
    },
    [index, openDistrict, packs, settings, storage, track],
  );

  const begin = useCallback((profile: PickerData, state: ProfileState, key: VaultSession) => {
    vault.current = key;
    const next = { profile, state };
    current.current = next;
    setSession(next);
  }, []);

  const createProfile = useCallback(
    async (firstName: string, picture: string, pin: string) => {
      if (!settings.district) throw new Error('choose a district first');
      const plain: PickerData = {
        profile_id: crypto.randomUUID(),
        first_name: firstName,
        picture,
        last_used_at: clock.now(),
      };
      const state = createProfileState(settings.district);
      const created = await createProfileVault(pin, plain, state);
      await storage.createProfile(plain, created.sealed);
      setProfiles(await storage.listProfiles());
      begin(plain, state, created.session);
    },
    [begin, clock, settings.district, storage],
  );

  const unlock = useCallback(
    async (profile: PickerData, pin: string) => {
      const sealed = await storage.readSealed(profile.profile_id);
      if (!sealed) return false;
      const result = await unlockProfileVault<ProfileState>(pin, sealed);
      if (!result.ok) return false;
      await storage.markUsed(profile.profile_id, clock.now());
      begin(profile, result.state, result.session);
      return true;
    },
    [begin, clock, storage],
  );

  const lock = useCallback(() => {
    vault.current = null;
    current.current = null;
    setSession(null);
    voice.stop();
  }, [voice]);

  const update = useCallback<AppValue['update']>(
    (change) => {
      const active = current.current;
      const key = vault.current;
      if (!active || !key) return Promise.resolve();
      const state = change(active.state, clock.now());
      const next = { ...active, state };
      current.current = next;
      setSession(next);
      // Writes run in order, and the caller waits, so a saved answer survives a kill (APP-2).
      const write = saving.current.then(async () => {
        await storage.saveSealed(key.profile_id, await sealProfileState(key, state));
      });
      saving.current = write.catch(() => undefined);
      return write;
    },
    [clock, storage],
  );

  const readNameClip = useCallback(async (): Promise<NameClip | null> => {
    const key = vault.current;
    if (!key) return null;
    const record = await storage.readNameClip(key.profile_id);
    const packed = record ? await openNameClip(key, record) : null;
    return packed ? unpackNameClip(packed) : null;
  }, [storage]);

  const saveNameClip = useCallback(
    async (clip: NameClip) => {
      const key = vault.current;
      if (key) await storage.saveNameClip(key.profile_id, await sealNameClip(key, packNameClip(clip)));
    },
    [storage],
  );

  const deleteNameClip = useCallback(async () => {
    const key = vault.current;
    if (key) await storage.deleteNameClip(key.profile_id);
  }, [storage]);

  const syncing = useRef(false);
  const syncNow = useCallback(async (): Promise<SyncOutcome> => {
    const active = current.current;
    if (!active || !pack || syncing.current) return { status: 'nothing' };
    syncing.current = true;
    try {
      const level = consentLevel(active.state);
      const who = { profile_id: active.profile.profile_id };
      const evaluated = evaluateOpportunities(active.state.input, pack, clock.now());
      await update((state, now) => prepareOutbox(state, who, evaluated, level, pack, now, () => crypto.randomUUID()));
      let accepted = 0;
      const refused: string[] = [];
      for (;;) {
        const ready = current.current;
        if (!ready) return { status: 'nothing' };
        const batch = sendableEvents(ready.state, level, pack).slice(0, MAX_EVENTS_PER_REQUEST);
        if (batch.length === 0) return accepted + refused.length === 0 ? { status: 'nothing' } : { status: 'done', accepted, refused, waiting: 0 };
        let results;
        try {
          results = await services.sync.send(who.profile_id, batch);
        } catch (failure) {
          return { status: failure instanceof SyncError ? failure.kind : 'failed', waiting: (ready.state.outbox ?? []).length };
        }
        let outcome: ReturnType<typeof applySyncResults> | null = null;
        await update((state, now) => {
          outcome = applySyncResults(state, results, now);
          return outcome.state;
        });
        const applied = outcome as ReturnType<typeof applySyncResults> | null;
        accepted += applied?.accepted ?? 0;
        refused.push(...(applied?.refused ?? []));
        // A batch that changed nothing would repeat for ever, so stop and report what is still waiting.
        if (!applied || applied.accepted + applied.refused.length === 0) {
          return { status: 'done', accepted, refused, waiting: applied?.waiting ?? 0 };
        }
      }
    } finally {
      syncing.current = false;
    }
  }, [clock, pack, services.sync, update]);

  const syncAndLock = useCallback(async () => {
    if (navigator.onLine) await syncNow().catch(() => undefined);
    lock();
  }, [lock, syncNow]);

  // Connection returns while a profile is open: send what is waiting (§5.7).
  useEffect(() => {
    const onOnline = () => void syncNow();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [syncNow]);

  const evaluation = useMemo(
    () => (session && pack ? evaluateOpportunities(session.state.input, pack, clock.now()) : null),
    [clock, pack, session],
  );

  const value: AppValue = {
    services,
    boot,
    retryBoot: () => setAttempt((count) => count + 1),
    index,
    settings,
    bundle,
    pack,
    packsComplete: pack !== null && bundle !== null && Object.values(packStates).every(Boolean),
    chooseLanguage,
    chooseDistrict,
    loadFamilyBundle,
    startDemoMode,
    leaveDemoMode,
    profiles,
    session,
    createProfile,
    unlock,
    lock,
    syncNow,
    syncAndLock,
    update,
    readNameClip,
    saveNameClip,
    deleteNameClip,
    evaluation,
    now: () => clock.now(),
    t: (key, values) => bundle?.text(key, values) ?? '',
    say: (key, values) => {
      if (bundle) voice.say(bundle.spoken(key, values));
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
