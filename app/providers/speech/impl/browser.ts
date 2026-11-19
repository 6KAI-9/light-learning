// Browser speech recognition. In Chrome the audio is sent to Google's service, which the screen says plainly.
import { ListenError, type SpeechIn } from '../index';

interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

const constructorOf = (): RecognitionCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export function createBrowserSpeechIn(): SpeechIn {
  let active: Recognition | null = null;
  return {
    supported: () => constructorOf() !== null,
    listen(lang) {
      const Ctor = constructorOf();
      if (!Ctor) return Promise.reject(new ListenError('failed'));
      return new Promise<string>((resolve, reject) => {
        const recognition = new Ctor();
        active = recognition;
        let heard = '';
        let failed: ListenError | null = null;
        recognition.lang = lang;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onresult = (event) => {
          heard = Array.from(event.results, (r) => r[0]?.transcript ?? '').join(' ').trim();
        };
        recognition.onerror = (event) => {
          failed = new ListenError(event.error === 'not-allowed' ? 'denied' : event.error === 'no-speech' ? 'no_speech' : event.error === 'network' ? 'offline' : 'failed');
        };
        recognition.onend = () => {
          active = null;
          if (failed) reject(failed);
          else if (heard) resolve(heard);
          else reject(new ListenError('no_speech'));
        };
        recognition.start();
      });
    },
    cancel() {
      active?.abort();
    },
  };
}
