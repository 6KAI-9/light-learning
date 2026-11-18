import { describe, expect, test } from 'vitest';
import {
  KDF_ITERATIONS,
  createProfileVault,
  openNameClip,
  sealNameClip,
  sealProfileState,
  unlockProfileVault,
  type SealedBlock,
} from './vault';

const plain = (profile_id: string, first_name: string) => ({
  profile_id,
  first_name,
  picture: 'pic_fixture',
  last_used_at: '2026-11-23T11:00:00+05:30',
});
const SECRET = { answers: { f_caste: 'FIXTURE_SECRET_CASTE' }, results: ['FIXTURE_SECRET_RESULT'] };
const decode = (text: string) => atob(text);

describe('[row 2] a profile opens only with its own PIN; this stops a sibling, not a forensic attacker (PRO-1, PRO-2)', () => {
  test('the right PIN returns the state, and a wrong PIN returns wrong_pin with no state', async () => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), SECRET);
    const opened = await unlockProfileVault('1234', sealed);
    expect(opened).toMatchObject({ ok: true, state: SECRET });
    const refused = await unlockProfileVault('9999', sealed);
    expect(refused).toEqual({ ok: false, reason: 'wrong_pin' });
  });

  test('student B cannot open student A with B\'s own PIN', async () => {
    const a = await createProfileVault('1111', plain('profile-a', 'Asha'), SECRET);
    await createProfileVault('2222', plain('profile-b', 'Bala'), { answers: {} });
    expect(await unlockProfileVault('2222', a.sealed)).toEqual({ ok: false, reason: 'wrong_pin' });
  });

  test('nothing secret is readable in what storage holds', async () => {
    const { sealed, salt } = await createProfileVault('1234', plain('profile-a', 'Asha'), SECRET);
    const stored = JSON.stringify(sealed);
    expect(stored).not.toContain('FIXTURE_SECRET');
    expect(stored).not.toContain('f_caste');
    expect(stored).not.toContain('1234');
    expect(decode(sealed.ciphertext)).not.toContain('FIXTURE_SECRET');
    expect(sealed.salt).toBe(salt);
  });

  test('picker data stays plain and separate from the sealed block', async () => {
    const created = await createProfileVault('1234', plain('profile-a', 'Asha'), SECRET);
    expect(created.plain).toEqual(plain('profile-a', 'Asha'));
    expect(JSON.stringify(created.sealed)).not.toContain('Asha');
  });

  test('uses the agreed key derivation and records it in the block', async () => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    expect(sealed.kdf).toEqual({ name: 'PBKDF2', hash: 'SHA-256', iterations: KDF_ITERATIONS });
    expect(atob(sealed.salt)).toHaveLength(16);
    expect(atob(sealed.iv)).toHaveLength(12);
  });

  test('the session key cannot be exported', async () => {
    const { session } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    expect(session.key.extractable).toBe(false);
  });

  test.each(['123', '12345', 'abcd', '12a4', ''])('a PIN of %j is refused at creation', async (pin) => {
    await expect(createProfileVault(pin, plain('profile-a', 'Asha'), {})).rejects.toThrow(RangeError);
  });

  test('a malformed PIN at unlock is just a wrong PIN', async () => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    expect(await unlockProfileVault('12', sealed)).toEqual({ ok: false, reason: 'wrong_pin' });
  });
});

describe('[row 2] sealing after each change (PRO-2)', () => {
  test('a re-sealed state unlocks to the new value, with a fresh IV each time', async () => {
    const { session, sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), { n: 1 });
    const first = await sealProfileState(session, { n: 2 });
    const second = await sealProfileState(session, { n: 2 });
    expect(first.iv).not.toBe(second.iv);
    expect(first.iv).not.toBe(sealed.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(first.salt).toBe(sealed.salt);
    expect(await unlockProfileVault('1234', second)).toMatchObject({ ok: true, state: { n: 2 } });
  });

  test('the session from an unlock can seal too', async () => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), { n: 1 });
    const opened = await unlockProfileVault('1234', sealed);
    if (!opened.ok) throw new Error('should unlock');
    const next = await sealProfileState(opened.session, { n: 3 });
    expect(await unlockProfileVault('1234', next)).toMatchObject({ ok: true, state: { n: 3 } });
  });

  test('two profiles with the same PIN get different salts and ciphertexts', async () => {
    const a = await createProfileVault('1234', plain('profile-a', 'Asha'), { n: 1 });
    const b = await createProfileVault('1234', plain('profile-b', 'Bala'), { n: 1 });
    expect(a.salt).not.toBe(b.salt);
    expect(a.sealed.ciphertext).not.toBe(b.sealed.ciphertext);
  });
});

