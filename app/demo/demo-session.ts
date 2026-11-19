// Starting and resetting demo mode (DEM-1, DEM-3, CONTRACTS §6.7): check the packs against the frozen
// release, replace every profile with the two demo students under new IDs, and turn the flag on.
import { createProfileVault, type PickerData } from '../core';
import type { DataPackEntry, PackIndex, PackStore } from '../providers/packs';
import type { AppStorage, DeviceSettings } from '../providers/storage';
import { checkDemoStart, type DemoProblem, type PackFacts } from './demo-check';
import { DEMO_PIN, demoStudents, type PackPersona } from './personas';

export type DemoStart = { ok: true; profiles: PickerData[]; entry: DataPackEntry } | { ok: false; problems: DemoProblem[]; reason?: 'no_demo_students' | 'not_on_phone' };

interface PackManifestFacts {
  content_hash: string;
  has_placeholders?: boolean;
  fixture?: boolean;
}

async function factsOf(packs: PackStore, packId: string, fixture: boolean | undefined): Promise<PackFacts> {
  const manifest = await packs.readJson<PackManifestFacts>(packId, 'manifest.json');
  return {
    pack_id: packId,
    content_hash: manifest.content_hash,
    has_placeholders: manifest.has_placeholders === true,
    fixture: manifest.fixture === true || fixture === true,
  };
}

/** Everything demo mode needs, or the reasons it must refuse. Changes nothing on the phone.
 * Uses exactly the data pack named in release.json, never a district lookup (DEM-1, ADR-0031). */
export async function checkDemo(packs: PackStore, index: PackIndex, district: string) {
  try {
    const release = await packs.readRelease();
    if (!release) return { problems: [{ kind: 'not_the_release', pack_id: 'none' }] as DemoProblem[] };
    const entry = index.data_packs.find((candidate) => candidate.pack_id === release.data_pack.pack_id && candidate.district === district);
    if (!entry) return { problems: [] as DemoProblem[], reason: 'not_on_phone' as const };
    const languages = index.language_packs.filter((pack) => pack.bundled && pack.data_packs.includes(entry.pack_id));
    const [dataPack, languagePacks] = await Promise.all([
      factsOf(packs, entry.pack_id, entry.fixture),
      Promise.all(languages.map((pack) => factsOf(packs, pack.pack_id, pack.fixture))),
    ]);
    return { problems: checkDemoStart({ release, dataPack, languagePacks }), entry };
  } catch {
    return { problems: [] as DemoProblem[], reason: 'not_on_phone' as const };
  }
}

/** Replaces every profile with the two demo students, each with a new profile ID, and turns demo mode on. */
export async function startDemo(args: {
  packs: PackStore;
  storage: AppStorage;
  index: PackIndex;
  settings: DeviceSettings;
  now: string;
  newId?: () => string;
}): Promise<DemoStart> {
  const { packs, storage, index, settings, now } = args;
  const newId = args.newId ?? (() => crypto.randomUUID());
  if (!settings.district) return { ok: false, problems: [], reason: 'not_on_phone' };
  const checked = await checkDemo(packs, index, settings.district);
  if (checked.problems.length > 0 || !checked.entry) return { ok: false, problems: checked.problems, reason: checked.reason };

  const { personas } = await packs.readJson<{ personas: PackPersona[] }>(checked.entry.pack_id, 'personas.json');
  const students = demoStudents(personas, settings.district);
  if (!students) return { ok: false, problems: [], reason: 'no_demo_students' };

  await storage.clearProfiles();
  const profiles: PickerData[] = [];
  for (const student of students) {
    const plain: PickerData = { profile_id: newId(), first_name: student.first_name, picture: student.picture, last_used_at: now };
    const created = await createProfileVault(DEMO_PIN, plain, student.state);
    await storage.createProfile(plain, created.sealed);
    profiles.push(plain);
  }
  await storage.saveSettings({ ...settings, demo: true });
  return { ok: true, profiles, entry: checked.entry };
}

/** Leaves demo mode and removes the demo students. */
export async function endDemo(storage: AppStorage, settings: DeviceSettings): Promise<void> {
  await storage.clearProfiles();
  await storage.saveSettings({ ...settings, demo: false });
}
