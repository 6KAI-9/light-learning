import { describe, expect, test, vi } from 'vitest';
import { createVoiceChain, type VoiceOut, type VoicePlayer } from './index';
import type { SpokenLine } from '../language';

const line: SpokenLine = { key: 'prompt.q_stage', lang: 'hi-IN', deviceText: 'पूरा वाक्य।', clipUrl: '/packs/lang-hi-v1/audio/a.mp3' };

type Behaviour = 'starts' | 'fails' | 'hangs';

function player(behaviour: Behaviour) {
  const started: string[] = [];
  let stops = 0;
  let finish: (() => void) | null = null;
  const fake: VoicePlayer = {
    start(spoken, onEnd) {
      started.push(spoken.key);
      finish = onEnd;
      if (behaviour === 'starts') return Promise.resolve();
      if (behaviour === 'fails') return Promise.reject(new Error('no voice'));
      return new Promise(() => undefined);
    },
    stop() {
      stops += 1;
    },
  };
  return { fake, started, stops: () => stops, end: () => finish?.() };
}

const settled = async (voice: VoiceOut, phases: string[]) => {
  await vi.waitFor(() => expect(phases).toContain(voice.getStatus().phase));
};

describe('voice chain (VOI-1, row 19)', () => {
  test('uses the phone voice when it starts', async () => {
    const device = player('starts');
    const clip = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
    voice.say(line);
    await settled(voice, ['speaking']);
    expect(voice.getStatus()).toEqual({ key: line.key, phase: 'speaking', route: 'device' });
    expect(clip.started).toEqual([]);
  });

  test('moves to the clip at once when the phone has no voice', async () => {
    const clip = player('starts');
    const voice = createVoiceChain({ device: player('fails').fake, clip: clip.fake });
    voice.say(line);
    await settled(voice, ['speaking']);
    expect(voice.getStatus().route).toBe('clip');
  });

  test('a voice that never starts is abandoned at the time limit', async () => {
    vi.useFakeTimers();
    try {
      const device = player('hangs');
      const clip = player('starts');
      const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
      voice.say(line);
      await vi.advanceTimersByTimeAsync(1499);
      expect(clip.started).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(clip.started).toEqual([line.key]);
      expect(voice.getStatus().route).toBe('clip');
    } finally {
      vi.useRealTimers();
    }
  });

  test('[row 19] say() returns at once, and a clip that hangs too falls through to text within 1.5 s of its turn', async () => {
    vi.useFakeTimers();
    try {
      const voice = createVoiceChain({ device: player('hangs').fake, clip: player('hangs').fake });
      const before = performance.now();
      voice.say(line);
      expect(performance.now() - before).toBeLessThan(50);
      expect(voice.getStatus().phase).toBe('trying');
      await vi.advanceTimersByTimeAsync(1500);
      expect(voice.getStatus().phase).toBe('trying');
      await vi.advanceTimersByTimeAsync(1500);
      expect(voice.getStatus()).toEqual({ key: line.key, phase: 'text_only', route: null });
    } finally {
      vi.useRealTimers();
    }
  });

  test('with nothing playable the screen is left as text and pictures', async () => {
    const voice = createVoiceChain({ device: player('fails').fake, clip: player('fails').fake });
    voice.say(line);
    await settled(voice, ['text_only']);
    expect(voice.getStatus()).toEqual({ key: line.key, phase: 'text_only', route: null });
  });

  test('an item with no voice route goes straight to text', async () => {
    const device = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: player('starts').fake });
    voice.say({ ...line, deviceText: null, clipUrl: null });
    await settled(voice, ['text_only']);
    expect(device.started).toEqual([]);
  });

  test('a new prompt replaces one that is still trying to start', async () => {
    vi.useFakeTimers();
    try {
      const device = player('hangs');
      const clip = player('starts');
      const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
      voice.say(line);
      voice.say({ ...line, key: 'prompt.q_next', clipUrl: null, deviceText: null });
      await vi.advanceTimersByTimeAsync(2000);
      expect(voice.getStatus()).toEqual({ key: 'prompt.q_next', phase: 'text_only', route: null });
      expect(clip.started).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  test('returns to idle when the sentence ends', async () => {
    const device = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: player('starts').fake });
    voice.say(line);
    await settled(voice, ['speaking']);
    device.end();
    expect(voice.getStatus().phase).toBe('idle');
  });
});