describe('[row 2] a tampered or swapped block does not open (PRO-2)', () => {
  const flip = (text: string) => {
    const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    bytes[0] = (bytes[0] as number) ^ 1;
    return btoa(String.fromCharCode(...bytes));
  };

  test('changed ciphertext fails', async () => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), SECRET);
    const changed = { ...sealed, ciphertext: flip(sealed.ciphertext) };
    expect(await unlockProfileVault('1234', changed)).toEqual({ ok: false, reason: 'wrong_pin' });
  });

  test('a block relabelled for another profile fails', async () => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), SECRET);
    const moved: SealedBlock = { ...sealed, profile_id: 'profile-b' };
    expect(await unlockProfileVault('1234', moved)).toEqual({ ok: false, reason: 'wrong_pin' });
  });

  test.each<[string, (b: SealedBlock) => unknown]>([
    ['an unknown version', (b) => ({ ...b, version: 2 })],
    ['too few iterations', (b) => ({ ...b, kdf: { ...b.kdf, iterations: 1 } })],
    ['too many iterations', (b) => ({ ...b, kdf: { ...b.kdf, iterations: 1e12 } })],
    ['another algorithm', (b) => ({ ...b, kdf: { ...b.kdf, hash: 'SHA-1' } })],
    ['bad base64', (b) => ({ ...b, iv: '%%%' })],
    ['a short IV', (b) => ({ ...b, iv: btoa('short') })],
    ['a name clip offered as the state', (b) => ({ ...b, kind: 'name_clip' })],
    ['not a block at all', () => null],
  ])('%s is reported as corrupt', async (_name, change) => {
    const { sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    expect(await unlockProfileVault('1234', change(sealed) as SealedBlock)).toEqual({ ok: false, reason: 'corrupt' });
  });
});

describe('[row 38] the recorded name is its own encrypted record (PRO-3)', () => {
  const clip = Uint8Array.from({ length: 70_000 }, (_unused, i) => i % 251);

  test('it round-trips under the same key, separate from the state block', async () => {
    const { session, sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    const record = await sealNameClip(session, clip);
    expect(record.kind).toBe('name_clip');
    expect(record.ciphertext).not.toBe(sealed.ciphertext);
    expect(Array.from((await openNameClip(session, record)) as Uint8Array)).toEqual(Array.from(clip));
  });

  test('its audio bytes are not readable in storage', async () => {
    const { session } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    const marker = new TextEncoder().encode('FIXTURE_AUDIO_MARKER');
    const record = await sealNameClip(session, marker);
    expect(decode(record.ciphertext)).not.toContain('FIXTURE_AUDIO_MARKER');
  });

  test('another profile\'s key cannot open it', async () => {
    const a = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    const b = await createProfileVault('1234', plain('profile-b', 'Bala'), {});
    expect(await openNameClip(b.session, await sealNameClip(a.session, clip))).toBeNull();
  });

  test('a state block is not accepted as a clip, and a clip does not unlock as state', async () => {
    const { session, sealed } = await createProfileVault('1234', plain('profile-a', 'Asha'), {});
    expect(await openNameClip(session, sealed)).toBeNull();
    const record = await sealNameClip(session, clip);
    expect(await openNameClip(session, { ...record, kind: 'state' })).toBeNull();
    expect(await unlockProfileVault('1234', { ...record, kind: 'state' })).toEqual({ ok: false, reason: 'wrong_pin' });
  });
});
