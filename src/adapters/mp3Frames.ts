import { isMp3Frame } from '../domain/audioFormat';
import type { ReadableHandle } from './fileHandleTokenizer';

const TAG_HEADER_BYTES = 10;
/** More than two frames, which hold 1441 bytes each at most. */
const SEARCHED_BYTES = 4096;
/** The names of a description come after the header of the frame and up to 32 unused bytes. */
const DESCRIPTION_BYTES = 40;
const DESCRIPTION_NAMES = ['Xing', 'Info', 'VBRI'];

/**
 * Tells whether an MP3 file holds some sound. Its first frame often only describes the others, and
 * announces their whole duration even when the file is cut just after it.
 */
export async function hasSoundFrame(handle: ReadableHandle): Promise<boolean> {
  const fileEnd = handle.size ?? 0;
  const start = await findTagEnd(handle);
  handle.offset = start;
  const bytes = await handle.readBytes(Math.min(SEARCHED_BYTES, Math.max(0, fileEnd - start)));

  const firstFrame = findFrame(bytes);
  if (firstFrame < 0 || !isDescription(bytes.subarray(firstFrame))) return true;
  const hasMoreToRead = start + bytes.length < fileEnd;
  return hasMoreToRead || findFrame(bytes, firstFrame + DESCRIPTION_BYTES) >= 0;
}

/** An ID3 tag gives its size in 4 bytes of 7 bits. */
async function findTagEnd(handle: ReadableHandle): Promise<number> {
  handle.offset = 0;
  const header = await handle.readBytes(TAG_HEADER_BYTES);
  if (toText(header.subarray(0, 3)) !== 'ID3') return 0;
  return (
    header.subarray(6).reduce((size, byte) => size * 128 + (byte & 0x7f), 0) + TAG_HEADER_BYTES
  );
}

function findFrame(bytes: Uint8Array, from = 0): number {
  return bytes.findIndex((_, index) => index >= from && isMp3Frame(bytes.subarray(index)));
}

function isDescription(frame: Uint8Array): boolean {
  const start = toText(frame.subarray(0, DESCRIPTION_BYTES));
  return DESCRIPTION_NAMES.some((name) => start.includes(name));
}

function toText(bytes: Uint8Array): string {
  return String.fromCharCode(...bytes);
}
