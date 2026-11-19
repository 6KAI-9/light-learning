import { describe, expect, test } from 'vitest';
import { packNameClip, unpackNameClip } from './name-clip';

describe('[row 38] name clip packing', () => {
  test('length, type and audio come back as they went in', () => {
    const clip = { ms: 2750, mime: 'audio/webm;codecs=opus', bytes: Uint8Array.from([1, 2, 3, 250]) };
    expect(unpackNameClip(packNameClip(clip))).toEqual(clip);
  });
  test('a truncated record reads as no clip', () => {
    expect(unpackNameClip(Uint8Array.from([0, 0]))).toBeNull();
    expect(unpackNameClip(Uint8Array.from([0, 0, 0, 1, 9, 65]))).toBeNull();
  });
});
