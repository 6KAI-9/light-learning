// The running app: services chosen at the root, the loaded packs, and the unlocked profile.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  createProfileVault,
  evaluateOpportunities,
  fixedClock,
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
import type { TeacherApi } from '../../providers/teacher';
import type { VoiceOut } from '../../providers/voice';
import { endDemo, startDemo, type DemoStart } from '../../demo/demo-session';
import { loadBundle, prefetchBundledLanguages, loadDataPack, stopBackgroundFetches, type LoadedPack } from './content';
import { createProfileState, type ProfileState } from './profile-state';

export interface Services {
  shell: OfflineShell;
  packs: PackStore;
  storage: AppStorage;
  voice: VoiceOut;
  clock: Clock;
  teacher: TeacherApi;
}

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
  update(change: (state: ProfileState, now: string) => ProfileState): Promise<void>;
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

export function AppProvider({ services, children }: { services: Services; children: ReactNode }) {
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
      const entry = loaded.data_packs.find((candidate) => candidate.district === district);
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
      } catch {
        if (active) setBoot('failed');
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
      setSettings({ ...settings, demo: true });
      setProfiles(await storage.listProfiles());
    }
    return result;
  }, [index, pack, packs, services.clock, settings, storage, voice]);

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
    update,
    evaluation,
    now: () => clock.now(),
    t: (key, values) => bundle?.text(key, values) ?? '',
    say: (key, values) => {
      if (bundle) voice.say(bundle.spoken(key, values));
    },
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
