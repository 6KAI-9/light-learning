// Profiles on a shared phone (PRO-1, PRO-2, row 2): the picker shows only a first name and
// a picture, and each profile opens with its own 4-digit PIN. Signing up is in SignUpScreen.tsx.
import { CircleHelp, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { PickerData } from '../../core';
import { useLabel } from '../shell/labels';
import { useRouter } from '../router';
import { useApp } from '../state/AppContext';
import { useVox } from '../state/vox';
import { Frame, Heading, Picture, SpeakerButton, useSpeakOnShow } from './common';
import { PinPad } from './PinPad';
import { CreateProfileScreen } from './SignUpScreen';

export { AVATARS } from './avatars';

function UnlockPanel({ profile, onCancel }: { profile: PickerData; onCancel: () => void }) {
  const { unlock, t, say } = useApp();
  const label = useLabel();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [forgot, setForgot] = useState(false);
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
      <button type="button" className="ll-textbtn" aria-expanded={forgot} data-testid="forgot-pin" onClick={() => setForgot((open) => !open)}>
        <CircleHelp aria-hidden="true" size={18} />
        {label('ui.forgot_pin', 'Forgot PIN?')}
      </button>
      {forgot && (
        <p className="ll-callout" data-testid="forgot-pin-help">
          {label('ui.forgot_pin_help', 'Your profile cannot be recovered without your PIN. Later, a teacher will be able to help you restore it online.')}
        </p>
      )}
      <button type="button" className="ll-action ll-action--quiet" data-testid="unlock-cancel" onClick={onCancel}>
        {t('ui.back')}
      </button>
    </Frame>
  );
}

/** The picker: an avatar and a first name for each profile, nothing else (AUTH-2). The auth card holds the sign-up link. */
export function ProfilesScreen() {
  const { profiles } = useApp();
  const label = useLabel();
  const [chosen, setChosen] = useState<PickerData | null>(null);
  // The picker says "welcome back"; it never offers a profile to someone who has one (VOX-1, row 52).
  useVox();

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
    </Frame>
  );
}
