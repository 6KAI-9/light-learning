import { describe, expect, test } from 'vitest';
import { readPhotoHeader } from './photo';
import {
  createProfileVault,
  openNameClip,
  openPhoto,
  sealNameClip,
  sealPhoto,
  unlockProfileVault,
  type PickerData,
  type SealedBlock,
} from './vault';

// Image headers are built by hand from the format specs (JPEG ITU T.81 markers; WebP RIFF with the
// VP8, VP8L and VP8X chunks), so the expected sizes come from the bytes we wrote, not from the parser.
const MARKER = new TextEncoder().encode('FIXTURE_PHOTO_MARKER');
const u16be = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const u16le = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const u24le = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
const u32le = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));

function jpeg(width: number, height: number, sofMarker = 0xc0): Uint8Array {
  const app0 = [0xff, 0xe0, ...u16be(16), ...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  const sof = [0xff, sofMarker, ...u16be(17), 8, ...u16be(height), ...u16be(width), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1];
  const sos = [0xff, 0xda, ...u16be(12), 3, 1, 0, 2, 0x11, 3, 0x11, 0, 0x3f, 0];
  return Uint8Array.from([0xff, 0xd8, ...app0, ...sof, ...sos, ...MARKER, 0xff, 0xd9]);
}

function riff(fourcc: string, chunk: number[]): Uint8Array {
  const body = [...ascii('WEBP'), ...ascii(fourcc), ...u32le(chunk.length), ...chunk];
  return Uint8Array.from([...ascii('RIFF'), ...u32le(body.length), ...body]);
}
const webpLossy = (w: number, h: number) =>
  riff('VP8 ', [0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, ...u16le(w), ...u16le(h), ...MARKER]);
const webpLossless = (w: number, h: number) => {
  const bits = (w - 1) | ((h - 1) << 14);
  return riff('VP8L', [0x2f, ...u32le(bits >>> 0), ...MARKER]);
};
const webpExtended = (w: number, h: number) => riff('VP8X', [0, 0, 0, 0, ...u24le(w - 1), ...u24le(h - 1)]);

const plain = (profile_id: string): PickerData => ({
  profile_id,
  first_name: 'Asha',
  picture: 'nt_01',
  last_used_at: '2026-11-21T10:00:00+05:30',
});
const bytes = (value: Uint8Array | null) => (value ? Array.from(value) : null);

/** Derives the key exactly as CONTRACTS §1.9 states it, independently of the vault module. */
async function contractSession(pin: string, salt: string, profile_id: string, iterations: number) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(salt), (c) => c.charCodeAt(0)), iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { profile_id, key, salt, iterations };
}

describe('[row 50] a student photo is its own sealed record of kind photo (PROF-1, ADR-0040)', () => {
  const photo = jpeg(256, 256);

  test('it round-trips under the session key, with a fresh IV per seal', async () => {
    const { session, sealed } = await createProfileVault('1234', plain('profile-a'), {});
    const first = await sealPhoto(session, photo);
    const second = await sealPhoto(session, photo);
    expect(first).toMatchObject({ kind: 'photo', profile_id: 'profile-a', salt: sealed.salt });
    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(bytes(await openPhoto(session, first))).toEqual(Array.from(photo));
  });

  test('the session from an unlock opens it', async () => {
    const created = await createProfileVault('1234', plain('profile-a'), {});
    const record = await sealPhoto(created.session, photo);
    const unlocked = await unlockProfileVault('1234', created.sealed);
    if (!unlocked.ok) throw new Error('should unlock');
    expect(bytes(await openPhoto(unlocked.session, record))).toEqual(Array.from(photo));
  });

  test('it cannot be read without the PIN: a wrong PIN gives wrong_pin, and a key from a wrong PIN opens nothing', async () => {
    const created = await createProfileVault('1234', plain('profile-a'), {});
    const record = await sealPhoto(created.session, photo);
    expect(await unlockProfileVault('9999', created.sealed)).toEqual({ ok: false, reason: 'wrong_pin' });
    const { iterations } = record.kdf;
    const wrong = await contractSession('9999', record.salt, 'profile-a', iterations);
    expect(await openPhoto(wrong, record)).toBeNull();
    const right = await contractSession('1234', record.salt, 'profile-a', iterations);
    expect(bytes(await openPhoto(right, record))).toEqual(Array.from(photo));
  });

  test('its bytes are not readable in storage', async () => {
    const { session } = await createProfileVault('1234', plain('profile-a'), {});
    const record = await sealPhoto(session, photo);
    const stored = JSON.stringify(record);
    expect(atob(record.ciphertext)).not.toContain('FIXTURE_PHOTO_MARKER');
    expect(atob(record.ciphertext)).not.toContain('JFIF');
    expect(stored).not.toContain('1234');
  });

  test('another profile\'s key cannot open it, even when relabelled', async () => {
    const a = await createProfileVault('1234', plain('profile-a'), {});
    const b = await createProfileVault('1234', plain('profile-b'), {});
    const record = await sealPhoto(a.session, photo);
    expect(await openPhoto(b.session, record)).toBeNull();
    expect(await openPhoto(b.session, { ...record, profile_id: 'profile-b' })).toBeNull();
  });
});

