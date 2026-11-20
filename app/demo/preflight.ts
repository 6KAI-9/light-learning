// The preflight checks (DEM-2, ROADMAP §19.7). Each check is a tick or a red cross with the reason.
// The browser probes are passed in, so every check can be forced to fail in a test.
import { evaluateOpportunities, type DataPack, type ProfileInput } from '../core';
import type { DemoProblem } from './demo-check';

export interface PreflightPersona extends ProfileInput {
  persona_id: string;
  expected: { opportunity_id: string; expected_status: string; expected_gap_condition_ids: string[] }[];
}

export interface PreflightProbes {
  /** Problems found comparing the packs on the phone with the frozen release. */
  packProblems(): Promise<DemoProblem[]>;
  /** Whether the phone can speak English and Hindi, by device voice or pre-rendered clip. */
  voices(): Promise<{ en: boolean; hi: boolean }>;
  readyOffline(): boolean;
  storagePersisted(): Promise<boolean>;
  /** The server's demo class, and how long the call took. Null when it did not answer. */
  server(): Promise<{ ms: number; is_clean: boolean; seeded_stuck_present: boolean } | null>;
  /** Engine mismatches for every persona on the phone. */
  personaMismatches(): Promise<string[]>;
  /** The service worker has the whole app stored, so a reload works with no network. */
  offlineReloadReady(): boolean;
  /** Whether the server says Ask is on, and whether the saved answer is in the loaded language pack. */
  askReady(): Promise<{ server: boolean; saved: boolean }>;
  battery(): Promise<{ level: number; charging: boolean } | null>;
  /** The running app's version and the one release.json names. Either can be unknown (null). */
  appVersions(): Promise<{ running: string | null; release: string | null }>;
}

export interface PreflightCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

export const API_LIMIT_MS = 1000;
export const BATTERY_MINIMUM = 0.8;

const tick = (id: string, label: string, ok: boolean, detail: string): PreflightCheck => ({ id, label, ok, detail });

async function guarded(id: string, label: string, run: () => Promise<PreflightCheck> | PreflightCheck): Promise<PreflightCheck> {
  try {
    return await run();
  } catch {
    return tick(id, label, false, 'Could not run this check.');
  }
}

export async function runPreflight(probes: PreflightProbes): Promise<PreflightCheck[]> {
  const serverState = await probes.server().catch(() => null);
  return Promise.all([
    guarded('packs', 'Data and language packs are the frozen release', async () => {
      const problems = await probes.packProblems();
      return tick('packs', 'Data and language packs are the frozen release', problems.length === 0, problems.length === 0 ? 'Match release.json.' : problems.map((p) => `${p.pack_id}: ${p.kind}`).join(', '));
    }),
    guarded('voices', 'Voices work in English and Hindi', async () => {
      const found = await probes.voices();
      const missing = [!found.en && 'English', !found.hi && 'Hindi'].filter(Boolean).join(' and ');
      return tick('voices', 'Voices work in English and Hindi', found.en && found.hi, missing ? `No voice for ${missing}.` : 'Both speak.');
    }),
    guarded('ready_offline', 'Ready offline is showing', () => {
      const ready = probes.readyOffline();
      return tick('ready_offline', 'Ready offline is showing', ready, ready ? 'Everything is on the phone.' : 'Some files are still downloading.');
    }),
    guarded('storage', 'Storage is marked persistent', async () => {
      const ok = await probes.storagePersisted();
      return tick('storage', 'Storage is marked persistent', ok, ok ? 'Persistent.' : 'The browser may clear this phone data.');
    }),
    guarded('demo_class', 'The server demo class is reset, with the stuck student', () => {
      const label = 'The server demo class is reset, with the stuck student';
      if (!serverState) return tick('demo_class', label, false, 'The server did not answer.');
      const ok = serverState.is_clean && serverState.seeded_stuck_present;
      return tick('demo_class', label, ok, ok ? 'Clean, with the seeded student.' : 'Reset the demo class.');
    }),
    guarded('personas', 'The engine passes all personas on this phone', async () => {
      const mismatches = await probes.personaMismatches();
      return tick('personas', 'The engine passes all personas on this phone', mismatches.length === 0, mismatches.length === 0 ? 'All match.' : mismatches.slice(0, 3).join('; '));
    }),
    guarded('offline_reload', 'The app reloads with the network off', () => {
      const ready = probes.offlineReloadReady();
      return tick('offline_reload', 'The app reloads with the network off', ready, ready ? 'The app is stored.' : 'The app is not fully stored yet.');
    }),
    guarded('api_speed', 'The API answers within 1 second', () => {
      const label = 'The API answers within 1 second';
      if (!serverState) return tick('api_speed', label, false, 'The server did not answer.');
      return tick('api_speed', label, serverState.ms <= API_LIMIT_MS, `${Math.round(serverState.ms)} ms.`);
    }),
    guarded('ask', 'Ask answers, or its saved answer is ready', async () => {
      const { server, saved } = await probes.askReady();
      const detail = server ? 'Ask is on.' : saved ? 'Ask is off or unreachable; the saved answer will show.' : 'Ask is off or unreachable, and the saved answer is missing from the language pack.';
      return tick('ask', 'Ask answers, or its saved answer is ready', server || saved, detail);
    }),
    guarded('app_version', 'The app is the version the release was built for', async () => {
      const label = 'The app is the version the release was built for';
      const { running, release } = await probes.appVersions();
      if (!running || !release) return tick('app_version', label, false, 'Version unknown.');
      return tick('app_version', label, running === release, running === release ? `Version ${running}.` : `App ${running}, release ${release}.`);
    }),
    guarded('battery', 'Battery is above 80% and charging', async () => {
      const battery = await probes.battery();
      const label = 'Battery is above 80% and charging';
      if (!battery) return tick('battery', label, false, 'This phone does not report its battery.');
      return tick('battery', label, battery.level > BATTERY_MINIMUM && battery.charging, `${Math.round(battery.level * 100)}%, ${battery.charging ? 'charging' : 'not charging'}.`);
    }),
  ]);
}

/** Every persona through the engine against its hand-worked expected rows (DAT-5). Empty means all match. */
export function personaMismatches(personas: PreflightPersona[], pack: DataPack, now: string): string[] {
  const found: string[] = [];
  for (const persona of personas) {
    const results = new Map(evaluateOpportunities(persona, pack, now).results.map((result) => [result.opportunity_id, result]));
    for (const row of persona.expected) {
      const result = results.get(row.opportunity_id);
      const gaps = result ? result.gaps.map((gap) => gap.condition_id).sort().join(',') : '';
      if (!result || result.status !== row.expected_status || gaps !== [...row.expected_gap_condition_ids].sort().join(',')) {
        found.push(`${persona.persona_id} on ${row.opportunity_id}`);
      }
    }
  }
  return found;
}
