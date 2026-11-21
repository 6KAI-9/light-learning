// The mute button (VOX-1): on every student screen. Muting stops the voice from speaking by itself; a
// tap on a speaker button still plays. The choice is kept per student in their vault (A11ySettings.muted).
import { Volume2, VolumeOff } from 'lucide-react';
import { useMuted } from '../state/muted';
import { useLabel } from './labels';
import { useUiSettings } from './ui-settings';

export function VoiceToggle() {
  const label = useLabel();
  const { setA11y } = useUiSettings();
  const muted = useMuted();
  const Icon = muted ? VolumeOff : Volume2;
  return (
    <button
      type="button"
      className="ll-icon-button ll-voice-toggle"
      aria-label={muted ? label('ui.voice_unmute', 'Unmute voice') : label('ui.voice_mute', 'Mute voice')}
      data-testid="voice-mute"
      data-muted={muted}
      onClick={() => setA11y({ muted: !muted }, muted ? label('ui.voice_on', 'Voice on') : label('ui.voice_muted', 'Voice muted'))}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}