describe('[row 50] the photo record is bound to its kind (additional authenticated data, CONTRACTS §1.9)', () => {
  test('a photo does not open as state or as a name clip, even when relabelled', async () => {
    const { session } = await createProfileVault('1234', plain('profile-a'), {});
    const record = await sealPhoto(session, jpeg(64, 64));
    expect(await unlockProfileVault('1234', record)).toEqual({ ok: false, reason: 'corrupt' });
    expect(await unlockProfileVault('1234', { ...record, kind: 'state' })).toEqual({ ok: false, reason: 'wrong_pin' });
    expect(await openNameClip(session, record)).toBeNull();
    expect(await openNameClip(session, { ...record, kind: 'name_clip' })).toBeNull();
  });

  test('a state block or a name clip does not open as a photo, even when relabelled', async () => {
    const { session, sealed } = await createProfileVault('1234', plain('profile-a'), {});
    const clip = await sealNameClip(session, jpeg(64, 64));
    expect(await openPhoto(session, sealed)).toBeNull();
    expect(await openPhoto(session, { ...sealed, kind: 'photo' })).toBeNull();
    expect(await openPhoto(session, clip)).toBeNull();
    expect(await openPhoto(session, { ...clip, kind: 'photo' })).toBeNull();
  });

  test('a tampered photo record opens as nothing', async () => {
    const { session } = await createProfileVault('1234', plain('profile-a'), {});
    const record = await sealPhoto(session, jpeg(64, 64));
    const raw = Uint8Array.from(atob(record.ciphertext), (c) => c.charCodeAt(0));
    raw[0] = (raw[0] as number) ^ 1;
    const changed: SealedBlock = { ...record, ciphertext: btoa(String.fromCharCode(...raw)) };
    expect(await openPhoto(session, changed)).toBeNull();
    expect(await openPhoto(session, { ...record, iv: '%%%' })).toBeNull();
  });
});

describe('[row 50] the photo stays out of plain data (PROF-1, CONTRACTS §1.9)', () => {
  test('picker data carries only the four plain fields, never photo bytes', async () => {
    const photo = jpeg(256, 256);
    const sneaky = { ...plain('profile-a'), photo: btoa(String.fromCharCode(...photo)) } as PickerData;
    const created = await createProfileVault('1234', sneaky, {});
    await sealPhoto(created.session, photo);
    expect(Object.keys(created.plain).sort()).toEqual(['first_name', 'last_used_at', 'picture', 'profile_id']);
    expect(created.plain).toEqual(plain('profile-a'));
    expect(JSON.stringify(created.plain)).not.toContain(btoa(String.fromCharCode(...photo)).slice(0, 12));
  });
});

describe('[row 50] only a square JPEG or WebP of at most 256 × 256 px is sealed (CONTRACTS §1.9)', () => {
  test.each<[string, Uint8Array, { mime: string; width: number; height: number }]>([
    ['baseline JPEG', jpeg(256, 256), { mime: 'image/jpeg', width: 256, height: 256 }],
    ['progressive JPEG', jpeg(96, 96, 0xc2), { mime: 'image/jpeg', width: 96, height: 96 }],
    ['lossy WebP', webpLossy(256, 256), { mime: 'image/webp', width: 256, height: 256 }],
    ['lossless WebP', webpLossless(200, 200), { mime: 'image/webp', width: 200, height: 200 }],
    ['extended WebP', webpExtended(1, 1), { mime: 'image/webp', width: 1, height: 1 }],
  ])('a %s is read and accepted', async (_name, image, header) => {
    expect(readPhotoHeader(image)).toEqual(header);
    const { session } = await createProfileVault('1234', plain('profile-a'), {});
    expect(bytes(await openPhoto(session, await sealPhoto(session, image)))).toEqual(Array.from(image));
  });

  test.each<[string, Uint8Array]>([
    ['a JPEG larger than 256 px', jpeg(257, 257)],
    ['a JPEG that is not square', jpeg(256, 200)],
    ['a lossy WebP larger than 256 px', webpLossy(512, 512)],
    ['a lossless WebP that is not square', webpLossless(100, 120)],
    ['an extended WebP larger than 256 px', webpExtended(300, 300)],
    ['a PNG', Uint8Array.from([0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a, ...MARKER])],
    ['no bytes', new Uint8Array(0)],
    ['a JPEG cut off before its size', jpeg(64, 64).slice(0, 24)],
    ['a JPEG with no frame header', Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0, 2, 0xff, 0xd9])],
    ['a JPEG of width 0', jpeg(0, 0)],
    ['a WebP cut off in its chunk', webpLossy(64, 64).slice(0, 26)],
  ])('%s is refused', async (_name, image) => {
    const { session } = await createProfileVault('1234', plain('profile-a'), {});
    await expect(sealPhoto(session, image)).rejects.toThrow(RangeError);
  });
});
