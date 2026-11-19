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
  const noClip: SpokenLine = { ...line, clipUrl: null };

  test('[row 19] an item with a clip asks for the clip before any device utterance', async () => {
    const device = player('starts');
    const clip = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
    voice.say(line);
    await settled(voice, ['speaking']);
    expect(voice.getStatus()).toEqual({ key: line.key, phase: 'speaking', route: 'clip' });
    expect(clip.started).toEqual([line.key]);
    expect(device.started).toEqual([]);
  });

  const slotted: SpokenLine = { ...line, slotted: true };

  test('[row 19] a slotted item with a clip and a working device voice speaks by device first, no clip', async () => {
    const device = player('starts');
    const clip = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
    voice.say(slotted);
    await settled(voice, ['speaking']);
    expect(voice.getStatus().route).toBe('device');
    expect(clip.started).toEqual([]);
  });

  test('[row 19] a slotted item whose device voice fails falls to its no-number clip within budget', async () => {
    const clip = player('starts');
    const voice = createVoiceChain({ device: player('fails').fake, clip: clip.fake });
    voice.say(slotted);
    await settled(voice, ['speaking']);
    expect(voice.getStatus().route).toBe('clip');
    expect(clip.started).toEqual([line.key]);
  });

  test('[row 19] a clip that fails falls to the phone voice at once', async () => {
    const device = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: player('fails').fake });
    voice.say(line);
    await settled(voice, ['speaking']);
    expect(voice.getStatus().route).toBe('device');
    expect(device.started).toEqual([line.key]);
  });

  test('[row 19] an item with no clip starts with the phone voice, unchanged', async () => {
    const device = player('starts');
    const clip = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
    voice.say(noClip);
    await settled(voice, ['speaking']);
    expect(voice.getStatus()).toEqual({ key: line.key, phase: 'speaking', route: 'device' });
    expect(clip.started).toEqual([]);
  });

  test('[row 19] a clip that is slow beyond the limit is abandoned at 1.5 s for the phone voice', async () => {
    vi.useFakeTimers();
    try {
      const device = player('starts');
      const clip = player('hangs');
      const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
      voice.say(line);
      await vi.advanceTimersByTimeAsync(1499);
      expect(device.started).toEqual([]);
      await vi.advanceTimersByTimeAsync(1);
      expect(device.started).toEqual([line.key]);
      expect(clip.stops()).toBeGreaterThan(0);
      expect(voice.getStatus().route).toBe('device');
    } finally {
      vi.useRealTimers();
    }
  });

  test('a device voice that never starts is abandoned at the time limit (no-clip item goes to text)', async () => {
    vi.useFakeTimers();
    try {
      const voice = createVoiceChain({ device: player('hangs').fake, clip: player('starts').fake });
      voice.say(noClip);
      await vi.advanceTimersByTimeAsync(1499);
      expect(voice.getStatus().phase).toBe('trying');
      await vi.advanceTimersByTimeAsync(1);
      expect(voice.getStatus()).toEqual({ key: line.key, phase: 'text_only', route: null });
    } finally {
      vi.useRealTimers();
    }
  });

  test('[row 19] say() returns at once, and every tier that hangs falls through to text within 1.5 s each', async () => {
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
      const device = player('starts');
      const clip = player('hangs');
      const voice = createVoiceChain({ device: device.fake, clip: clip.fake });
      voice.say(line);
      voice.say({ ...line, key: 'prompt.q_next', clipUrl: null, deviceText: null });
      await vi.advanceTimersByTimeAsync(2000);
      expect(voice.getStatus()).toEqual({ key: 'prompt.q_next', phase: 'text_only', route: null });
      expect(device.started).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  test('returns to idle when the sentence ends', async () => {
    const device = player('starts');
    const voice = createVoiceChain({ device: device.fake, clip: player('starts').fake });
    voice.say(noClip);
    await settled(voice, ['speaking']);
    device.end();
    expect(voice.getStatus().phase).toBe('idle');
  });
});
