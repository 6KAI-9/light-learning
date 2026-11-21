// The P0 device check (ROADMAP §10, PRD Q4, ADR-0004). Kaustav runs it on the test phone,
// a second phone and a laptop's Chrome. It is a team tool, not a student screen, so its
// words are plain English here rather than language-pack items.
import { Check as CheckIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OfflineShell } from '../../providers/offline';
import { ShellStatusBadge } from '../ShellStatusBadge';
import {
  checkStorage,
  clearResults,
  listenOnce,
  loadResults,
  markSpeakOnNextLoad,
  playClip,
  readDeviceFacts,
  recognitionAvailable,
  saveResults,
  speakSample,
  takeSpeakOnLoad,
} from './probes';
import {
  EMPTY_RESULTS,
  LANGUAGE_LABEL,
  buildReport,
  promptWithoutTapVerdict,
  speechVerdict,
  voiceTierAdvice,
  type Answer,
  type AutoSpeakKind,
  type CheckResults,
  type DeviceFacts,
  type LanguageCode,
  type RecognitionLanguage,
} from './report';
import { Check, HeardQuestion, Row, Verdict } from './parts';

const NO_TAP_DELAY_MS = 6000;
const SPEECH_LANGUAGES: LanguageCode[] = ['en', 'hi', 'te'];
const RECOGNITION_LANGUAGES: RecognitionLanguage[] = ['en', 'hi'];

const SPEECH_VERDICT_TEXT: Record<ReturnType<typeof speechVerdict>, { text: string; tone: 'good' | 'warn' | 'bad' }> = {
  works_offline: { text: 'Works offline', tone: 'good' },
  works_online_only_tested: { text: 'Heard, but test again in airplane mode', tone: 'warn' },
  needs_answer: { text: 'Did you hear it?', tone: 'warn' },
  failed: { text: 'Did not work', tone: 'bad' },
  not_tested: { text: 'Not tested', tone: 'warn' },
};

const ADVICE_TEXT = {
  device_speech: { text: "This device can use the phone's own voice", tone: 'good' },
  prerender: { text: 'This device needs pre-rendered audio', tone: 'bad' },
  incomplete: { text: 'Test English and Hindi in airplane mode', tone: 'warn' },
} as const;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

