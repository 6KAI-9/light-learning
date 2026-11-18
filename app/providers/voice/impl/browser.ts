// Browser voice players: the phone's speech engine and a plain audio element.
import type { SpokenLine } from '../../language';
import { createVoiceChain, type VoiceOut, type VoicePlayer } from '../index';

const normalise = (lang: string) => lang.toLowerCase().replace('_', '-');

function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  const wanted = normalise(lang);
  const base = wanted.split('-')[0] ?? wanted;
  const matching = voices.filter((voice) => normalise(voice.lang).startsWith(base));
  return (
    matching.find((voice) => voice.localService && normalise(voice.lang) === wanted) ??
    matching.find((voice) => voice.localService) ??
    matching.find((voice) => normalise(voice.lang) === wanted) ??
    matching[0] ??
    null
  );
}

function createDevicePlayer(): VoicePlayer {
  // Chrome can drop an utterance that nothing references before it finishes.
  let current: SpeechSynthesisUtterance | null = null;
  return {
    start(line: SpokenLine, onEnd) {
      return new Promise((resolve, reject) => {
        if (!('speechSynthesis' in window) || line.deviceText === null) {
          reject(new Error('device speech is unavailable'));
          return;
        }
        const voices = window.speechSynthesis.getVoices();
        const voice = pickVoice(voices, line.lang);
        // An empty list can just mean the voices are still loading, so it is worth trying.
        if (voices.length > 0 && !voice) {
          reject(new Error(`no voice for ${line.lang}`));
          return;
        }
        const utterance = new SpeechSynthesisUtterance(line.deviceText);
        utterance.lang = voice?.lang ?? line.lang;
        if (voice) utterance.voice = voice;
        utterance.onstart = () => resolve();
        utterance.onend = () => {
          if (current === utterance) onEnd();
        };
        utterance.onerror = (event) => reject(new Error(event.error));
        current = utterance;
        window.speechSynthesis.speak(utterance);
      });
    },
    stop() {
      current = null;
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    },
  };
}

function createClipPlayer(): VoicePlayer {
  let current: HTMLAudioElement | null = null;
  return {
    async start(line: SpokenLine, onEnd) {
      if (line.clipUrl === null) throw new Error('this item has no clip');
      const audio = new Audio(line.clipUrl);
      current = audio;
      audio.addEventListener('ended', () => {
        if (current === audio) onEnd();
      });
      await audio.play();
    },
    stop() {
      current?.pause();
      current = null;
    },
  };
}

export function createBrowserVoice(): VoiceOut {
  // Asking early gives Android time to load its voice list before the first prompt.
  if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
  return createVoiceChain({ device: createDevicePlayer(), clip: createClipPlayer() });
}
