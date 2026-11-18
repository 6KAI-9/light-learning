// Plays whole sentences one after another through the voice chain (VOI-3): each sentence is its own
// utterance, never joined to another. A sentence with no sound moves on at once, since the text is
// already on screen.
import type { SpokenLine } from '../language';
import type { VoiceOut } from './index';

/** Resolves true if every sentence was reached, false if something else interrupted (a new prompt, stop). */
export function playSequence(voice: VoiceOut, lines: SpokenLine[], isCancelled: () => boolean = () => false): Promise<boolean> {
  return new Promise((resolve) => {
    let position = 0;
    let unsubscribe: () => void = () => undefined;
    const finish = (completed: boolean) => {
      unsubscribe();
      resolve(completed);
    };
    const next = () => {
      if (isCancelled()) return finish(false);
      const line = lines[position];
      if (!line) return finish(true);
      voice.say(line);
    };
    unsubscribe = voice.subscribe(() => {
      const status = voice.getStatus();
      const line = lines[position];
      if (!line) return;
      if (status.key !== line.key) return finish(false);
      if (status.phase === 'text_only' || status.phase === 'idle') {
        position += 1;
        next();
      }
    });
    if (lines.length === 0) finish(true);
    else next();
  });
}