export default function DeviceCheck({ shell }: { shell: OfflineShell }) {
  const [results, setResults] = useState<CheckResults>(loadResults);
  const [device, setDevice] = useState<DeviceFacts | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [screenChange, setScreenChange] = useState<string | null>(null);
  const [heardWords, setHeardWords] = useState<Partial<Record<RecognitionLanguage, string>>>({});
  const [copied, setCopied] = useState(false);
  const online = useOnline();
  const onLoadRan = useRef(false);

  const update = useCallback((change: (current: CheckResults) => CheckResults) => {
    setResults((current) => {
      const next = change(current);
      saveResults(next);
      return next;
    });
  }, []);

  const runAutoSpeak = useCallback(
    async (kind: AutoSpeakKind) => {
      const outcome = await speakSample('en');
      update((r) => ({
        ...r,
        autoSpeak: {
          ...r.autoSpeak,
          [kind]: { started: outcome.started, errorCode: outcome.errorCode, startMs: outcome.startMs, heard: null },
        },
      }));
    },
    [update],
  );

  useEffect(() => {
    void readDeviceFacts().then(setDevice);
    void checkStorage().then((storage) => update((r) => ({ ...r, storage })));
    if (!onLoadRan.current && takeSpeakOnLoad()) {
      onLoadRan.current = true;
      void runAutoSpeak('on_load');
    }
  }, [runAutoSpeak, update]);

  const run = async (name: string, task: () => Promise<void>) => {
    setBusy(name);
    try {
      await task();
    } finally {
      setBusy(null);
    }
  };

  const testSpeech = (code: LanguageCode) =>
    run(`speech-${code}`, async () => {
      const offline = !navigator.onLine;
      const outcome = await speakSample(code);
      update((r) => ({ ...r, speech: { ...r.speech, [code]: { ...outcome, offline, heard: null } } }));
    });

  const answerSpeech = (code: LanguageCode, heard: Answer) =>
    update((r) => {
      const check = r.speech[code];
      return check ? { ...r, speech: { ...r.speech, [code]: { ...check, heard } } } : r;
    });

  const answerAuto = (kind: AutoSpeakKind, heard: Answer) =>
    update((r) => {
      const check = r.autoSpeak[kind];
      return check ? { ...r, autoSpeak: { ...r.autoSpeak, [kind]: { ...check, heard } } } : r;
    });

  const changeScreen = (kind: 'after_tap' | 'delayed') =>
    run(kind, async () => {
      setScreenChange(kind === 'after_tap' ? 'New screen. The prompt should speak now.' : 'New screen. Wait 6 seconds, without touching the phone.');
      if (kind === 'delayed') await wait(NO_TAP_DELAY_MS);
      await runAutoSpeak(kind);
      setScreenChange('Answer below: did you hear it?');
    });

  const testRecognition = (code: RecognitionLanguage) =>
    run(`listen-${code}`, async () => {
      const offline = !navigator.onLine;
      const { transcript, errorCode } = await listenOnce(code);
      setHeardWords((words) => ({ ...words, [code]: transcript }));
      update((r) => ({
        ...r,
        recognition: {
          ...r.recognition,
          [code]: { supported: errorCode !== 'not_supported', gotWords: transcript.length > 0, errorCode, offline, correct: null },
        },
      }));
    });

  const answerRecognition = (code: RecognitionLanguage, correct: Answer) =>
    update((r) => {
      const check = r.recognition[code];
      return check ? { ...r, recognition: { ...r.recognition, [code]: { ...check, correct } } } : r;
    });

  const testClip = (delayed: boolean) =>
    run(delayed ? 'clip-delayed' : 'clip', async () => {
      if (delayed) await wait(NO_TAP_DELAY_MS);
      const outcome = await playClip();
      const check = { ...outcome, heard: null };
      update((r) => (delayed ? { ...r, clipWithoutTap: check } : { ...r, clip: check }));
    });

  const report = device ? buildReport(results, device, new Date().toISOString()) : '';

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const reset = () => {
    clearResults();
    setResults(EMPTY_RESULTS);
    setHeardWords({});
    setScreenChange(null);
  };

  const advice = ADVICE_TEXT[voiceTierAdvice(results)];
  const noTap = promptWithoutTapVerdict(results);

  return (
    <main className="ll-screen ll-check" data-testid="device-check">
      <h1 className="ll-title">Device check</h1>
      <ShellStatusBadge shell={shell} />
      <Verdict tone={online ? 'warn' : 'good'} testId="network-state">
        {online ? 'Online. Turn on airplane mode to test offline voices.' : 'Offline. Airplane-mode results count.'}
      </Verdict>
      <p>
        Open this page once while online. Then turn on airplane mode, reload it, and run the voice tests.
      </p>

      <Check title="1. Does this device speak each language?">
        {SPEECH_LANGUAGES.map((code) => {
          const check = results.speech[code];
          const verdict = SPEECH_VERDICT_TEXT[speechVerdict(check)];
          return (
            <Row key={code} label={LANGUAGE_LABEL[code]} testId={`speech-${code}`}>
              <button className="ll-action ll-action--quiet" disabled={busy !== null} onClick={() => void testSpeech(code)}>
                Speak {LANGUAGE_LABEL[code]}
              </button>
              <Verdict tone={verdict.tone}>{verdict.text}</Verdict>
              {check?.started && <HeardQuestion value={check.heard} onAnswer={(a) => answerSpeech(code, a)} />}
              {check && (
                <p className="ll-check__detail">
                  {check.localVoiceCount} on-device voices, {check.voiceCount} in total
                  {check.errorCode ? `. Error: ${check.errorCode}` : ''}
                </p>
              )}
            </Row>
          );
        })}
        <Verdict tone={advice.tone} testId="tier-advice">{advice.text}</Verdict>
      </Check>

      <Check title="2. Does a prompt speak when the screen changes, with no new tap?">
        <p role="status">{screenChange ?? 'Tap a button. The screen changes and the phone should speak by itself.'}</p>
        <Row label="Right after a tap" testId="auto-after-tap">
          <button className="ll-action ll-action--quiet" disabled={busy !== null} onClick={() => void changeScreen('after_tap')}>
            Change screen now
          </button>
          {results.autoSpeak.after_tap && (
            <HeardQuestion value={results.autoSpeak.after_tap.heard} onAnswer={(a) => answerAuto('after_tap', a)} />
          )}
        </Row>
        <Row label="6 seconds after a tap" testId="auto-delayed">
          <button className="ll-action ll-action--quiet" disabled={busy !== null} onClick={() => void changeScreen('delayed')}>
            Change screen, then wait
          </button>
          {results.autoSpeak.delayed && (
            <HeardQuestion value={results.autoSpeak.delayed.heard} onAnswer={(a) => answerAuto('delayed', a)} />
          )}
        </Row>
        <Row label="When the page opens" testId="auto-on-load">
          <button
            className="ll-action ll-action--quiet"
            disabled={busy !== null}
            onClick={() => {
              markSpeakOnNextLoad();
              window.location.reload();
            }}
          >
            Reload and speak with no tap
          </button>
          {results.autoSpeak.on_load && (
            <HeardQuestion value={results.autoSpeak.on_load.heard} onAnswer={(a) => answerAuto('on_load', a)} />
          )}
        </Row>
        <Verdict tone={noTap === 'yes' ? 'good' : noTap === 'no' ? 'bad' : 'warn'} testId="no-tap-verdict">
          {noTap === 'yes' ? 'Prompts speak without a new tap' : noTap === 'no' ? 'Prompts need a new tap' : 'Not finished'}
        </Verdict>
      </Check>

      <Check title="3. Does this device understand speech?">
        <p>
          Needs the internet. When you tap Listen, your voice is sent to the speech service built into this browser.
          Say any short sentence that has nothing private in it.
        </p>
        {RECOGNITION_LANGUAGES.map((code) => {
          const check = results.recognition[code];
          return (
            <Row key={code} label={LANGUAGE_LABEL[code]} testId={`listen-${code}`}>
              <button
                className="ll-action ll-action--quiet"
                disabled={busy !== null || !recognitionAvailable()}
                onClick={() => void testRecognition(code)}
              >
                {busy === `listen-${code}` ? 'Listening…' : `Listen in ${LANGUAGE_LABEL[code]}`}
              </button>
              {!recognitionAvailable() && <Verdict tone="bad">Not available in this browser</Verdict>}
              {heardWords[code] && <p lang={code}>“{heardWords[code]}”</p>}
              {check?.errorCode && <Verdict tone="bad">Error: {check.errorCode}</Verdict>}
              {check?.gotWords && (
                <HeardQuestion question="Is this what you said?" value={check.correct} onAnswer={(a) => answerRecognition(code, a)} />
              )}
            </Row>
          );
        })}
      </Check>

      <Check title="4. Can this device keep data and play audio?">
        {results.storage && (
          <ul className="ll-check__facts" data-testid="storage-facts">
            <li>Protected from automatic clearing: {String(results.storage.persistentGranted ?? 'unknown')}</li>
            <li>Space: {results.storage.quotaMb ?? '?'} MB, used {results.storage.usageMb ?? '?'} MB</li>
            <li>Saving data works: {String(results.storage.indexedDb)}</li>
            <li>Data kept after a reload: {results.storage.keptAfterReload === null ? 'reload to check' : 'true'}</li>
          </ul>
        )}
        <Row label="Sound clip" testId="clip">
          <button className="ll-action ll-action--quiet" disabled={busy !== null} onClick={() => void testClip(false)}>
            Play a tone
          </button>
          {results.clip?.errorCode && <Verdict tone="bad">Error: {results.clip.errorCode}</Verdict>}
          {results.clip?.played && (
            <HeardQuestion
              value={results.clip.heard}
              onAnswer={(heard) => update((r) => (r.clip ? { ...r, clip: { ...r.clip, heard } } : r))}
            />
          )}
        </Row>
        <Row label="Sound clip 6 seconds after a tap" testId="clip-delayed">
          <button className="ll-action ll-action--quiet" disabled={busy !== null} onClick={() => void testClip(true)}>
            {busy === 'clip-delayed' ? 'Waiting 6 seconds…' : 'Play a tone after a wait'}
          </button>
          {results.clipWithoutTap?.errorCode && <Verdict tone="bad">Error: {results.clipWithoutTap.errorCode}</Verdict>}
          {results.clipWithoutTap?.played && (
            <HeardQuestion
              value={results.clipWithoutTap.heard}
              onAnswer={(heard) =>
                update((r) => (r.clipWithoutTap ? { ...r, clipWithoutTap: { ...r.clipWithoutTap, heard } } : r))
              }
            />
          )}
        </Row>
      </Check>

      <Check title="5. Send the results">
        <p>Copy this into the phone-check table in docs/STATE.md.</p>
        <textarea className="ll-check__report" readOnly rows={12} value={report} aria-label="Device check results" data-testid="report" />
        <button className="ll-action" onClick={() => void copyReport()}>
          {copied && <CheckIcon aria-hidden="true" size={18} />}
          {copied ? 'Copied' : 'Copy results'}
        </button>
        <button className="ll-action ll-action--quiet" onClick={reset}>
          Clear results
        </button>
      </Check>
    </main>
  );
}
