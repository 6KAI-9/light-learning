// The preflight screen (DEM-2, ROADMAP §19.7). One tick per check; a failing check is red and says why.
// It is an operator screen for the team, so its words are plain English.
import { Check, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { checkDemo } from '../../demo/demo-session';
import { personaMismatches, runPreflight, type PreflightCheck, type PreflightPersona, type PreflightProbes } from '../../demo/preflight';
import { useApp } from '../state/AppContext';
import { loadDataPack } from '../state/content';
import { Frame } from './common';

interface BatteryManager {
  level: number;
  charging: boolean;
}

function deviceHasVoice(prefix: string): boolean {
  return 'speechSynthesis' in window && window.speechSynthesis.getVoices().some((voice) => voice.lang.toLowerCase().startsWith(prefix));
}

declare const __APP_VERSION__: string | undefined;

export function PreflightScreen() {
  const app = useApp();
  const { services, index, settings, packsComplete, now, t } = app;
  const [checks, setChecks] = useState<PreflightCheck[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = useCallback(async () => {
    setChecks(null);
    const probes: PreflightProbes = {
      packProblems: async () => (index && settings.district ? (await checkDemo(services.packs, index, settings.district)).problems : [{ kind: 'not_the_release', pack_id: 'none loaded' }]),
      voices: async () => ({ en: deviceHasVoice('en'), hi: deviceHasVoice('hi') }),
      readyOffline: () => packsComplete,
      storagePersisted: async () => (await navigator.storage?.persisted?.()) === true,
      server: async () => {
        const started = performance.now();
        const status = await services.teacher.demoStatus().catch(() => null);
        return status ? { ms: performance.now() - started, is_clean: status.is_clean, seeded_stuck_present: status.seeded_stuck_present } : null;
      },
      personaMismatches: async () => {
        // The release pack is what the demo runs, so that is the pack the personas are checked against (DEM-1).
        const entry = index && settings.district ? (await checkDemo(services.packs, index, settings.district)).entry : undefined;
        if (!entry) return ['no release pack on this phone'];
        const releasePack = await loadDataPack(services.packs, entry, () => undefined);
        const { personas } = await services.packs.readJson<{ personas: PreflightPersona[] }>(entry.pack_id, 'personas.json');
        return personaMismatches(personas, releasePack, now());
      },
      offlineReloadReady: () => services.shell.getStatus().state === 'ready',
      askReady: async () => {
        const saved = t('ask.saved_answer').trim();
        return { server: await services.ask.status(), saved: saved !== '' && saved !== 'ask.saved_answer' };
      },
      appVersions: async () => ({
        // Injected at build time as __APP_VERSION__ (vite `define`, lead-owned); unknown until then.
        running: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : null,
        release: (await services.packs.readRelease().catch(() => null))?.app_version ?? null,
      }),
      battery: async () => {
        const getBattery = (navigator as Navigator & { getBattery?: () => Promise<BatteryManager> }).getBattery;
        if (!getBattery) return null;
        const battery = await getBattery.call(navigator);
        return { level: battery.level, charging: battery.charging };
      },
    };
    setChecks(await runPreflight(probes));
  }, [index, now, packsComplete, services, settings.district, t]);

  useEffect(() => {
    void run();
  }, [run]);

  const resetBoth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage('Resetting...');
    try {
      const token = await services.teacher.signIn(String(form.get('username') ?? ''), String(form.get('password') ?? ''));
      await services.teacher.demoReset(token);
      const phone = await app.startDemoMode();
      setMessage(phone.ok ? 'Server and phone are reset.' : 'The server is reset. The phone refused demo mode; see the demo screen.');
    } catch {
      setMessage('The reset failed. Check the demo teacher sign-in and the network.');
    }
    await run();
  };

  const allGreen = checks?.every((check) => check.ok) ?? false;
  return (
    <Frame showBack>
      <h1 className="ll-title" data-testid="preflight-title">
        Preflight
      </h1>
      <p className={`ll-chip ll-chip--${checks === null ? 'info' : allGreen ? 'good' : 'bad'}`} role="status" data-testid="preflight-summary" data-green={allGreen}>
        {checks === null ? 'Checking...' : allGreen ? 'Every check is green.' : 'Some checks are red.'}
      </p>
      <ul className="ll-rows" data-testid="preflight-list">
        {checks?.map((check) => (
          <li key={check.id} className="ll-checkitem" data-testid={`preflight-${check.id}`} data-ok={check.ok}>
            <span className={`ll-badge-icon ll-badge-icon--${check.ok ? 'good' : 'bad'}`}>
              {check.ok ? <Check aria-hidden="true" size={18} /> : <X aria-hidden="true" size={18} />}
            </span>
            <div>
              <strong>
                <span className="ll-offscreen">{check.ok ? 'Pass: ' : 'Fail: '}</span>
                {check.label}
              </strong>
              <p className="ll-note">{check.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="ll-action" data-testid="preflight-run" onClick={() => void run()}>
        <RefreshCw aria-hidden="true" size={20} />
        Check again
      </button>
      <form className="ll-card ll-form" onSubmit={(event) => void resetBoth(event)} data-testid="preflight-reset">
        <p className="ll-note">Reset the server demo class and this phone together.</p>
        <label>
          Demo teacher user name
          <input className="ll-input" name="username" autoComplete="username" required />
        </label>
        <label>
          Password
          <input className="ll-input" name="password" type="password" autoComplete="current-password" required />
        </label>
        <button type="submit" className="ll-action ll-action--quiet" data-testid="preflight-reset-submit">
          Reset server and phone
        </button>
      </form>
      {message && <p className="ll-callout" role="status">{message}</p>}
    </Frame>
  );
}
