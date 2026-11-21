// The family step (FAM-1, FAM-2): a one-minute spoken summary in the family's language, then the
// consent choice. Everything runs on the phone, offline. The summary is whole sentences, each its own
// utterance (VOI-3), and opens with the student's name.
import { Check, Circle, Mic, Play, TriangleAlert, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ConsentLevel } from '../../core';
import type { LanguageBundle } from '../../providers/language';
import { NAME_CLIP_MAX_MS, RecordError } from '../../providers/recorder';
import { playSequence } from '../../providers/voice/sequence';
import type { NameClip } from '../state/name-clip';
import { useApp } from '../state/AppContext';
import { consentLevel, recordConsent, whoMayConsent } from '../state/consent';
import { buildFamilySummary } from '../state/family-summary';
import { markFamilySummaryPlayed } from '../state/profile-state';
import { formatDate, Frame, SpeakerButton, useVoiceStatus } from './common';

const LEVELS: ConsentLevel[] = ['none', 'basic', 'full'];

type NameProblem = 'denied' | 'failed' | null;

/** PRO-3: the student's own recorded name, 3 seconds at most. Optional; the voice says the typed name without it. */
function NameClipSection({ clip, onChange }: { clip: NameClip | null; onChange: (clip: NameClip | null) => void }) {
  const { services, saveNameClip, deleteNameClip, t } = useApp();
  const [recording, setRecording] = useState(false);
  const [problem, setProblem] = useState<NameProblem>(null);
  const text = (key: string, fallback: string) => t(key) || fallback;

  if (!services.recorder.supported()) return null;

  const record = async () => {
    setProblem(null);
    setRecording(true);
    try {
      const made = await services.recorder.record(NAME_CLIP_MAX_MS);
      const next = { ms: made.ms, mime: made.mime, bytes: made.bytes };
      await saveNameClip(next);
      onChange(next);
    } catch (error) {
      setProblem(error instanceof RecordError && error.kind === 'denied' ? 'denied' : 'failed');
    } finally {
      setRecording(false);
    }
  };

  return (
    <section className="ll-section" data-testid="name-clip-section">
      <h2>{text('ui.record_name', 'My name')}</h2>
      <p className="ll-spoken">
        <span>{text('ui.record_name_explain', 'Say your name in your own voice, up to three seconds. Your phone will ask to use the microphone. The recording stays on this phone, locked with your PIN. You can skip this.')}</span>
        <SpeakerButton itemKey="ui.record_name_explain" testId="replay-record-name-explain" />
      </p>
      <button type="button" className="ll-action ll-action--quiet" disabled={recording} data-testid="record-name" data-state={recording ? 'recording' : 'idle'} onClick={() => void record()}>
        {recording ? <Circle aria-hidden="true" size={20} fill="currentColor" /> : <Mic aria-hidden="true" size={20} />}
        {recording ? text('ui.recording_name', 'Recording…') : clip ? text('ui.record_name_again', 'Record again') : text('ui.record_name_button', 'Record my name')}
      </button>
      {clip && (
        <div className="ll-standing__row" data-testid="name-clip" data-state="recorded" data-ms={clip.ms}>
          <button type="button" className="ll-action ll-action--quiet" data-testid="play-name-clip" onClick={() => void services.recorder.play(clip)}>
            <Play aria-hidden="true" size={20} />
            {text('ui.play_name', 'Hear my name')}
          </button>
          <button
            type="button"
            className="ll-action ll-action--quiet"
            data-testid="delete-name-clip"
            onClick={() => void deleteNameClip().then(() => onChange(null))}
          >
            <X aria-hidden="true" size={20} />
            {text('ui.delete_name', 'Delete')}
          </button>
        </div>
      )}
      {problem && (
        <p className="ll-alert" role="alert" data-testid="name-clip-problem">
          <TriangleAlert aria-hidden="true" size={20} />
          {problem === 'denied'
            ? text('ui.record_name_denied', 'The microphone is not allowed. You can skip this; the voice will say your name.')
            : text('ui.record_name_failed', 'The recording did not work. You can skip this or try again.')}
        </p>
      )}
    </section>
  );
}

