import { prepareDatabase } from '@/data/migrations';
import { createLibraryReader } from '@/data/libraryReader';
import { createTrackRepository } from '@/data/trackRepository';
import type { TrackTags } from '@/domain/track';

import { buildTrack } from '../support/buildTrack';
import { openNodeDatabase } from '../support/nodeDatabase';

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

  describe('correcting a track', () => {
    const setUpWith = (...tracks: Parameters<typeof buildTrack>[0][]) => {
      const { database, tracks: repository } = setUp();
      const ids = tracks.map((track, index) =>
        repository.insert(buildTrack({ contentHash: `hash${index}`, ...track })),
      );
      const reader = createLibraryReader(database);
      const correct = (index: number, tags: Partial<TrackTags>) => {
        const { title, artist, album, genre } = reader.findTrack(ids[index]!)!;
        repository.correct(ids[index]!, { title, artist, album, genre, ...tags });
      };
      const albums = () =>
        reader
          .listSection('album')
          .map(({ name, artist, trackCount }) => `${name} / ${artist} / ${trackCount}`);
      const names = (section: 'artist' | 'genre') =>
        reader.listSection(section).map(({ name }) => name);
      return { database, repository, reader, ids, correct, albums, names };
    };

    it('changes its names and what the search finds', () => {
      const { reader, ids, correct } = setUpWith({ title: 'Jam', artist: null });
      correct(0, { title: 'Été', artist: 'Ada', album: 'Nuit', genre: 'Jazz' });

      expect(reader.findTrack(ids[0]!)).toMatchObject({
        title: 'Été',
        artist: 'Ada',
        album: 'Nuit',
        genre: 'Jazz',
      });
      const find = (text: string) => reader.listTracks({ type: 'search', text });
      expect(find('nuit ete ada')).toHaveLength(1);
      expect(find('jam')).toEqual([]);
    });

    it('joins a name that is already there, and removes those left without any track', () => {
      const { correct, albums, names } = setUpWith(
        { artist: 'Zoé', album: 'Nuit', genre: 'Jazz' },
        { artist: 'Zoe B', album: 'Jour', genre: 'Djazz' },
      );
      correct(1, { artist: 'ZOE', genre: 'JAZZ' });

      expect(names('artist')).toEqual(['Zoé']);
      expect(names('genre')).toEqual(['Jazz']);
      expect(albums()).toEqual(['Jour / Zoé / 1', 'Nuit / Zoé / 1']);
      correct(1, { artist: null, album: null, genre: null });
      expect(albums()).toEqual(['Nuit / Zoé / 1', 'null / null / 1']);
    });

    it('takes the new spelling of a name, unless another track shows it too', () => {
      const shared = { artist: 'ada', album: 'nuit', genre: 'jazz' };
      const corrected = { artist: 'Ada', album: 'Nuit', genre: 'Jazz' };
      const alone = setUpWith(shared);
      alone.correct(0, corrected);
      expect(alone.reader.findTrack(alone.ids[0]!)).toMatchObject(corrected);

      const together = setUpWith(shared, shared);
      together.correct(0, corrected);
      expect(together.reader.findTrack(together.ids[1]!)).toMatchObject(shared);
      expect(together.names('artist')).toEqual(['ada']);
    });

    it('does not respell an artist who also signs the album of others', () => {
      const { correct, albums } = setUpWith(
        { artist: 'divers' },
        { artist: 'Ada', album: 'Nuit', albumArtist: 'divers' },
      );
      correct(0, { artist: 'Divers' });
      expect(albums()).toEqual(['Nuit / divers / 1', 'null / null / 1']);
    });

    it('moves the track to the album of its new artist, and leaves the others where they are', () => {
      const nuit = { artist: 'Ada', album: 'Nuit' };
      const { correct, albums } = setUpWith(nuit, nuit, { artist: 'Canal 9', album: 'Nuit' });
      correct(0, { artist: 'Canal 9' });
      expect(albums()).toEqual(['Nuit / Ada / 1', 'Nuit / Canal 9 / 2']);

      correct(1, { artist: 'Motel' });
      expect(albums()).toEqual(['Nuit / Canal 9 / 2', 'Nuit / Motel / 1']);
    });

    it('keeps a track in its compilation, whose title can be corrected too', () => {
      const compilation = { album: 'Nuit', albumArtist: 'Divers' };
      const { database, correct, albums } = setUpWith(
        { ...compilation, artist: 'Ada' },
        { ...compilation, artist: 'Canal 9' },
      );
      correct(0, { artist: 'Motel' });
      expect(albums()).toEqual(['Nuit / Divers / 2']);
      correct(0, { album: 'Jour' });
      expect(albums()).toEqual(['Jour / Divers / 1', 'Nuit / Divers / 1']);

      correct(0, { album: null });
      correct(1, { album: null });
      expect(database.all("SELECT * FROM artist WHERE name = 'Divers'")).toEqual([]);
    });

    it('keeps what it does not correct: track number, categories, files', () => {
      const { database, ids, correct } = setUpWith({ trackNumber: 7 });
      database.run("INSERT INTO category VALUES (1, 'Sport', 'sport', '#86C70B', 1)");
      database.run('INSERT INTO track_category VALUES (1, ?, 1)', [ids[0]!]);
      const readRest = () =>
        database.first(`SELECT track_number, file_path, content_hash, added_at,
                               (SELECT count(*) FROM track_category) AS categories FROM track`);
      const before = readRest();
      correct(0, { title: 'Autre', artist: 'Autre', album: 'Autre', genre: 'Autre' });
      expect(readRest()).toEqual(before);
    });

    it('changes nothing when it fails', () => {
      const { correct, names } = setUpWith({ artist: 'Ada' });
      expect(() => correct(0, { title: ' ', artist: 'Motel' })).toThrow();
      expect(names('artist')).toEqual(['Ada']);
    });
  });

  it('removes a track with its categories and its names, and gives its files back', () => {
    const { database, tracks } = setUp();
    const files = { filePath: 'music/a.mp3', artworkPath: 'artwork/a.jpg' };
    const id = tracks.insert(
      buildTrack({ contentHash: 'a', album: 'Nuit', genre: 'Jazz', ...files }),
    );
    database.run("INSERT INTO category VALUES (1, 'Sport', 'sport', '#86C70B', 1)");
    database.run('INSERT INTO track_category VALUES (1, ?, 1)', [id]);

    expect(tracks.remove(id)).toEqual(files);
    for (const table of ['track', 'track_category', 'artist', 'album', 'genre']) {
      expect(database.all(`SELECT * FROM ${table}`)).toEqual([]);
    }
    expect(database.all('SELECT name FROM category')).toEqual([{ name: 'Sport' }]);
    expect(tracks.remove(id)).toBeNull();
  });
});
