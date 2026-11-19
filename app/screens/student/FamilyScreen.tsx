// The family step (FAM-1, FAM-2): a one-minute spoken summary in the family's language, then the
// consent choice. Everything runs on the phone, offline. The summary is whole sentences, each its own
// utterance (VOI-3), and opens with the student's name.
import { useEffect, useMemo, useState } from 'react';
import type { ConsentLevel } from '../../core';
import type { LanguageBundle } from '../../providers/language';
import { playSequence } from '../../providers/voice/sequence';
import { useApp } from '../state/AppContext';
import { consentLevel, recordConsent, whoMayConsent } from '../state/consent';
import { buildFamilySummary } from '../state/family-summary';
import { markFamilySummaryPlayed } from '../state/profile-state';
import { formatDate, Frame, useVoiceStatus } from './common';

const LEVELS: ConsentLevel[] = ['none', 'basic', 'full'];

export function FamilyScreen() {
  const { session, evaluation, pack, index, settings, bundle, loadFamilyBundle, services, update, now, t } = useApp();
  const voiceStatus = useVoiceStatus();
  const [language, setLanguage] = useState(settings.language);
  const [family, setFamily] = useState<LanguageBundle | null>(bundle);
  const [unavailable, setUnavailable] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [parentConfirmed, setParentConfirmed] = useState(false);
  const [consentProblem, setConsentProblem] = useState(false);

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
                {language === pack.language && <span aria-hidden="true">✓ </span>}
                {pack.native_name}
              </span>
            </button>
          ))}
        </div>
        {unavailable && (
          <p className="ll-alert" role="alert" data-testid="family-language-missing">
            <span aria-hidden="true">! </span>
            {t('ui.family_language_missing')}
          </p>
        )}
      </section>

      <section className="ll-section" data-testid="family-summary" data-language={language ?? ''}>
        <h2>{t('ui.family_summary')}</h2>
        <button type="button" className="ll-action" disabled={playing || lines.length === 0} data-testid="family-play" onClick={() => void play()}>
          {t('ui.play_summary')}
        </button>
        <ol className="ll-plain">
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
          <label className="ll-check">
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
            {t('ui.error_title')}
          </p>
        )}
      </section>
    </Frame>
  );
}
