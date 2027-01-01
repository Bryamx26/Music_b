/** Header of a 44.1 kHz, 16-bit stereo WAV file holding `dataByteCount` bytes of audio. */
export function buildWavHeader(dataByteCount: number): Buffer {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(dataByteCount + 36, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(2, 22);
  header.writeUInt32LE(44_100, 24);
  header.writeUInt32LE(176_400, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataByteCount, 40);
  return header;
}

/** A short silent WAV file without tags. */
export function buildWavFile(dataByteCount: number): Buffer {
  return Buffer.concat([buildWavHeader(dataByteCount), Buffer.alloc(dataByteCount)]);
}
