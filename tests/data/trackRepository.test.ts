import { prepareDatabase } from '@/data/migrations';
import { createTrackRepository } from '@/data/trackRepository';
import type { NewTrack } from '@/domain/track';

import { openNodeDatabase } from '../support/nodeDatabase';

function buildTrack(overrides: Partial<NewTrack> = {}): NewTrack {
  const hash = overrides.contentHash ?? 'hash';
  return {
    title: 'Béton chaud',
    artist: 'Ada Verlinde',
    album: null,
    albumArtist: null,
    genre: null,
    trackNumber: null,
    durationMs: 252_000,
    format: 'mp3',
    sizeBytes: 1000,
    filePath: `music/${hash}.mp3`,
    artworkPath: null,
    contentHash: hash,
    addedAt: 1,
    ...overrides,
  };
}

describe('track repository', () => {
  const setUp = () => {
    const database = openNodeDatabase();
    prepareDatabase(database);
    return { database, tracks: createTrackRepository(database) };
  };

  it('sorts the tracks by title, without regard to accents and case', () => {
    const { tracks } = setUp();
    ['Zénith', 'élan', 'Eau', 'abri'].forEach((title) =>
      tracks.insert(buildTrack({ title, contentHash: title })),
    );

    expect(tracks.listAll().map(({ title }) => title)).toEqual(['abri', 'Eau', 'élan', 'Zénith']);
  });

  it('shares artists, albums and genres that have the same key', () => {
    const { database, tracks } = setUp();
    const shared = { album: 'Marée basse', genre: 'Électro' };
    tracks.insert(buildTrack({ ...shared, contentHash: 'a' }));
    tracks.insert(
      buildTrack({
        artist: 'ADA  VERLINDE',
        album: 'Maree Basse',
        genre: 'electro',
        contentHash: 'b',
      }),
    );

    expect(
      database.first(`SELECT (SELECT count(*) FROM artist) AS artists,
                             (SELECT count(*) FROM album) AS albums,
                             (SELECT count(*) FROM genre) AS genres`),
    ).toEqual({ artists: 1, albums: 1, genres: 1 });
  });

  it('keeps a compilation in one album, and two albums with the same title apart', () => {
    const { database, tracks } = setUp();
    const add = (contentHash: string, artist: string, album: string, albumArtist: string | null) =>
      tracks.insert(buildTrack({ contentHash, artist, album, albumArtist }));
    add('a', 'Ada', 'Nuit', 'Divers');
    add('b', 'Canal 9', 'Nuit', 'Divers');
    add('c', 'Ada', 'Live', null);
    add('d', 'Canal 9', 'Live', null);

    expect(database.all('SELECT title FROM album ORDER BY title')).toEqual(
      ['Live', 'Live', 'Nuit'].map((title) => ({ title })),
    );
  });

  it('writes nothing when one of its statements fails', () => {
    const { database, tracks } = setUp();

    expect(() => tracks.insert(buildTrack({ artist: 'Ada', sizeBytes: 0 }))).toThrow();
    expect(database.all('SELECT * FROM artist')).toEqual([]);
  });

  it('marks a track as missing, then revives it with its new files', () => {
    const { tracks } = setUp();
    tracks.insert(buildTrack());
    const { id } = tracks.findByHash('hash') ?? { id: 0 };
    tracks.setMissing([id], true);
    expect(tracks.listAll()).toMatchObject([{ isMissing: true }]);

    tracks.revive(id, { filePath: 'music/new.mp3', artworkPath: null });
    expect(tracks.listAll()).toMatchObject([{ id, filePath: 'music/new.mp3', isMissing: false }]);
  });

  it('tells its listeners about each change', () => {
    const { tracks } = setUp();
    const listener = jest.fn();
    const unsubscribe = tracks.subscribe(listener);

    tracks.insert(buildTrack());
    unsubscribe();
    tracks.insert(buildTrack({ contentHash: 'other' }));

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
