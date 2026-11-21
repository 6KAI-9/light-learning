// Student sign-up (AUTH-2, row 48): works with the network off, because the account is a vault on this phone.
// One details screen (first name, a picture, birth month and year, class or stage), then a PIN typed twice.
// The month and stage are kept as the engine's own fields, so the interview never asks them again.
import { Check, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLabel } from '../shell/labels';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { AVATARS, avatarName } from './avatars';
import { MONTHS, birthYears, monthNamer } from './birth-options';
import { Frame, Heading, Picture, SpeakerButton, useSpeakOnShow } from './common';
import { useVox } from '../state/vox';
import { PinPad } from './PinPad';

export interface SignUpDetails {
  /** `YYYY-MM`, the engine's `f_birth_month`. */
  birth: string;
  /** A value of the pack's `f_education_stage` options. */
  stage: string;
}

type Phase = 'details' | 'pin' | 'confirm';

export function CreateProfileScreen() {
  const { createProfile, t, bundle, pack, now, profiles } = useApp();
  const label = useLabel();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('details');
  const [name, setName] = useState('');
  const [picture, setPicture] = useState<string | null>(null);
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [stage, setStage] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const promptKey = phase === 'details' ? 'ui.first_name' : phase === 'pin' ? 'ui.create_pin' : 'ui.confirm_pin';
  useSpeakOnShow(bundle?.has(promptKey) ? promptKey : phase === 'details' ? 'ui.first_name' : 'ui.enter_pin');
  // The welcome is for a phone with no profile; a second student signing up on a shared phone is not welcomed again.
  useVox(profiles.length === 0);

  const locale = bundle?.speechLang ?? 'en-IN';
  const thisYear = Number(now().slice(0, 4));
  const years = useMemo(() => birthYears(thisYear), [thisYear]);
  const monthName = useMemo(() => monthNamer(locale), [locale]);
  const stageQuestion = pack?.questions.find((question) => question.field_id === 'f_education_stage');
  const stages = (stageQuestion?.options ?? []).filter((option) => typeof option.value === 'string');
  const ready = name.trim() !== '' && picture !== null && month !== '' && year !== '' && stage !== '';

  const finish = async (confirmation: string) => {
    if (!picture) return;
    if (confirmation !== firstPin) {
      // The pad starts again from the first entry, so a slip never leaves a half-typed PIN behind.
      setMismatch(true);
      setFirstPin('');
      setPhase('pin');
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await createProfile(name.trim(), picture, confirmation, { birth: `${year}-${month}`, stage });
      router.replace('/home');
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Frame>
      <div className="ll-ask">
        <Heading className="ll-prompt">{phase === 'details' ? label('ui.signup_title', 'Make your profile') : phase === 'pin' ? label('ui.create_pin', 'Choose four numbers for your PIN.') : label('ui.confirm_pin', 'Type the same four numbers again.')}</Heading>
        <SpeakerButton itemKey={bundle?.has(promptKey) ? promptKey : 'ui.first_name'} testId="replay-prompt" large />
      </div>

      {phase === 'details' && (
        <form
          className="ll-form ll-form--flat"
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) setPhase('pin');
          }}
        >
          <label>
            {t('ui.first_name')}
            <input className="ll-input" value={name} maxLength={30} autoComplete="off" data-testid="first-name" onChange={(event) => setName(event.target.value)} />
          </label>

          <fieldset className="ll-fieldset">
            <legend>{t('ui.choose_picture')}</legend>
            <div className="ll-avatars" role="group">
              {AVATARS.map((avatar) => (
                <button
                  type="button"
                  key={avatar}
                  className={`ll-avatar${picture === avatar ? ' is-selected' : ''}`}
                  aria-label={avatarName(avatar)}
                  aria-pressed={picture === avatar}
                  data-testid={avatar}
                  onClick={() => setPicture(avatar)}
                >
                  <Picture id={avatar} size={56} />
                  {picture === avatar && (
                    <span className="ll-tile__tick" aria-hidden="true">
                      <Check size={14} strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="ll-pair">
            <label>
              {label('ui.birth_month', 'Birth month')}
              <select className="ll-input ll-select" value={month} onChange={(event) => setMonth(event.target.value)}>
                <option value="" />
                {MONTHS.map((code) => (
                  <option key={code} value={code}>
                    {monthName(code)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {label('ui.birth_year', 'Birth year')}
              <select className="ll-input ll-select" value={year} onChange={(event) => setYear(event.target.value)}>
                <option value="" />
                {years.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            {label('ui.class_or_stage', 'Class or stage')}
            <select className="ll-input ll-select" value={stage} onChange={(event) => setStage(event.target.value)}>
              <option value="" />
              {stages.map((option) => (
                <option key={option.option_id} value={String(option.value)}>
                  {t(`option.${option.option_id}`)}
                </option>
              ))}
            </select>
          </label>

          <button type="submit" className="ll-action" disabled={!ready} data-testid="next">
            {t('ui.next')}
          </button>
        </form>
      )}

      {phase !== 'details' && (
        <>
          {mismatch && phase === 'pin' && (
            <p className="ll-alert" role="alert" data-testid="pin-mismatch">
              <TriangleAlert aria-hidden="true" size={20} />
              {label('ui.pin_mismatch', 'The two PINs were not the same. Try again.')}
            </p>
          )}
          <PinPad
            key={phase}
            busy={busy}
            onComplete={(pin) => {
              if (phase === 'pin') {
                setMismatch(false);
                setFirstPin(pin);
                setPhase('confirm');
              } else void finish(pin);
            }}
          />
        </>
      )}
      {failed && (
        <p className="ll-alert" role="alert">
          <TriangleAlert aria-hidden="true" size={20} />
          {t('ui.error_title')}
        </p>
      )}
    </Frame>
  );
}
