// While a student is unlocked, their accessibility settings live in their vault, so a shared phone
// gives each student their own (A11Y-1). On lock the device's own settings come back.
import { useEffect, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { useUiSettings } from './ui-settings';

export function SessionSettingsBridge() {
  const { session, update } = useApp();
  const { bindSession } = useUiSettings();
  const latest = useRef({ session, update });
  latest.current = { session, update };
  const profileId = session?.profile.profile_id ?? null;

  useEffect(() => {
    const current = latest.current.session;
    if (!profileId || !current) return;
    bindSession({
      stored: current.state.ui,
      save: (settings) => {
        void latest.current.update((state) => ({ ...state, ui: settings }));
      },
    });
    return () => bindSession(null);
  }, [profileId, bindSession]);

  return null;
}
