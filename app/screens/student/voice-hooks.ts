// Hooks that read the voice provider, kept apart from the screens' shared parts so the shell can use them.
import { useEffect, useSyncExternalStore } from 'react';
import type { SlotValues } from '../../providers/language';
import { useApp } from '../state/AppContext';

export function useVoiceStatus() {
  const { voice } = useApp().services;
  return useSyncExternalStore(voice.subscribe, voice.getStatus);
}

/** Speaks an item whenever it comes on screen (INT-1). */
export function useSpeakOnShow(key: string | null, values?: SlotValues) {
  const { say, bundle } = useApp();
  const signature = JSON.stringify(values ?? null);
  useEffect(() => {
    if (key) say(key, signature === 'null' ? undefined : (JSON.parse(signature) as SlotValues));
    // `say` changes on every render, so the spoken item itself is what triggers this.
  }, [key, signature, bundle]);
}
