// Profile vault (CONTRACTS §1.9, PRO-2, PRO-3), using the browser's Web Crypto API.
// Threat model (ROADMAP §12): this stops a sibling, not a forensic attacker. A 4-digit PIN has only
// 10,000 values, so a copy of storage can be brute-forced whatever the iteration count.
import { isAllowedPhoto, readPhotoHeader } from './photo';

const VERSION = 1;
const ALGORITHM = 'AES-GCM';
const KDF_NAME = 'PBKDF2';
const KDF_HASH = 'SHA-256';
const SALT_BYTES = 16;
const IV_BYTES = 12;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 5_000_000;
const CHUNK_BYTES = 0x8000;
const PIN = /^\d{4}$/;

/** ADR-0020. Each block records the value it used. Unlock time still needs a check on the test phone. */
export const KDF_ITERATIONS = 250_000;

export type RecordKind = 'state' | 'name_clip' | 'photo';

export interface SealedBlock {
  version: number;
  kind: RecordKind;
  profile_id: string;
  kdf: { name: string; hash: string; iterations: number };
  salt: string;
  iv: string;
  ciphertext: string;
}
export interface PickerData {
  profile_id: string;
  first_name: string;
  picture: string;
  last_used_at: string | null;
}
/** Held in memory for one unlocked session. The key cannot be exported. */
export interface VaultSession {
  profile_id: string;
  key: CryptoKey;
  salt: string;
  iterations: number;
}
export type UnlockResult<T> =
  | { ok: true; state: T; session: VaultSession }
  | { ok: false; reason: 'wrong_pin' | 'corrupt' };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += CHUNK_BYTES) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK_BYTES));
  }
  return btoa(binary);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}

const randomBytes = (length: number): Uint8Array<ArrayBuffer> => crypto.getRandomValues(new Uint8Array(length));

/** Binds a record to its profile and kind, so blocks can't be swapped between them. */
const boundData = (kind: RecordKind, profileId: string): Uint8Array<ArrayBuffer> =>
  encoder.encode(`light-learning|v${VERSION}|${kind}|${profileId}`);

async function deriveKey(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(pin), KDF_NAME, false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: KDF_NAME, hash: KDF_HASH, salt, iterations },
    material,
    { name: ALGORITHM, length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function seal(session: VaultSession, kind: RecordKind, plaintext: Uint8Array<ArrayBuffer>): Promise<SealedBlock> {
  const iv = randomBytes(IV_BYTES);
  const additionalData = boundData(kind, session.profile_id);
  const ciphertext = await crypto.subtle.encrypt({ name: ALGORITHM, iv, additionalData }, session.key, plaintext);
  return {
    version: VERSION,
    kind,
    profile_id: session.profile_id,
    kdf: { name: KDF_NAME, hash: KDF_HASH, iterations: session.iterations },
    salt: session.salt,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(ciphertext)),
  };
}

async function open(key: CryptoKey, block: SealedBlock, kind: RecordKind): Promise<Uint8Array | null> {
  try {
    const plaintext = await crypto.subtle.decrypt(
      { name: ALGORITHM, iv: fromBase64(block.iv), additionalData: boundData(kind, block.profile_id) },
      key,
      fromBase64(block.ciphertext),
    );
    return new Uint8Array(plaintext);
  } catch {
    return null;
  }
}

function decodedLength(text: unknown): number | null {
  if (typeof text !== 'string') return null;
  try {
    return atob(text).length;
  } catch {
    return null;
  }
}

function wellFormed(block: SealedBlock | null | undefined): block is SealedBlock {
  if (!block || block.version !== VERSION || block.kind !== 'state') return false;
  const { kdf } = block;
  return (
    typeof block.profile_id === 'string' &&
    kdf?.name === KDF_NAME &&
    kdf.hash === KDF_HASH &&
    Number.isSafeInteger(kdf.iterations) &&
    kdf.iterations >= MIN_ITERATIONS &&
    kdf.iterations <= MAX_ITERATIONS &&
    decodedLength(block.salt) === SALT_BYTES &&
    decodedLength(block.iv) === IV_BYTES &&
    decodedLength(block.ciphertext) !== null
  );
}

export function sealProfileState(session: VaultSession, state: unknown): Promise<SealedBlock> {
  return seal(session, 'state', encoder.encode(JSON.stringify(state)));
}

/** Plain data holds these four fields and nothing else (CONTRACTS §1.9), so a photo can never ride along. */
const pickerOnly = ({ profile_id, first_name, picture, last_used_at }: PickerData): PickerData => ({
  profile_id,
  first_name,
  picture,
  last_used_at,
});

export async function createProfileVault(pin: string, picker: PickerData, state: unknown) {
  if (!PIN.test(pin)) throw new RangeError('The PIN must be exactly 4 digits.');
  const plain = pickerOnly(picker);
  const saltBytes = randomBytes(SALT_BYTES);
  const salt = toBase64(saltBytes);
  const session: VaultSession = {
    profile_id: plain.profile_id,
    key: await deriveKey(pin, saltBytes, KDF_ITERATIONS),
    salt,
    iterations: KDF_ITERATIONS,
  };
  return { plain, salt, session, sealed: await sealProfileState(session, state) };
}

export async function unlockProfileVault<T = unknown>(pin: string, block: SealedBlock): Promise<UnlockResult<T>> {
  if (!wellFormed(block)) return { ok: false, reason: 'corrupt' };
  if (!PIN.test(pin)) return { ok: false, reason: 'wrong_pin' };
  const { iterations } = block.kdf;
  const key = await deriveKey(pin, fromBase64(block.salt), iterations);
  const plaintext = await open(key, block, 'state');
  // AES-GCM cannot tell a wrong key from altered data, so both read as a wrong PIN.
  if (!plaintext) return { ok: false, reason: 'wrong_pin' };
  return {
    ok: true,
    state: JSON.parse(decoder.decode(plaintext)) as T,
    session: { profile_id: block.profile_id, key, salt: block.salt, iterations },
  };
}

export function sealNameClip(session: VaultSession, clip: Uint8Array): Promise<SealedBlock> {
  return seal(session, 'name_clip', Uint8Array.from(clip));
}

/** The clip's bytes, or null if this record doesn't open with this session. */
export function openNameClip(session: VaultSession, record: SealedBlock): Promise<Uint8Array | null> {
  if (record.kind !== 'name_clip' || record.profile_id !== session.profile_id) return Promise.resolve(null);
  return open(session.key, record, 'name_clip');
}

/** Seals a student photo as its own record (PROF-1, ADR-0040). Throws a RangeError unless it is a square
 *  JPEG or WebP of at most 256 × 256 px. Deleting it is the storage provider's job: remove the record. */
export function sealPhoto(session: VaultSession, photo: Uint8Array): Promise<SealedBlock> {
  if (!isAllowedPhoto(readPhotoHeader(photo))) {
    return Promise.reject(new RangeError('A photo must be a square JPEG or WebP of at most 256 × 256 px.'));
  }
  return seal(session, 'photo', Uint8Array.from(photo));
}

/** The photo's bytes, or null if this record doesn't open with this session. */
export function openPhoto(session: VaultSession, record: SealedBlock): Promise<Uint8Array | null> {
  if (record.kind !== 'photo' || record.profile_id !== session.profile_id) return Promise.resolve(null);
  return open(session.key, record, 'photo');
}