export function FamilyScreen() {
  const { session, evaluation, pack, index, settings, bundle, loadFamilyBundle, services, update, now, t, readNameClip } = useApp();
  const voiceStatus = useVoiceStatus();
  const [language, setLanguage] = useState(settings.language);
  const [family, setFamily] = useState<LanguageBundle | null>(bundle);
  const [unavailable, setUnavailable] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [parentConfirmed, setParentConfirmed] = useState(false);
  const [consentProblem, setConsentProblem] = useState(false);
  const [nameClip, setNameClip] = useState<NameClip | null>(null);

  useEffect(() => {
    let active = true;
    void readNameClip().then((found) => active && setNameClip(found));
    return () => {
      active = false;
    };
  }, [readNameClip, session?.profile.profile_id]);

  useEffect(() => {
    if (!language) return;
    if (language === settings.language) {
      setFamily(bundle);
      setUnavailable(false);
      return;
    }
    let active = true;
    setUnavailable(false);
    loadFamilyBundle(language).then(
      (loaded) => active && setFamily(loaded),
      () => {
        if (active) {
          setFamily(null);
          setUnavailable(true);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [language, settings.language, bundle, loadFamilyBundle]);

  const sentences = useMemo(() => {
    if (!session || !evaluation || !pack || !family) return [];
    return buildFamilySummary({
      firstName: session.profile.first_name,
      evaluation,
      opportunityName: (id) => family.text(`opp.${id}.name`),
      formatDate: (date) => formatDate(date, family.speechLang),
    });
  }, [session, evaluation, pack, family]);

  if (!session || !pack) return null;
  const level = consentLevel(session.state);
  const grantor = whoMayConsent(session.state, now());
  const lines = family ? sentences.map((s) => family.spoken(s.key, s.values)) : [];

  const play = async () => {
    if (playing || lines.length === 0) return;
    setPlaying(true);
    // The student's own recording opens the summary; nothing is spoken before it.
    if (nameClip) await services.recorder.play(nameClip);
    const finished = await playSequence(services.voice, lines);
    setPlaying(false);
    if (finished) await update((state, instant) => markFamilySummaryPlayed(state, instant));
  };

  const choose = async (next: ConsentLevel) => {
    let refused = false;
    await update((state, instant) => {
      const result = recordConsent(state, session.profile, next, parentConfirmed, pack, instant, () => crypto.randomUUID());
      refused = !result.ok;
      return result.ok ? result.state : state;
    });
    setConsentProblem(refused);
  };

  return (
    <Frame showBack>
      <h1 className="ll-title">{t('ui.family_summary')}</h1>
      <section className="ll-section" data-testid="family-language">
        <h2>{t('ui.family_language')}</h2>
        <div className="ll-list" role="group">
          {(index?.language_packs ?? []).map((pack) => (
            <button
              type="button"
              key={pack.language}
              className="ll-tile ll-tile--row"
              lang={pack.language}
              aria-pressed={language === pack.language}
              data-testid={`family-language-${pack.language}`}
              onClick={() => setLanguage(pack.language)}
            >
              <span className="ll-tile__label">
                {language === pack.language && <Check aria-hidden="true" size={20} />}
                {pack.native_name}
              </span>
            </button>
          ))}
        </div>
        {unavailable && (
          <p className="ll-alert" role="alert" data-testid="family-language-missing">
            <TriangleAlert aria-hidden="true" size={20} />
            {t('ui.family_language_missing')}
          </p>
        )}
      </section>

      <NameClipSection clip={nameClip} onChange={setNameClip} />

      <section className="ll-section" data-testid="family-summary" data-language={language ?? ''}>
        <h2>{t('ui.family_summary')}</h2>
        <button type="button" className="ll-action" disabled={playing || lines.length === 0} data-testid="family-play" onClick={() => void play()}>
          <Play aria-hidden="true" size={20} />
          {t('ui.play_summary')}
        </button>
        <ol className="ll-summary-list">
          {sentences.map((sentence, position) => (
            <li
              key={position}
              data-testid={`summary-sentence-${position}`}
              data-key={sentence.key}
              data-speaking={voiceStatus.key === sentence.key && voiceStatus.phase === 'speaking' ? 'true' : 'false'}
            >
              <span lang={family?.speechLang}>{family?.text(sentence.key, sentence.values)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="ll-section" data-testid="consent" data-level={level} data-grantor={grantor}>
        <h2>{t('ui.share_with_teacher')}</h2>
        {grantor === 'parent_guardian' && (
          <label className="ll-checkbox">
            <input
              type="checkbox"
              checked={parentConfirmed}
              data-testid="consent-parent-confirm"
              onChange={(event) => setParentConfirmed(event.target.checked)}
            />
            {t('ui.consent_parent_confirm')}
          </label>
        )}
        <div className="ll-list" role="group">
          {LEVELS.map((option) => (
            <button
              type="button"
              key={option}
              className="ll-tile ll-tile--row"
              aria-pressed={level === option && session.state.consent !== undefined}
              disabled={grantor === 'parent_guardian' && !parentConfirmed}
              data-testid={`consent-${option}`}
              onClick={() => void choose(option)}
            >
              <span className="ll-tile__label">
                {family?.text(`consent.${option}.notice`) ?? t(`consent.${option}.notice`)}
              </span>
            </button>
          ))}
        </div>
        {consentProblem && (
          <p className="ll-alert" role="alert" data-testid="consent-problem">
            <TriangleAlert aria-hidden="true" size={20} />
            {t('ui.error_title')}
          </p>
        )}
      </section>
    </Frame>
  );
}
