import { describe, expect, test } from 'vitest';
import type { SpokenLine } from '../language';
import { createPromptGate } from './gate';
import { createVoiceChain, type VoicePlayer } from './index';

const line = (key: string): SpokenLine => ({ key, lang: 'en-IN', deviceText: key, clipUrl: null });
const idle: VoicePlayer = { start: () => Promise.reject(new Error('none')), stop() {} };

/** A device voice that says a line and ends it when `finish()` is called. */
function manualVoice() {
  const said: string[] = [];
  let end: () => void = () => undefined;
  const device: VoicePlayer = {
    start(spoken, onEnd) {
      said.push(spoken.key);
      end = onEnd;
      return Promise.resolve();
    },
    stop() {},
  };
  return { voice: createVoiceChain({ device, clip: idle }), said, finish: () => end() };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the context prompt gate (VOX-1)', () => {
  test('[row 52] a prompt plays once per screen visit, never again on a re-render', async () => {
    const { voice, said, finish } = manualVoice();
    const gate = createPromptGate(voice);
    gate.offer('home#1', [line('vox.locked.1')], false);
    await tick();
    finish();
    await tick();
    gate.offer('home#1', [line('vox.locked.1')], false);
    gate.offer('home#1', [line('vox.locked.1')], false);
    await tick();
    expect(said).toEqual(['vox.locked.1']);
    gate.offer('home#2', [line('vox.locked.2')], false);
    await tick();
    expect(said).toEqual(['vox.locked.1', 'vox.locked.2']);
  });

  test('[row 52] never over another prompt: it waits for the one playing to end', async () => {
    const { voice, said, finish } = manualVoice();
    const gate = createPromptGate(voice);
    voice.say(line('screen.prompt'));
    await tick();
    gate.offer('v1', [line('vox.locked.1')], false);
    await tick();
    expect(said).toEqual(['screen.prompt']);
    finish();
    await tick();
    expect(said).toEqual(['screen.prompt', 'vox.locked.1']);
  });

  test('[row 52] a muted profile hears nothing', async () => {
    const { voice, said } = manualVoice();
    const gate = createPromptGate(voice);
    gate.offer('v1', [line('vox.locked.1')], true);
    await tick();
    expect(said).toEqual([]);
  });

  test('[row 52] leaving the screen drops a prompt that was still waiting', async () => {
    const { voice, said, finish } = manualVoice();
    const gate = createPromptGate(voice);
    voice.say(line('screen.prompt'));
    await tick();
    gate.offer('v1', [line('vox.locked.1')], false);
    gate.cancel();
    finish();
    await tick();
    expect(said).toEqual(['screen.prompt']);
  });

  test('[row 52] the sentences of one prompt play whole and in order', async () => {
    const { voice, said, finish } = manualVoice();
    const gate = createPromptGate(voice);
    gate.offer('v1', [line('vox.complete.1'), line('vox.changed.1')], false);
    await tick();
    finish();
    await tick();
    expect(said).toEqual(['vox.complete.1', 'vox.changed.1']);
  });
});
