// The interview (INT-1, INT-3, INT-5, INT-6, row 3): every answer is a tap, every prompt is
// spoken, and each answer is saved before the next question appears. The engine picks the
// questions; this screen only shows them.
import { Ban, Check, CircleQuestionMark, Compass, Minus } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { nextInterviewStep, type Answer, type AnswerValue, type InterviewStep } from '../../core';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { acknowledgeWhyWeAsk, finishInterestStep, recordAnswer } from '../state/profile-state';
import { Frame, Picture, SpeakerButton, useSpeakOnShow } from './common';

type QuestionStep = Extract<InterviewStep, { type: 'question' }>;
const OLDEST_AGE = 24;
const YOUNGEST_AGE = 12;

function useSaveThen() {
  const { update } = useApp();
  const [saving, setSaving] = useState(false);
  const run = async (change: Parameters<typeof update>[0]) => {
    setSaving(true);
    try {
      await update(change);
    } finally {
      setSaving(false);
    }
  };
  return { saving, run };
}

function SpokenAnswer({ itemKey, speakId, children }: { itemKey: string; speakId: string; children: ReactNode }) {
  return (
    <div className="ll-standing__row">
      {children}
      <SpeakerButton itemKey={itemKey} testId={speakId} />
    </div>
  );
}

function StandingAnswers({ step, disabled, onAnswer }: { step: QuestionStep; disabled: boolean; onAnswer: (answer: Answer) => void }) {
  const { t } = useApp();
  return (
    <div className="ll-standing">
      <SpokenAnswer itemKey="common.dont_know" speakId="speak-dont-know">
        <button type="button" className="ll-action ll-action--quiet" disabled={disabled} data-testid="answer-dont-know" onClick={() => onAnswer({ state: 'unknown' })}>
          <CircleQuestionMark aria-hidden="true" size={20} />
          {t('common.dont_know')}
        </button>
      </SpokenAnswer>
      {step.show_prefer_not_to_say && (
        <SpokenAnswer itemKey="common.prefer_not_to_say" speakId="speak-prefer-not">
          <button type="button" className="ll-action ll-action--quiet" disabled={disabled} data-testid="answer-prefer-not" onClick={() => onAnswer({ state: 'prefer_not_to_say' })}>
            <Minus aria-hidden="true" size={20} />
            {t('common.prefer_not_to_say')}
          </button>
        </SpokenAnswer>
      )}
    </div>
  );
}

function MonthPicker({ disabled, onPick }: { disabled: boolean; onPick: (month: string) => void }) {
  const { now, bundle } = useApp();
  const [year, setYear] = useState<number | null>(null);
  const thisYear = Number(now().slice(0, 4));
  const locale = bundle?.speechLang ?? 'en-IN';

  if (year === null) {
    const years = Array.from({ length: OLDEST_AGE - YOUNGEST_AGE + 1 }, (_, i) => thisYear - OLDEST_AGE + i);
    return (
      <div className="ll-grid ll-grid--three" role="group">
        {years.map((candidate) => (
          <button type="button" key={candidate} className="ll-tile ll-tile--compact" disabled={disabled} data-testid={`year-${candidate}`} onClick={() => setYear(candidate)}>
            <span className="ll-tile__label">{candidate}</span>
          </button>
        ))}
      </div>
    );
  }

  const format = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  return (
    <div className="ll-grid ll-grid--three" role="group">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
        const code = String(month).padStart(2, '0');
        return (
          <button type="button" key={code} className="ll-tile ll-tile--compact" disabled={disabled} data-testid={`month-${code}`} onClick={() => onPick(`${year}-${code}`)}>
            <span className="ll-tile__label">{format.format(new Date(`2026-${code}-01T00:00:00Z`))}</span>
          </button>
        );
      })}
    </div>
  );
}

