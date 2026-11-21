// "Read everything aloud" (A11Y-1): a screen that does not speak a prompt by itself says its main
// content, once per visit, when the setting is on. Only whole pack items are spoken, one utterance
// each (VOI-3), and never over a prompt that is already playing: it waits for that one to end.
import { useEffect, useRef, useState } from 'react';
import type { LanguageBundle, SlotValues, SpokenLine } from '../../providers/language';
import type { VoiceOut } from '../../providers/voice';
import { playSequence } from '../../providers/voice/sequence';
import { useAppOptional } from '../state/AppContext';
import { useMuted } from '../state/muted';
import { useUiSettings } from './ui-settings';

export interface ReadItem {
  key: string;
  values?: SlotValues;
}

/** Starts the lines when the voice is free, or as soon as it becomes free. Returns a function that cancels. */
export function readWhenFree(voice: VoiceOut, lines: SpokenLine[]): () => void {
  let cancelled = false;
  let unsubscribe: () => void = () => undefined;
  const busy = () => {
    const phase = voice.getStatus().phase;
    return phase === 'speaking' || phase === 'trying';
  };
  const begin = () => {
    unsubscribe();
    if (!cancelled && lines.length > 0) void playSequence(voice, lines, () => cancelled);
  };
  if (busy()) {
    unsubscribe = voice.subscribe(() => {
      if (!busy()) begin();
    });
  } else begin();
  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export function useReadAloud(items: ReadItem[] | null): void {
  const app = useAppOptional();
  const { a11y } = useUiSettings();
  const muted = useMuted();
  // Before a language is chosen the page reads from the English pack; the language picker still speaks each option itself.
  const [english, setEnglish] = useState<LanguageBundle | null>(null);
  const chosen = app?.bundle ?? null;
  const loadEnglish = app?.loadFamilyBundle;
  const wantsEnglish = a11y.readAloud && chosen === null && app?.index != null;
  useEffect(() => {
    if (!wantsEnglish || english || !loadEnglish) return;
    let active = true;
    void loadEnglish('en').then(
      (loaded) => active && setEnglish(loaded),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [wantsEnglish, english, loadEnglish]);
  const bundle = chosen ?? english;
  const signature = items ? JSON.stringify(items) : null;
  const started = useRef(false);

  useEffect(() => {
    if (!a11y.readAloud) {
      started.current = false;
      return;
    }
    if (muted) return;
    // Once per visit: later changes to the content (a dismissed notice) do not read the screen again.
    if (!app || !bundle || !items || signature === null || started.current) return;
    // A tick lets the screen's own prompt start first, so this one queues behind it.
    let cancel: () => void = () => undefined;
    const timer = window.setTimeout(() => {
      started.current = true;
      const lines = items.filter((item) => bundle.has(item.key)).map((item) => bundle.spoken(item.key, item.values));
      cancel = readWhenFree(app.services.voice, lines);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      cancel();
    };
    // The screen's content and the setting start it; `app` and `items` change on every render.
  }, [signature, a11y.readAloud, muted, bundle]);
}
