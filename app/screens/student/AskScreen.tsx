// Ask (AI-2, VIN-1): a typed or spoken question, answered from the pack's opportunities with a citation.
// Only the question and at most one opportunity ID leave the phone. The engine's result always wins.
import { Lock, Mic, Play, Send, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { AskDisplay } from '../../core';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { cleanQuestion, micVisible, QUESTION_MAX, runAsk } from '../state/ask';
import { Frame, SpeakerButton, StatusChip, useOnline, useSpeakOnShow } from './common';
import { ListenError } from '../../providers/speech';

export function AskScreen({ opportunityId }: { opportunityId: string | null }) {
  const { t, pack, evaluation, bundle, index, services } = useApp();
  const router = useRouter();
  const online = useOnline();
  const [text, setText] = useState('');
  const [shown, setShown] = useState<AskDisplay | null>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  useSpeakOnShow('ask.prompt');

  const record = pack?.opportunities.find((candidate) => candidate.opportunity_id === opportunityId) ?? null;
  const nameOf = (id: string) => t(pack?.opportunities.find((o) => o.opportunity_id === id)?.name_key ?? `opp.${id}.name`);
  const mic = micVisible(online, services.speech.supported(), record?.sensitive === true);

  const send = async () => {
    setBusy(true);
    setShown(null);
    const result = await runAsk(services.ask, text, record ? record.opportunity_id : null, evaluation);
    setShown(result);
    setBusy(false);
  };

  const listen = async () => {
    setListening(true);
    setMicMessage(null);
    try {
      setText(cleanQuestion(await services.speech.listen(bundle?.speechLang ?? 'en-IN')));
    } catch (error) {
      setMicMessage(error instanceof ListenError && error.kind === 'denied' ? t('ask.mic_denied') : t('ask.mic_failed'));
    } finally {
      setListening(false);
    }
  };

  const speakAnswer = (answer: string, language: string | undefined) => {
    const lang = index?.language_packs.find((pack_) => pack_.language === language)?.speech_lang ?? bundle?.speechLang ?? 'en-IN';
    services.voice.say({ key: 'ask.answer', lang, deviceText: answer, clipUrl: null });
  };

  return (
    <Frame showBack>
      <div className="ll-ask">
        <h1 className="ll-prompt" data-testid="ask-title">
          {t('ask.prompt')}
        </h1>
        <SpeakerButton itemKey="ask.prompt" testId="replay-prompt" />
      </div>
      {record && (
        <p className="ll-callout" data-testid="ask-context">
          {t('ask.about')} {t(record.name_key)}
        </p>
      )}
      <p className="ll-callout" data-testid="ask-privacy">
        <Lock aria-hidden="true" size={18} />
        {t('ask.no_personal')}
      </p>
      <label className="ll-offscreen" htmlFor="ask-question">
        {t('ask.prompt')}
      </label>
      <textarea
        id="ask-question"
        className="ll-input"
        data-testid="ask-question"
        maxLength={QUESTION_MAX}
        rows={3}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {mic && (
        <>
          <button type="button" className="ll-action ll-action--quiet" data-testid="ask-mic" disabled={listening} onClick={() => void listen()}>
            <Mic aria-hidden="true" size={20} />
            {listening ? t('ask.mic_listening') : t('ask.mic')}
          </button>
          <p className="ll-note" data-testid="ask-mic-disclosure">
            {t('ask.mic_disclosure')}
          </p>
        </>
      )}
      {micMessage && (
        <p className="ll-alert" role="alert" data-testid="ask-mic-error">
          <TriangleAlert aria-hidden="true" size={20} />
          {micMessage}
        </p>
      )}
      <button type="button" className="ll-action" data-testid="ask-send" disabled={busy || cleanQuestion(text) === ''} onClick={() => void send()}>
        <Send aria-hidden="true" size={20} />
        {busy ? t('ask.thinking') : t('ask.send')}
      </button>

      {shown?.show === 'answer' && (
        <section className="ll-card" data-testid="ask-answer" data-show="answer">
          <div className="ll-spoken">
            <p>{shown.answer_text}</p>
            <button type="button" className="ll-speaker" data-testid="ask-hear" aria-label={t('ui.replay')} onClick={() => speakAnswer(shown.answer_text, shown.language)}>
              <Play aria-hidden="true" size={20} />
            </button>
          </div>
          <p className="ll-note">
            {t('ask.cited')} {shown.citations.map((citation) => nameOf(citation.opportunity_id)).join(', ')}
          </p>
        </section>
      )}
      {shown?.show === 'engine_result' && (
        <section className="ll-card" data-testid="ask-answer" data-show="engine_result">
          <p>{t(shown.sentence_key)}</p>
          <ul className="ll-plain ll-answer-list">
            {shown.contradictions.map((item) => (
              <li key={item.opportunity_id}>
                <strong>{nameOf(item.opportunity_id)}</strong> <StatusChip status={item.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {shown?.show === 'saved_answer' && (
        <section className="ll-card" data-testid="ask-answer" data-show="saved_answer">
          <p>{t(shown.sentence_key)}</p>
          <button type="button" className="ll-action ll-action--quiet" data-testid="ask-saved-path" onClick={() => router.go(record ? `/opportunity/${record.opportunity_id}` : '/matches')}>
            {t('ask.saved_pathway')}
          </button>
        </section>
      )}
    </Frame>
  );
}
