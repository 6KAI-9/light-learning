import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { DataPack } from '../core';
import { personaMismatches, runPreflight, type PreflightPersona, type PreflightProbes } from './preflight';

const green: PreflightProbes = {
  packProblems: async () => [],
  voices: async () => ({ en: true, hi: true }),
  readyOffline: () => true,
  storagePersisted: async () => true,
  server: async () => ({ ms: 200, is_clean: true, seeded_stuck_present: true }),
  personaMismatches: async () => [],
  offlineReloadReady: () => true,
  askReady: async () => ({ server: true, saved: true }),
  battery: async () => ({ level: 0.95, charging: true }),
  appVersions: async () => ({ running: '0.0.0', release: '0.0.0' }),
};

const failing: Record<string, Partial<PreflightProbes>> = {
  packs: { packProblems: async () => [{ kind: 'fixture_pack', pack_id: 'x' }] },
  voices: { voices: async () => ({ en: true, hi: false }) },
  ready_offline: { readyOffline: () => false },
  storage: { storagePersisted: async () => false },
  demo_class: { server: async () => ({ ms: 200, is_clean: false, seeded_stuck_present: true }) },
  personas: { personaMismatches: async () => ['p on o'] },
  offline_reload: { offlineReloadReady: () => false },
  api_speed: { server: async () => ({ ms: 1500, is_clean: true, seeded_stuck_present: true }) },
  ask: { askReady: async () => ({ server: false, saved: false }) },
  battery: { battery: async () => ({ level: 0.5, charging: true }) },
  app_version: { appVersions: async () => ({ running: '0.0.0', release: '0.0.1' }) },
};


describe('preflight (DEM-2)', () => {
  test('[row 27] every check is green when everything is right', async () => {
    const checks = await runPreflight(green);
    expect(checks).toHaveLength(11);
    expect(checks.every((check) => check.ok)).toBe(true);
  });

  test('[row 27] a missing release version is red, not a crash', async () => {
    const checks = await runPreflight({ ...green, appVersions: async () => ({ running: '0.0.0', release: null }) });
    expect(checks.filter((check) => !check.ok).map((check) => check.id)).toEqual(['app_version']);
  });

  test.each(Object.keys(failing))('[row 27] forcing %s to fail turns that check, and only that check, red', async (id) => {
    const checks = await runPreflight({ ...green, ...failing[id] });
    expect(checks.filter((check) => !check.ok).map((check) => check.id)).toEqual([id]);
  });

  test('[row 27] Ask is green and says "on" when the server says it is on', async () => {
    const ask = (await runPreflight({ ...green, askReady: async () => ({ server: true, saved: false }) })).find((c) => c.id === 'ask')!;
    expect(ask).toMatchObject({ ok: true, detail: 'Ask is on.' });
  });

  test('[row 27] Ask is green and says the saved answer will show when the server is off but the answer is present', async () => {
    const ask = (await runPreflight({ ...green, askReady: async () => ({ server: false, saved: true }) })).find((c) => c.id === 'ask')!;
    expect(ask.ok).toBe(true);
    expect(ask.detail).toContain('saved answer will show');
  });

  test('[row 27] Ask is red with a reason when the server is off and there is no saved answer', async () => {
    const ask = (await runPreflight({ ...green, askReady: async () => ({ server: false, saved: false }) })).find((c) => c.id === 'ask')!;
    expect(ask.ok).toBe(false);
    expect(ask.detail).toContain('saved answer is missing');
  });

  test('[row 27] a check that throws is red, not a crash', async () => {
    const checks = await runPreflight({ ...green, storagePersisted: async () => Promise.reject(new Error('no')) });
    expect(checks.find((check) => check.id === 'storage')?.ok).toBe(false);
  });

  test('[row 27] a silent server turns both server checks red; no battery API is red', async () => {
    const checks = await runPreflight({ ...green, server: async () => null, battery: async () => null });
    expect(checks.filter((check) => !check.ok).map((check) => check.id).sort()).toEqual(['api_speed', 'battery', 'demo_class']);
  });
});

const dir = 'tests/fixtures/packs/fixture_district_one-v1';
const read = <T>(file: string): T => JSON.parse(readFileSync(`${dir}/${file}`, 'utf8')) as T;

describe('persona check on the phone', () => {
  const pack = {
    manifest: read('manifest.json'),
    opportunities: read<{ opportunities: DataPack['opportunities'] }>('opportunities.json').opportunities,
    questions: read<{ questions: DataPack['questions'] }>('questions.json').questions,
  } as DataPack;
  const personas = read<{ personas: PreflightPersona[] }>('personas.json').personas;
  const now = '2026-11-23T11:00:00+05:30';

  test('[row 27] hand-worked personas match the engine', () => {
    expect(personaMismatches(personas, pack, now)).toEqual([]);
  });
  test('[row 27] a wrong hand-worked status is reported', () => {
    const [first, ...rest] = personas;
    const wrong = { ...first!, expected: first!.expected.map((row, i) => (i === 0 ? { ...row, expected_status: 'near' === row.expected_status ? 'eligible' : 'near' } : row)) };
    expect(personaMismatches([wrong, ...rest], pack, now)).toHaveLength(1);
  });
});
