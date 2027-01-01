export type AudioFormat = 'mp3' | 'm4a' | 'flac' | 'wav';

/** Enough leading bytes to recognise every supported format. */
export const HEADER_BYTE_COUNT = 12;

/** Recognises a format from its content. The file extension proves nothing. */
export function detectAudioFormat(header: Uint8Array): AudioFormat | null {
  if (hasText(header, 0, 'fLaC')) return 'flac';
  if (hasText(header, 0, 'RIFF') && hasText(header, 8, 'WAVE')) return 'wav';
  if (hasText(header, 4, 'ftyp')) return 'm4a';
  if (hasText(header, 0, 'ID3') || isMp3Frame(header)) return 'mp3';
  return null;
}

/** An M4A file holds AAC, or sometimes ALAC, which only some Android phones can decode. */
export function isCodecSupported(codec: string | null): boolean {
  return codec !== 'alac';
}

function hasText(bytes: Uint8Array, offset: number, text: string): boolean {
  return [...text].every((char, index) => bytes[offset + index] === char.charCodeAt(0));
}

/** 11 synchronisation bits, then the layer bits: 01 is layer III (00 would be an AAC stream). */
export function isMp3Frame([first = 0, second = 0]: Uint8Array): boolean {
  return first === 0xff && (second & 0xe0) === 0xe0 && (second & 0x06) === 0x02;
}
