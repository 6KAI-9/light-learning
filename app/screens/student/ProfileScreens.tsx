// Profiles on a shared phone (PRO-1, PRO-2, row 2): the picker shows only a first name and
// a picture, and each profile opens with its own 4-digit PIN.
import { Delete, Plus, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { PickerData } from '../../core';
import { useLabel } from '../shell/labels';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { Frame, Heading, Picture, SpeakerButton, useSpeakOnShow } from './common';

const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const SHAPES = ['avatar_sun', 'avatar_tree', 'avatar_bird', 'avatar_lotus', 'avatar_star', 'avatar_kite'];
/** The people avatars (UI-3, ADR-0038), each with the words a screen reader says for it. */
const PEOPLE: Record<string, string> = {
  nt_asha: 'Person with a dark hoodie',
  nt_ravi: 'Person with sunglasses and a patterned shirt',
  nt_meena: 'Person with long hair and raised hands',
  nt_kiran: 'Person with sunglasses and a jacket',
  nt_anjali: 'Person with glasses and a patterned shirt',
  nt_gopal: 'Person with round glasses and a hooded top',
  nt_suresh: 'Person in a cap',
  nt_divya: 'Person with a bow in their hair',
  nt_anil: 'Person with hair in two buns',
  nt_padma: 'Person with two buns and sunglasses',
  nt_teja: 'Person with a beard',
  nt_vikram: 'Person with a goatee',
  nt_priya: 'Person with a bob haircut',
  nt_sunita: 'Person with a shaved side',
  nt_sita: 'Person with a bun and a tie',
  nt_venkat: 'Person with long wavy hair',
};
export const AVATARS = [...Object.keys(PEOPLE), ...SHAPES];
const avatarName = (id: string) => PEOPLE[id] ?? id.replace('avatar_', '');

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
          <Delete aria-hidden="true" />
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
        <Heading>{profile.first_name}</Heading>
      </div>
      <div className="ll-ask">
        <p className="ll-prompt">{t('ui.enter_pin')}</p>
        <SpeakerButton itemKey="ui.enter_pin" testId="replay-prompt" large />
      </div>
      {wrong && (
        <p className="ll-alert" role="alert" data-testid="wrong-pin">
          <TriangleAlert aria-hidden="true" size={20} />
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
  const label = useLabel();
  const router = useRouter();
  const [chosen, setChosen] = useState<PickerData | null>(null);
  useSpeakOnShow(chosen ? null : 'ui.create_profile');

  if (chosen) return <UnlockPanel profile={chosen} onCancel={() => setChosen(null)} />;
  if (profiles.length === 0) return <CreateProfileScreen />;

  return (
    <Frame>
      <Heading className="ll-prompt">{label('ui.who_is_using', 'Who is using this phone?')}</Heading>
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
        <Plus aria-hidden="true" size={20} />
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
        <Heading className="ll-prompt">{t(promptKey)}</Heading>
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
              aria-label={avatarName(avatar)}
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
          <TriangleAlert aria-hidden="true" size={20} />
          {t('ui.error_title')}
        </p>
      )}
    </Frame>
  );
}
