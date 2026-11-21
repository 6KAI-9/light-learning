// Reads a student photo's format and size from its header (PROF-1, CONTRACTS §1.9). The vault seals
// only a square JPEG or WebP of at most 256 × 256 px. This reads headers only; it never decodes pixels.
export const PHOTO_MAX_PX = 256;

export interface PhotoHeader {
  mime: 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
}

const u16be = (b: Uint8Array, at: number) => ((b[at] ?? 0) << 8) | (b[at + 1] ?? 0);
const u16le = (b: Uint8Array, at: number) => (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8);
const u24le = (b: Uint8Array, at: number) => u16le(b, at) | ((b[at + 2] ?? 0) << 16);
const u32le = (b: Uint8Array, at: number) => (u24le(b, at) | ((b[at + 3] ?? 0) << 24)) >>> 0;
const ascii = (b: Uint8Array, at: number, length: number) => String.fromCharCode(...b.subarray(at, at + length));

/** Start-of-frame markers carry the image size (ITU T.81 B.2.2); C4, C8 and CC are not frames. */
const isFrameMarker = (m: number) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;
/** Markers that stand alone, with no length field. */
const isStandalone = (m: number) => m === 0x01 || (m >= 0xd0 && m <= 0xd8);

function jpegHeader(b: Uint8Array): PhotoHeader | null {
  let at = 2;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1] as number;
    if (marker === 0xff) {
      at += 1; // fill byte
      continue;
    }
    if (isStandalone(marker)) {
      at += 2;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return null; // scan data or end before any frame header
    if (isFrameMarker(marker)) {
      if (at + 9 > b.length) return null;
      return { mime: 'image/jpeg', height: u16be(b, at + 5), width: u16be(b, at + 7) };
    }
    const length = u16be(b, at + 2);
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}

function webpHeader(b: Uint8Array): PhotoHeader | null {
  const chunk = ascii(b, 12, 4);
  const data = 20;
  const size = (width: number, height: number): PhotoHeader => ({ mime: 'image/webp', width, height });
  if (chunk === 'VP8 ') {
    if (b.length < data + 10 || b[data + 3] !== 0x9d || b[data + 4] !== 0x01 || b[data + 5] !== 0x2a) return null;
    return size(u16le(b, data + 6) & 0x3fff, u16le(b, data + 8) & 0x3fff);
  }
  if (chunk === 'VP8L') {
    if (b.length < data + 5 || b[data] !== 0x2f) return null;
    const bits = u32le(b, data + 1);
    return size((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
  }
  if (chunk === 'VP8X') {
    if (b.length < data + 10) return null;
    return size(u24le(b, data + 4) + 1, u24le(b, data + 7) + 1);
  }
  return null;
}

/** The photo's type and size, or null if it isn't a JPEG or WebP whose header can be read. */
export function readPhotoHeader(bytes: Uint8Array): PhotoHeader | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return jpegHeader(bytes);
  if (bytes.length >= 16 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return webpHeader(bytes);
  return null;
}

/** True for a square JPEG or WebP of 1 to 256 px a side. */
export function isAllowedPhoto(header: PhotoHeader | null): header is PhotoHeader {
  return !!header && header.width === header.height && header.width >= 1 && header.width <= PHOTO_MAX_PX;
}
