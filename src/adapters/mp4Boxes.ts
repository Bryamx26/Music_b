import type { Deadline, ReadableHandle } from './fileHandleTokenizer';

const BOX_HEADER_BYTES = 8;
const LONG_BOX_HEADER_BYTES = 16;
/** Values that stand for something else than a size. */
const SIZE_UP_TO_THE_END = 0;
const SIZE_WRITTEN_AFTER_THE_TYPE = 1;

type Box = { type: string; end: number; contentBytes: number };

/** Tells whether an MP4 file holds some sound. Its description may be whole, and its sound missing. */
export async function hasMediaData(handle: ReadableHandle, deadline: Deadline): Promise<boolean> {
  const fileEnd = handle.size ?? 0;
  let offset = 0;
  while (offset + BOX_HEADER_BYTES <= fileEnd) {
    deadline.check();
    const box = await readBox(handle, offset, fileEnd);
    if (box.type === 'mdat' && box.contentBytes > 0) return true;
    if (box.end <= offset) return false;
    offset = box.end;
  }
  return false;
}

async function readBox(handle: ReadableHandle, offset: number, fileEnd: number): Promise<Box> {
  handle.offset = offset;
  const bytes = await handle.readBytes(Math.min(LONG_BOX_HEADER_BYTES, fileEnd - offset));
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const type = String.fromCharCode(...bytes.subarray(4, BOX_HEADER_BYTES));
  const size = header.getUint32(0);

  if (size === SIZE_WRITTEN_AFTER_THE_TYPE) {
    if (bytes.length < LONG_BOX_HEADER_BYTES) return { type, end: fileEnd, contentBytes: 0 };
    const longSize = header.getUint32(8) * 2 ** 32 + header.getUint32(12);
    return { type, end: offset + longSize, contentBytes: longSize - LONG_BOX_HEADER_BYTES };
  }
  const end = size === SIZE_UP_TO_THE_END ? fileEnd : offset + size;
  return { type, end, contentBytes: end - offset - BOX_HEADER_BYTES };
}
