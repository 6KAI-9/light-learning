// Hooks that read the voice provider, kept apart from the screens' shared parts so the shell can use them.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { SlotValues } from '../../providers/language';
import { useApp } from '../state/AppContext';
import { useMuted } from '../state/muted';

export function useVoiceStatus() {
  const { voice } = useApp().services;
  return useSyncExternalStore(voice.subscribe, voice.getStatus);
}

/** Speaks an item whenever it comes on screen (INT-1). */
export function useSpeakOnShow(key: string | null, values?: SlotValues) {
  const { say, bundle } = useApp();
  // Unmuting must not make a screen speak again, so the mute setting is read, not watched.
  const mutedNow = useMuted();
  const muted = useRef(mutedNow);
  muted.current = mutedNow;
  const signature = JSON.stringify(values ?? null);
  useEffect(() => {
    if (key && !muted.current) say(key, signature === 'null' ? undefined : (JSON.parse(signature) as SlotValues));
    // `say` changes on every render, so the spoken item itself is what triggers this.
  }, [key, signature, bundle]);
}
