// Profiles on a shared phone (PRO-1, PRO-2, row 2): the picker shows only a first name and
// a picture, and each profile opens with its own 4-digit PIN.
import { useState } from 'react';
import type { PickerData } from '../../core';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { Frame, Picture, SpeakerButton, useSpeakOnShow } from './common';

const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
export const AVATARS = ['avatar_sun', 'avatar_tree', 'avatar_bird', 'avatar_lotus', 'avatar_star', 'avatar_kite'];

function PinPad({ busy, onComplete }: { busy: boolean; onComplete: (pin: string) => void }) {
  const { t } = useApp();
  const [pin, setPin] = useState('');

  const press = (digit: string) => {
    if (busy) return;
    const next = pin + digit;
    if (next.length < PIN_LENGTH) {
      setPin(next);
      return;
    }
    setPin('');
    onComplete(next);
  };

  return (
    <div className="ll-pin">
      <div className="ll-pin__dots" role="img" aria-label={`${pin.length} / ${PIN_LENGTH}`} data-testid="pin-dots" data-length={pin.length}>
        {Array.from({ length: PIN_LENGTH }, (_, position) => (
          <span key={position} className={position < pin.length ? 'is-filled' : ''} />
        ))}
      </div>
      <div className="ll-pin__keys">
        {KEYS.map((digit) => (
          <button type="button" key={digit} disabled={busy} data-testid={`pin-key-${digit}`} onClick={() => press(digit)}>
            {digit}
          </button>
        ))}
        <button type="button" disabled={busy || pin.length === 0} aria-label={t('ui.back')} data-testid="pin-erase" onClick={() => setPin(pin.slice(0, -1))}>
          ⌫
        </button>
        <button type="button" disabled={busy} data-testid="pin-key-0" onClick={() => press('0')}>
          0
        </button>
      </div>
    </div>
  );
}

function UnlockPanel({ profile, onCancel }: { profile: PickerData; onCancel: () => void }) {
  const { unlock, t, say } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  useSpeakOnShow('ui.enter_pin');

  const submit = async (pin: string) => {
    setBusy(true);
    setWrong(false);
    const opened = await unlock(profile, pin).catch(() => false);
    setBusy(false);
    if (opened) {
      router.replace('/home');
      return;
    }
    setWrong(true);
    say('ui.wrong_pin');
  };

  return (
    <Frame>
      <div className="ll-who">
        <Picture id={profile.picture} size={64} />
        <h1>{profile.first_name}</h1>
      </div>
      <div className="ll-ask">
        <p className="ll-prompt">{t('ui.enter_pin')}</p>
        <SpeakerButton itemKey="ui.enter_pin" testId="replay-prompt" large />
      </div>
      {wrong && (
        <p className="ll-alert" role="alert" data-testid="wrong-pin">
          <span aria-hidden="true">! </span>
          {t('ui.wrong_pin')}
        </p>
      )}
      <PinPad busy={busy} onComplete={(pin) => void submit(pin)} />
      <button type="button" className="ll-action ll-action--quiet" data-testid="unlock-cancel" onClick={onCancel}>
        {t('ui.back')}
      </button>
    </Frame>
  );
}

export function ProfilesScreen() {
  const { profiles, t } = useApp();
  const router = useRouter();
  const [chosen, setChosen] = useState<PickerData | null>(null);
  useSpeakOnShow(chosen ? null : 'ui.create_profile');

  if (chosen) return <UnlockPanel profile={chosen} onCancel={() => setChosen(null)} />;
  if (profiles.length === 0) return <CreateProfileScreen />;

  return (
    <Frame>
      <h1 className="ll-prompt">{t('ui.app_name')}</h1>
      <div className="ll-grid" role="group">
        {profiles.map((profile) => (
          <button
            type="button"
            key={profile.profile_id}
            className="ll-tile"
            data-testid={`profile-${profile.first_name}`}
            onClick={() => setChosen(profile)}
          >
            <Picture id={profile.picture} />
            <span className="ll-tile__label">{profile.first_name}</span>
          </button>
        ))}
      </div>
      <button type="button" className="ll-action ll-action--quiet" data-testid="new-profile" onClick={() => router.go('/profiles/new')}>
        <span aria-hidden="true">+ </span>
        {t('ui.create_profile')}
      </button>
    </Frame>
  );
}

export function CreateProfileScreen() {
  const { createProfile, t } = useApp();
  const router = useRouter();
  const [step, setStep] = useState<'name' | 'picture' | 'pin'>('name');
  const [name, setName] = useState('');
  const [picture, setPicture] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const promptKey = step === 'name' ? 'ui.first_name' : step === 'picture' ? 'ui.choose_picture' : 'ui.enter_pin';
  useSpeakOnShow(promptKey);

  const finish = async (pin: string) => {
    if (!picture) return;
    setBusy(true);
    setFailed(false);
    try {
      await createProfile(name.trim(), picture, pin);
      router.replace('/home');
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Frame>
      <div className="ll-ask">
        <h1 className="ll-prompt">{t(promptKey)}</h1>
        <SpeakerButton itemKey={promptKey} testId="replay-prompt" large />
      </div>
      {step === 'name' && (
        <>
          <input
            className="ll-input"
            value={name}
            maxLength={30}
            autoComplete="off"
            aria-label={t('ui.first_name')}
            data-testid="first-name"
            onChange={(event) => setName(event.target.value)}
          />
          <button type="button" className="ll-action" disabled={name.trim() === ''} data-testid="next" onClick={() => setStep('picture')}>
            {t('ui.next')}
          </button>
        </>
      )}
      {step === 'picture' && (
        <div className="ll-grid ll-grid--three" role="group">
          {AVATARS.map((avatar) => (
            <button
              type="button"
              key={avatar}
              className="ll-tile"
              aria-label={avatar.replace('avatar_', '')}
              data-testid={avatar}
              onClick={() => {
                setPicture(avatar);
                setStep('pin');
              }}
            >
              <Picture id={avatar} />
            </button>
          ))}
        </div>
      )}
      {step === 'pin' && <PinPad busy={busy} onComplete={(pin) => void finish(pin)} />}
      {failed && (
        <p className="ll-alert" role="alert">
          <span aria-hidden="true">! </span>
          {t('ui.error_title')}
        </p>
      )}
    </Frame>
  );
}
