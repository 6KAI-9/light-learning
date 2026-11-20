// "Read everything aloud" (A11Y-1): a screen that has a prompt but does not speak it by itself says it
// when the setting is on. It waits a tick so a prompt the screen already started is never talked over,
// and it only ever says one whole item from the language pack (VOI-3).
import { useEffect } from 'react';
import { useAppOptional } from '../state/AppContext';
import { useUiSettings } from './ui-settings';

export function useReadAloud(key: string | null): void {
  const app = useAppOptional();
  const { a11y } = useUiSettings();
  const ready = app?.bundle !== null && app?.bundle !== undefined;
  useEffect(() => {
    if (!key || !a11y.readAloud || !app || !ready) return;
    const timer = window.setTimeout(() => {
      const phase = app.services.voice.getStatus().phase;
      if (phase === 'speaking' || phase === 'trying') return;
      app.say(key);
    }, 0);
    return () => window.clearTimeout(timer);
    // The item key and the setting are what start it; `app` changes on every render.
  }, [key, a11y.readAloud, ready]);
}
