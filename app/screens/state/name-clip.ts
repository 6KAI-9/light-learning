// What goes inside the sealed name-clip record (PRO-2, PRO-3): a small header with the clip length and
// type, then the audio. Core's vault encrypts the whole thing, so nothing here is readable on disk.
const HEADER_BYTES = 5;

export interface NameClip {
  ms: number;
  mime: string;
  bytes: Uint8Array;
}

export function packNameClip(clip: NameClip): Uint8Array {
  const mime = new TextEncoder().encode(clip.mime);
  const out = new Uint8Array(HEADER_BYTES + mime.length + clip.bytes.length);
  new DataView(out.buffer).setUint32(0, clip.ms);
  out[4] = mime.length;
  out.set(mime, HEADER_BYTES);
  out.set(clip.bytes, HEADER_BYTES + mime.length);
  return out;
}

export function unpackNameClip(packed: Uint8Array): NameClip | null {
  if (packed.length < HEADER_BYTES) return null;
  const mimeLength = packed[4] ?? 0;
  if (packed.length < HEADER_BYTES + mimeLength) return null;
  return {
    ms: new DataView(packed.buffer, packed.byteOffset).getUint32(0),
    mime: new TextDecoder().decode(packed.subarray(HEADER_BYTES, HEADER_BYTES + mimeLength)),
    bytes: packed.slice(HEADER_BYTES + mimeLength),
  };
}
