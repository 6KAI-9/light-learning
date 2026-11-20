import { describe, expect, test } from 'vitest';
import type { SpokenLine } from '../../providers/language';
import type { VoiceOut, VoiceStatus } from '../../providers/voice';
import { readWhenFree } from './read-aloud';

/** A voice that says every line at once, then finishes, and lets a test hold it busy. */
function fakeVoice() {
  let status: VoiceStatus = { key: null, phase: 'idle', route: null };
  const listeners = new Set<() => void>();
  const said: string[] = [];
  const set = (next: VoiceStatus) => {
    status = next;
    listeners.forEach((listener) => listener());
  };
  const voice: VoiceOut = {
    say(line) {
      said.push(line.key);
      set({ key: line.key, phase: 'speaking', route: 'device' });
      set({ key: line.key, phase: 'idle', route: 'device' });
    },
    stop: () => undefined,
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return { voice, said, set };
}

const line = (key: string): SpokenLine => ({ key, lang: 'en-IN', deviceText: `Sentence ${key}.`, clipUrl: null });

describe('readWhenFree (A11Y-1 read everything aloud)', () => {
  test('[row 45] says each whole sentence in order when nothing is playing', () => {
    const { voice, said } = fakeVoice();
    readWhenFree(voice, [line('a'), line('b')]);
    expect(said).toEqual(['a', 'b']);
  });

  test('[row 45] never talks over a prompt: waits until it ends, then speaks once', () => {
    const { voice, said, set } = fakeVoice();
    set({ key: 'prompt', phase: 'speaking', route: 'device' });
    readWhenFree(voice, [line('a')]);
    expect(said).toEqual([]);
    set({ key: 'prompt', phase: 'idle', route: 'device' });
    expect(said).toEqual(['a']);
    set({ key: 'prompt', phase: 'idle', route: 'device' });
    expect(said).toEqual(['a']);
  });

  test('[row 45] a cancelled read (setting turned off, screen left) stays silent', () => {
    const { voice, said, set } = fakeVoice();
    set({ key: 'prompt', phase: 'trying', route: null });
    const cancel = readWhenFree(voice, [line('a')]);
    cancel();
    set({ key: 'prompt', phase: 'idle', route: null });
    expect(said).toEqual([]);
  });

  test('[row 45] nothing to say means nothing plays', () => {
    const { voice, said } = fakeVoice();
    readWhenFree(voice, []);
    expect(said).toEqual([]);
  });
});
