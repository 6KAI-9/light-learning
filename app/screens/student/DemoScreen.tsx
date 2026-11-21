// Demo mode (DEM-1, DEM-3). An operator screen for the team, not for students, so its words are plain English.
// It refuses a fixture pack, a placeholder, or any pack that is not the frozen release, and says why.
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { DemoProblem } from '../../demo/demo-check';
import type { DemoStart } from '../../demo/demo-session';
import { DEMO_PIN } from '../../demo/personas';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { Frame } from './common';

const PROBLEM_TEXT: Record<DemoProblem['kind'], string> = {
  fixture_pack: 'is a test pack. Demo mode never runs on test packs.',
  placeholder: 'still has placeholder text or audio.',
  not_the_release: 'is not the frozen release in release.json.',
};

type Outcome = { state: 'idle' } | { state: 'busy' } | { state: 'ready'; names: string[] } | { state: 'refused'; result: Extract<DemoStart, { ok: false }> };

export function DemoScreen() {
  const { settings, startDemoMode, leaveDemoMode, pack, now } = useApp();
  const router = useRouter();
  const [outcome, setOutcome] = useState<Outcome>({ state: 'idle' });

  const start = async () => {
    setOutcome({ state: 'busy' });
    try {
      const result = await startDemoMode();
      setOutcome(result.ok ? { state: 'ready', names: result.profiles.map((p) => p.first_name) } : { state: 'refused', result });
    } catch {
      setOutcome({ state: 'refused', result: { ok: false, problems: [], reason: 'not_on_phone' } });
    }
  };

  const leave = async () => {
    await leaveDemoMode();
    setOutcome({ state: 'idle' });
  };

  return (
    <Frame showBack>
      <h1 className="ll-title" data-testid="demo-title">
        Demo mode
      </h1>
      <section className="ll-card">
        <p data-testid="demo-state" data-demo={settings.demo}>
          {settings.demo ? `On. The clock is fixed at ${now()}.` : 'Off.'}
        </p>
        <p className="ll-note">
          The two demo students use the PIN <strong data-testid="demo-pin">{DEMO_PIN}</strong>.
        </p>
      </section>
      {pack && !settings.demo && !pack.manifest.demo_clock && (
        <p className="ll-alert" role="alert">
          <TriangleAlert aria-hidden="true" size={20} />
          This pack has no demo clock.
        </p>
      )}
      <button type="button" className="ll-action" data-testid="demo-start" disabled={outcome.state === 'busy'} onClick={() => void start()}>
        {settings.demo ? 'Reset the demo' : 'Start demo mode'}
      </button>
      <div className="ll-list">
      <button type="button" className="ll-action ll-action--quiet" data-testid="demo-open-preflight" onClick={() => router.go('/preflight')}>
        Run the preflight
      </button>
      {settings.demo && (
        <>
          <button type="button" className="ll-action ll-action--quiet" data-testid="demo-open-profiles" onClick={() => router.go('/profiles')}>
            Open the demo students
          </button>
          <button type="button" className="ll-action ll-action--quiet" data-testid="demo-leave" onClick={() => void leave()}>
            Leave demo mode
          </button>
        </>
      )}
      </div>
      {outcome.state === 'ready' && (
        <p className="ll-callout" role="status" data-testid="demo-ready">
          Ready: {outcome.names.join(' and ')}. Both have new profile IDs.
        </p>
      )}
      {outcome.state === 'refused' && (
        <div className="ll-alert" role="alert" data-testid="demo-refused">
          <TriangleAlert aria-hidden="true" size={20} />
          <div>
            <p>Demo mode did not start.</p>
            <ul className="ll-bullets">
            {outcome.result.problems.map((problem) => (
              <li key={`${problem.kind}-${problem.pack_id}`} data-problem={problem.kind}>
                {problem.pack_id} {PROBLEM_TEXT[problem.kind]}
              </li>
            ))}
            {outcome.result.reason === 'no_demo_students' && <li>The data pack has fewer than two personas marked as demo.</li>}
            {outcome.result.reason === 'not_on_phone' && <li>The packs are not all on this phone yet. Connect once, then try again.</li>}
            </ul>
          </div>
        </div>
      )}
    </Frame>
  );
}
