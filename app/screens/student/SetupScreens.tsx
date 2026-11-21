// First run: language and region (LNG-3). Each language name is spoken in that language.
import { Check, Play, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { LanguagePackEntry } from '../../providers/packs';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { regionChoices } from '../state/newest-pack';
import { Frame, Heading, SpeakerButton, useSpeakOnShow } from './common';

const PRIMARY = ['en', 'hi'];

function orderLanguages(packs: LanguagePackEntry[]): LanguagePackEntry[] {
  const rank = (pack: LanguagePackEntry) => {
    const position = PRIMARY.indexOf(pack.language);
    return position === -1 ? PRIMARY.length : position;
  };
  return [...packs].sort((a, b) => rank(a) - rank(b) || a.language.localeCompare(b.language));
}

export function LanguageScreen() {
  const { index, chooseLanguage, services, settings, t, bundle } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useSpeakOnShow(bundle ? 'ui.choose_language' : null);

  const speakName = (pack: LanguagePackEntry) =>
    services.voice.say({
      key: `language.${pack.language}`,
      lang: pack.speech_lang,
      deviceText: pack.name_spoken,
      clipUrl: null,
    });

  const choose = async (pack: LanguagePackEntry) => {
    speakName(pack);
    setBusy(pack.language);
    setFailed(false);
    const startedAt = window.location.pathname;
    try {
      await chooseLanguage(pack.language);
      // A student who has already moved on (to the FAQ, say) while the pack downloaded is not sent back.
      if (window.location.pathname === startedAt) {
        if (settings.language) router.back();
        else router.replace('/');
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Frame showBack={settings.language !== null}>
      <Heading className="ll-prompt">{bundle ? t('ui.choose_language') : 'Choose your language'}</Heading>
      <div className="ll-list" role="group">
        {orderLanguages(index?.language_packs ?? []).map((pack) => (
          <div className="ll-language" key={pack.pack_id}>
            <button
              type="button"
              className="ll-tile ll-tile--row"
              lang={pack.language}
              disabled={busy !== null}
              aria-pressed={settings.language === pack.language}
              data-testid={`language-${pack.language}`}
              onClick={() => void choose(pack)}
            >
              <span className="ll-tile__label">
                {settings.language === pack.language && <Check aria-hidden="true" size={20} />}
                {pack.native_name}
              </span>
              {pack.review_status !== 'reviewed' && (
                <span className="ll-note" data-testid={`language-${pack.language}-unreviewed`}>
                  {bundle ? t('ui.not_reviewed') : 'Machine translated, not yet reviewed'}
                </span>
              )}
            </button>
            <button
              type="button"
              className="ll-speaker"
              aria-label={pack.native_name}
              data-testid={`language-${pack.language}-speak`}
              onClick={() => speakName(pack)}
            >
              <Play aria-hidden="true" size={20} />
            </button>
          </div>
        ))}
      </div>
      {failed && (
        <p className="ll-alert" role="alert">
          <TriangleAlert aria-hidden="true" size={20} />
          {bundle ? t('ui.error_title') : 'This language could not be downloaded. Connect to the internet and try again.'}
        </p>
      )}
    </Frame>
  );
}

export function RegionScreen() {
  const { index, chooseDistrict, t } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useSpeakOnShow('ui.choose_region');

  const choose = async (district: string) => {
    setBusy(true);
    setFailed(false);
    const startedAt = window.location.pathname;
    try {
      await chooseDistrict(district);
      if (window.location.pathname === startedAt) router.replace('/');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame>
      <div className="ll-ask">
        <Heading className="ll-prompt">{t('ui.choose_region')}</Heading>
        <SpeakerButton itemKey="ui.choose_region" testId="replay-prompt" large />
      </div>
      <div className="ll-list" role="group">
        {regionChoices(index?.data_packs ?? []).map((pack) => (
          <button
            type="button"
            key={pack.pack_id}
            className="ll-tile ll-tile--row"
            disabled={busy}
            data-testid={`region-${pack.district}`}
            onClick={() => void choose(pack.district)}
          >
            <span className="ll-tile__label">{t(`district.${pack.district}.name`)}</span>
          </button>
        ))}
      </div>
      {failed && (
        <p className="ll-alert" role="alert">
          <TriangleAlert aria-hidden="true" size={20} />
          {t('ui.error_title')}
        </p>
      )}
    </Frame>
  );
}
