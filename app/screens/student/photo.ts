// Turns a camera or gallery picture into the square, small file the vault accepts (PROF-1, CONTRACTS §1.9): a
// JPEG or WebP of at most 256 × 256 px, cropped from the middle. All of it happens on the phone, offline.
import { PHOTO_MAX_PX } from '../../core';

export class PhotoError extends Error {}

const QUALITY = 0.85;

function encode(canvas: HTMLCanvasElement, mime: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, QUALITY));
}

/** The bytes of a square photo of at most 256 px a side, or throws a PhotoError if the file cannot be read as a picture. */
export async function prepareSquarePhoto(file: File): Promise<Uint8Array> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PhotoError('This file is not a picture the phone can read.');
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const size = Math.max(1, Math.min(PHOTO_MAX_PX, side));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoError('The phone could not prepare the picture.');
  context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  // WebP is smaller; a browser that cannot write it gives a PNG, so JPEG is the fallback.
  let blob = await encode(canvas, 'image/webp');
  if (!blob || blob.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg');
  if (!blob) throw new PhotoError('The phone could not prepare the picture.');
  return new Uint8Array(await blob.arrayBuffer());
}

export function photoMime(bytes: Uint8Array): string {
  return bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : 'image/webp';
}
