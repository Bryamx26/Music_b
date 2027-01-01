import type { ArtworkExtension } from './storage';

const SIGNATURES: readonly { extension: ArtworkExtension; offset: number; bytes: number[] }[] = [
  { extension: 'jpg', offset: 0, bytes: [0xff, 0xd8, 0xff] },
  { extension: 'png', offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47] },
  // "WEBP", after "RIFF" and the size of the file.
  { extension: 'webp', offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
];

/** Recognises a picture from its content. `null` when it is something else, such as an error page. */
export function detectPicture(content: Uint8Array): ArtworkExtension | null {
  const signature = SIGNATURES.find(({ offset, bytes }) =>
    bytes.every((byte, index) => content[offset + index] === byte),
  );
  return signature?.extension ?? null;
}
