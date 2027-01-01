import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE = readFileSync(join(__dirname, '../fixtures/tagged.flac'));
const MARKER_LENGTH = 4;
const BLOCK_HEADER_LENGTH = 4;
const VORBIS_COMMENT = 4;
const LAST_BLOCK_FLAG = 0x80;

type Block = { type: number; content: Buffer };

/** A real FLAC file whose only tags are the given ones, character for character. */
export function buildFlacFile(tags: Record<string, string>): Buffer {
  const { blocks, audio } = splitFlac();
  const streamInfo = blocks.find(({ type }) => type === 0)!;
  return joinFlac([streamInfo, { type: VORBIS_COMMENT, content: buildComments(tags) }], audio);
}

/** The same file as the phone would have it after a download cut just before the audio. */
export function buildFlacFileWithoutAudio(): Buffer {
  return joinFlac(splitFlac().blocks, Buffer.alloc(0));
}

function splitFlac(): { blocks: Block[]; audio: Buffer } {
  const blocks: Block[] = [];
  let offset = MARKER_LENGTH;
  let isLast = false;
  while (!isLast) {
    const header = SOURCE.readUInt8(offset);
    const length = SOURCE.readUIntBE(offset + 1, 3);
    const start = offset + BLOCK_HEADER_LENGTH;
    blocks.push({ type: header & 0x7f, content: SOURCE.subarray(start, start + length) });
    isLast = (header & LAST_BLOCK_FLAG) !== 0;
    offset = start + length;
  }
  return { blocks, audio: SOURCE.subarray(offset) };
}

function joinFlac(blocks: readonly Block[], audio: Buffer): Buffer {
  const parts = blocks.map(({ type, content }, index) => {
    const header = Buffer.alloc(BLOCK_HEADER_LENGTH);
    header.writeUInt8(type | (index === blocks.length - 1 ? LAST_BLOCK_FLAG : 0), 0);
    header.writeUIntBE(content.length, 1, 3);
    return Buffer.concat([header, content]);
  });
  return Buffer.concat([Buffer.from('fLaC'), ...parts, audio]);
}

function buildComments(tags: Record<string, string>): Buffer {
  const comments = Object.entries(tags).map(([name, value]) => withLength(`${name}=${value}`));
  const count = Buffer.alloc(4);
  count.writeUInt32LE(comments.length, 0);
  return Buffer.concat([withLength('test'), count, ...comments]);
}

function withLength(text: string): Buffer {
  const content = Buffer.from(text, 'utf8');
  const length = Buffer.alloc(4);
  length.writeUInt32LE(content.length, 0);
  return Buffer.concat([length, content]);
}
