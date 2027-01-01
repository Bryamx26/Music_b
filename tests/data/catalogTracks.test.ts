import { createLibraryReader } from '@/data/libraryReader';
import { prepareDatabase } from '@/data/migrations';
import { createTrackRepository } from '@/data/trackRepository';

import { buildTrack } from '../support/buildTrack';
import { openNodeDatabase } from '../support/nodeDatabase';

const LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

describe('tracks of the catalogue in the library', () => {
  function setUp() {
    const database = openNodeDatabase();
    prepareDatabase(database);
    return { tracks: createTrackRepository(database), reader: createLibraryReader(database) };
  }
  const downloaded = (sourceId: string, contentHash: string, title = contentHash) =>
    buildTrack({ contentHash, title, catalogOrigin: { sourceId, licenseUrl: LICENSE } });

  it('are found by their content or by their source, except without their file', () => {
    const { tracks, reader } = setUp();
    const imported = tracks.insert(buildTrack({ contentHash: 'imported' }));
    const fromArchive = tracks.insert(downloaded('a/2.mp3', 'old content'));
    const lost = tracks.insert(downloaded('a/3.mp3', 'lost'));
    tracks.setMissing([lost], true);

    expect(
      reader.findCatalogTracks([
        { sourceId: 'a/1.mp3', md5: 'imported' },
        { sourceId: 'a/2.mp3', md5: 'new content' },
        { sourceId: 'a/3.mp3', md5: 'lost' },
        { sourceId: 'a/4.mp3', md5: 'unknown' },
      ]),
    ).toEqual(
      new Map([
        ['a/1.mp3', imported],
        ['a/2.mp3', fromArchive],
      ]),
    );
    expect(reader.findCatalogTracks([])).toEqual(new Map());
    expect(tracks.findBySourceId('a/3.mp3')).toMatchObject({ id: lost, isMissing: true });
    expect(tracks.findBySourceId('a/1.mp3')).toBeNull();
  });

  it('are credited by title, page by page, without the imported ones', () => {
    const { tracks, reader } = setUp();
    tracks.insert(buildTrack({ contentHash: 'imported' }));
    tracks.insert(downloaded('a/2.mp3', 'h2', 'Écluse'));
    tracks.insert(downloaded('b/1.mp3', 'h1', 'Brume'));

    expect(reader.listCredits()).toEqual([
      expect.objectContaining({ title: 'Brume', sourceId: 'b/1.mp3', licenseUrl: LICENSE }),
      expect.objectContaining({ title: 'Écluse', artist: 'Ada Verlinde' }),
    ]);
    expect(reader.listCredits({ offset: 1, limit: 1 })).toMatchObject([{ title: 'Écluse' }]);
  });

  it('count in the size of the music like the others, as long as they have their file', () => {
    const { tracks, reader } = setUp();
    expect(reader.musicBytes()).toBe(0);
    tracks.insert(buildTrack({ contentHash: 'a', sizeBytes: 3_000_000_000 }));
    tracks.insert({ ...downloaded('a/1.mp3', 'b'), sizeBytes: 200_000_000 });
    const lost = tracks.insert(buildTrack({ contentHash: 'c', sizeBytes: 5 }));
    tracks.setMissing([lost], true);
    expect(reader.musicBytes()).toBe(3_200_000_000);
  });

  it('take the content of their new file, and keep the rest', () => {
    const { tracks, reader } = setUp();
    const id = tracks.insert(downloaded('a/1.mp3', 'old', 'Brume'));
    tracks.revive(id, {
      filePath: 'music/new.flac',
      artworkPath: null,
      format: 'flac',
      sizeBytes: 7,
      contentHash: 'new',
    });
    expect(tracks.findByHash('new')).toMatchObject({ id, title: 'Brume' });
    expect(reader.musicBytes()).toBe(7);
  });
});
