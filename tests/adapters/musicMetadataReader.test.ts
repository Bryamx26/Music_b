import { mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { readMetadata } from '@/adapters/musicMetadataReader';
import { openNodeFileHandle } from '../support/nodeFileHandle';
import { buildWavHeader } from '../support/wav';

const FIXTURES = join(__dirname, '../fixtures');

/** An `mdat` box of 8 bytes: its own header. */
const EMPTY_SOUND = Buffer.from('\0\0\0\x08mdat');

async function readFile(path: string) {
  const handle = openNodeFileHandle(path);
  try {
    return { metadata: await readMetadata(handle), bytesRead: handle.bytesRead };
  } finally {
    handle.close();
  }
}

describe('readMetadata', () => {
  let folder: string;

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'metadata-'));
  });

  afterAll(() => rmSync(folder, { recursive: true }));

  it.each(['mp3', 'm4a', 'flac'])(
    'reads the tags, duration and artwork of a %s file',
    async (format) => {
      const { metadata } = await readFile(join(FIXTURES, `tagged.${format}`));

      expect(metadata).toMatchObject({
        title: 'Été',
        artist: 'Ada',
        album: 'Marée',
        albumArtist: 'Divers',
        genre: 'Jazz',
        trackNumber: 3,
        artwork: { extension: 'jpg' },
      });
      expect(metadata?.durationMs).toBeGreaterThan(1900);
      expect(metadata?.durationMs).toBeLessThan(2200);
    },
  );

  it('reads the duration of a 100 MB WAV file without loading its audio', async () => {
    const path = join(folder, 'long.wav');
    writeFileSync(path, buildWavHeader(100_000_000));
    truncateSync(path, 100_000_044);

    const { metadata, bytesRead } = await readFile(path);

    expect(metadata).toMatchObject({ title: null, artist: null, durationMs: 566_893 });
    expect(bytesRead).toBeLessThan(1_000_000);
  });

  it('gives the codec, which tells ALAC from AAC in the same kind of file', async () => {
    expect((await readFile(join(FIXTURES, 'tagged.m4a'))).metadata?.codec).toBe('aac');
    expect((await readFile(join(FIXTURES, 'alac.m4a'))).metadata?.codec).toBe('alac');
  });

  describe('a file whose description is whole, but whose sound is missing', () => {
    const writeCut = (name: string, content: Buffer) => {
      const path = join(folder, name);
      writeFileSync(path, content);
      return path;
    };
    /** Its boxes are written in the order of a download: the description, then the sound. */
    const m4a = readFileSync(join(FIXTURES, 'alac.m4a'));
    const soundStart = m4a.indexOf('mdat') - 4;

    it.each([
      ['before the sound', m4a.subarray(0, soundStart)],
      ['with an empty sound', Buffer.concat([m4a.subarray(0, soundStart), EMPTY_SOUND])],
      ['just after its size', m4a.subarray(0, soundStart + 8)],
    ])('reports an M4A file cut %s as unreadable', async (_, content) => {
      const { metadata } = await readFile(writeCut('cut.m4a', content)).catch(() => ({
        metadata: null,
      }));
      expect(metadata).toBeNull();
    });

    describe('an MP3 file, whose first frame describes the others', () => {
      const mp3 = readFileSync(join(FIXTURES, 'tagged.mp3'));
      const description = mp3.indexOf('Info') - 13;
      /** 56 kbit/s at 22.05 kHz. */
      const frameBytes = 182;

      it('is unreadable when it is cut after this frame', async () => {
        const path = writeCut('cut.mp3', mp3.subarray(0, description + frameBytes));
        expect((await readFile(path)).metadata).toBeNull();
      });

      it('is readable as soon as it holds another one', async () => {
        const path = writeCut('short.mp3', mp3.subarray(0, description + 2 * frameBytes));
        expect((await readFile(path)).metadata).toMatchObject({ title: 'Été' });
      });
    });

    it('reports a WAV file cut after its header as unreadable', async () => {
      const path = writeCut('cut.wav', buildWavHeader(1_000_000));
      expect((await readFile(path)).metadata).toBeNull();
    });
  });

  it('reports a file without audio as unreadable', async () => {
    const path = join(folder, 'damaged.mp3');
    writeFileSync(path, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(5000)]));

    expect((await readFile(path)).metadata).toBeNull();
  });
});
