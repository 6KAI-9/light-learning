import { describe, expect, test } from 'vitest';
import type { SpokenLine } from '../language';
import { createVoiceChain, type VoicePlayer } from './index';
import { playSequence } from './sequence';

const line = (key: string, deviceText: string | null = key): SpokenLine => ({ key, lang: 'en-IN', deviceText, clipUrl: null });

function instantPlayer(): { player: VoicePlayer; said: string[] } {
  const said: string[] = [];
  return {
    said,
    player: {
      start(spoken, onEnd) {
        said.push(spoken.deviceText ?? '');
        queueMicrotask(onEnd);
        return Promise.resolve();
      },
      stop() {},
    },
  };
}

const idle: VoicePlayer = { start: () => Promise.reject(new Error('none')), stop() {} };

describe('playSequence (FAM-1, VOI-3)', () => {
  test('[row 12] speaks each sentence whole, in order, one utterance each', async () => {
    const device = instantPlayer();
    const voice = createVoiceChain({ device: device.player, clip: idle });
    const done = await playSequence(voice, [line('a', 'Asha has looked.'), line('b', 'The best match is X.'), line('c', 'Help Asha.')]);
    expect(done).toBe(true);
    expect(device.said).toEqual(['Asha has looked.', 'The best match is X.', 'Help Asha.']);
  });

  test('[row 12] sentences with no sound still move on, so the summary never stalls', async () => {
    const voice = createVoiceChain({ device: idle, clip: idle });
    await expect(playSequence(voice, [line('a'), line('b', null)])).resolves.toBe(true);
  });

  test('stops when something else takes over the voice', async () => {
    const voice = createVoiceChain({ device: { start: () => new Promise(() => undefined), stop() {} }, clip: idle });
    const pending = playSequence(voice, [line('a'), line('b')]);
    voice.say(line('other'));
    await expect(pending).resolves.toBe(false);
  });

  test('[row 19] a sequence of clip items plays one clip per sentence, never joined, before device speech', async () => {
    const clips: string[] = [];
    const clip: VoicePlayer = {
      start(spoken, onEnd) {
        clips.push(spoken.clipUrl ?? '');
        queueMicrotask(onEnd);
        return Promise.resolve();
      },
      stop() {},
    };
    const device = instantPlayer();
    const voice = createVoiceChain({ device: device.player, clip });
    const withClip = (key: string): SpokenLine => ({ ...line(key), clipUrl: `/packs/p/audio/${key}.mp3` });
    await expect(playSequence(voice, [withClip('a'), withClip('b')])).resolves.toBe(true);
    expect(clips).toEqual(['/packs/p/audio/a.mp3', '/packs/p/audio/b.mp3']);
    expect(device.said).toEqual([]);
  });
});
