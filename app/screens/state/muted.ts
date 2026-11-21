// Whether the voice is muted right now (VOX-1). An unlocked student's own setting lives in their vault and is already in
// hand on the first render after unlocking; before that, the device's setting applies.
import { useUiSettings } from '../shell/ui-settings';
import { useAppOptional } from './AppContext';

export function useMuted(): boolean {
  const { a11y } = useUiSettings();
  const session = useAppOptional()?.session ?? null;
  return session ? (session.state.ui?.muted ?? a11y.muted) : a11y.muted;
}
