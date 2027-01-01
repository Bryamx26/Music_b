import { mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { readMetadata } from '@/adapters/musicMetadataReader';
import { openNodeFileHandle } from '../support/nodeFileHandle';
import { buildWavHeader } from '../support/wav';

const FIXTURES = join(__dirname, '../fixtures');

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

  it('reports a file without audio as unreadable', async () => {
    const path = join(folder, 'damaged.mp3');
    writeFileSync(path, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(5000)]));

    expect((await readFile(path)).metadata).toBeNull();
  });
});