function OptionTile({
  optionId,
  labelKey,
  pictureId,
  selected,
  disabled,
  onTap,
}: {
  optionId: string;
  labelKey: string;
  pictureId: string | null;
  selected?: boolean;
  disabled: boolean;
  onTap: () => void;
}) {
  const { t } = useApp();
  return (
    <button
      type="button"
      className={`ll-tile${selected ? ' is-selected' : ''}`}
      disabled={disabled}
      aria-pressed={selected}
      data-testid={`option-${optionId}`}
      onClick={onTap}
    >
      {selected && <span className="ll-tile__tick" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
      <Picture id={pictureId} />
      <span className="ll-tile__label">{t(labelKey)}</span>
    </button>
  );
}

function QuestionView({ step }: { step: QuestionStep }) {
  const { t, pack } = useApp();
  const { saving, run } = useSaveThen();
  const [picked, setPicked] = useState<string[]>([]);
  const question = pack?.questions.find((candidate) => candidate.question_id === step.question_id);
  const valueType = question?.value_type;
  useSpeakOnShow(step.prompt_key);

  const answer = (value: Answer) => void run((state, now) => recordAnswer(state, step.field_id, value, now));
  const choose = (value: AnswerValue) => answer({ state: 'answered', value });
  const toggle = (optionId: string) =>
    setPicked((current) => (current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId]));

  const submitMany = () => {
    const values = step.options.filter((o) => picked.includes(o.option_id)).flatMap((o) => o.value as string | string[]);
    choose(values);
  };

  return (
    <>
      <div className="ll-ask" data-testid="question" data-question={step.question_id} data-tier={step.tier}>
        <Picture id={question?.picture_id ?? null} size={56} />
        <h1 className="ll-prompt">{t(step.prompt_key)}</h1>
        <SpeakerButton itemKey={step.prompt_key} testId="replay-prompt" large />
      </div>
      {valueType === 'month' ? (
        <MonthPicker disabled={saving} onPick={choose} />
      ) : (
        <div className="ll-grid" role="group">
          {step.options.map((option) => (
            <OptionTile
              key={option.option_id}
              optionId={option.option_id}
              labelKey={option.label_key}
              pictureId={option.picture_id}
              disabled={saving}
              selected={valueType === 'multi_enum' ? picked.includes(option.option_id) : undefined}
              onTap={() => (valueType === 'multi_enum' ? toggle(option.option_id) : choose(option.value))}
            />
          ))}
        </div>
      )}
      {valueType === 'multi_enum' && (
        <button type="button" className="ll-action" disabled={saving || picked.length === 0} data-testid="next" onClick={submitMany}>
          {t('ui.next')}
        </button>
      )}
      {valueType === 'multi_enum' && t('common.none_of_these') !== '' && (
        <SpokenAnswer itemKey="common.none_of_these" speakId="speak-none-of-these">
          <button type="button" className="ll-action ll-action--quiet" disabled={saving} data-testid="answer-none-of-these" onClick={() => choose([])}>
            <Ban aria-hidden="true" size={20} />
            {t('common.none_of_these')}
          </button>
        </SpokenAnswer>
      )}
      <StandingAnswers step={step} disabled={saving} onAnswer={answer} />
    </>
  );
}

function InterestView({ questionId }: { questionId: string }) {
  const { t, pack } = useApp();
  const { saving, run } = useSaveThen();
  const [picked, setPicked] = useState<string[]>([]);
  const question = pack?.questions.find((candidate) => candidate.question_id === questionId);
  const promptKey = `prompt.${questionId}`;
  useSpeakOnShow(promptKey);

  return (
    <>
      <div className="ll-ask" data-testid="interest-cards">
        <h1 className="ll-prompt">{t(promptKey)}</h1>
        <SpeakerButton itemKey={promptKey} testId="replay-prompt" large />
      </div>
      <div className="ll-grid" role="group">
        {(question?.options ?? []).map((option) => (
          <OptionTile
            key={option.option_id}
            optionId={option.option_id}
            labelKey={`option.${option.option_id}`}
            pictureId={option.picture_id ?? null}
            disabled={saving}
            selected={picked.includes(option.option_id)}
            onTap={() =>
              setPicked((current) =>
                current.includes(option.option_id) ? current.filter((id) => id !== option.option_id) : [...current, option.option_id],
              )
            }
          />
        ))}
      </div>
      <button type="button" className="ll-action" disabled={saving} data-testid="next" onClick={() => void run((state, now) => finishInterestStep(state, picked, now))}>
        {t('ui.next')}
      </button>
    </>
  );
}

function WhyWeAskView({ matches }: { matches: number }) {
  const { t } = useApp();
  const { saving, run } = useSaveThen();
  useSpeakOnShow('ui.why_we_ask');
  return (
    <>
      <p className="ll-callout ll-count" data-testid="matches-so-far" data-count={matches}>
        <Compass aria-hidden="true" size={18} />
        {t('ui.matches_so_far', { count: matches })}
      </p>
      <div className="ll-ask" data-testid="why-we-ask">
        <h1 className="ll-prompt">{t('ui.why_we_ask')}</h1>
        <SpeakerButton itemKey="ui.why_we_ask" testId="replay-prompt" large />
      </div>
      <button type="button" className="ll-action" disabled={saving} data-testid="next" onClick={() => void run((state, now) => acknowledgeWhyWeAsk(state, now))}>
        {t('ui.next')}
      </button>
    </>
  );
}

export function InterviewScreen() {
  const { session, pack, now } = useApp();
  const router = useRouter();
  const input = session?.state.input;
  // `now` is a new function each render; the step only changes with the answers or the pack.
  const step = useMemo(() => (input && pack ? nextInterviewStep(input, pack, now()) : null), [input, pack]);

  useEffect(() => {
    if (step?.type === 'done') router.replace('/matches');
  }, [router, step]);

  if (!step || step.type === 'done') return <Frame showBack>{null}</Frame>;
  return (
    <Frame showBack>
      {step.type === 'question' && <QuestionView key={step.question_id} step={step} />}
      {step.type === 'interest_cards' && <InterestView questionId={step.question_id} />}
      {step.type === 'why_we_ask' && <WhyWeAskView matches={step.counts.eligible + step.counts.near + step.counts.need_info} />}
    </Frame>
  );
}
