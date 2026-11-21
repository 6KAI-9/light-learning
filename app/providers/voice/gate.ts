// The rules around a context prompt (VOX-1, row 52): it plays once per screen visit, never over another
// prompt (it waits for that one to end), and never when the student has muted the voice.
import type { SpokenLine } from '../language';
import type { VoiceOut } from './index';
import { playSequence } from './sequence';

export interface PromptGate {
  /** Offers the lines for this visit. Ignored if this visit already had its prompt or the voice is muted. */
  offer(visit: string, lines: SpokenLine[], muted: boolean): void;
  /** Leaving the screen: a prompt still waiting for a free voice is dropped. */
  cancel(): void;
}

const busy = (voice: VoiceOut) => {
  const phase = voice.getStatus().phase;
  return phase === 'speaking' || phase === 'trying';
};

export function createPromptGate(voice: VoiceOut): PromptGate {
  const offered = new Set<string>();
  let stop: () => void = () => undefined;

  return {
    offer(visit, lines, muted) {
      if (offered.has(visit)) return;
      offered.add(visit);
      stop();
      if (muted || lines.length === 0) return;
      let cancelled = false;
      let unsubscribe: () => void = () => undefined;
      const begin = () => {
        unsubscribe();
        if (!cancelled) void playSequence(voice, lines, () => cancelled);
      };
      if (busy(voice)) {
        unsubscribe = voice.subscribe(() => {
          if (!busy(voice)) begin();
        });
      } else begin();
      stop = () => {
        cancelled = true;
        unsubscribe();
      };
    },
    cancel() {
      stop();
      stop = () => undefined;
    },
  };
}
