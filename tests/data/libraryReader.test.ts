import { createCategoryRepository } from '@/data/categoryRepository';
import { createLibraryReader } from '@/data/libraryReader';
import { prepareDatabase } from '@/data/migrations';
import { createTrackRepository } from '@/data/trackRepository';
import type { CollectionSummary, TrackList } from '@/domain/collection';
import type { NewTrack } from '@/domain/track';

import { buildTrack } from '../support/buildTrack';
import { openNodeDatabase } from '../support/nodeDatabase';

describe('library reader', () => {
  function setUp() {
    const database = openNodeDatabase();
    prepareDatabase(database);
    const tracks = createTrackRepository(database);
    const categories = createCategoryRepository(database);
    const reader = createLibraryReader(database);
    let count = 0;
    return {
      tracks,
      categories,
      reader,
      add(track: Partial<NewTrack>) {
        count += 1;
        return tracks.insert(buildTrack({ artist: null, contentHash: `hash${count}`, ...track }));
      },
      titles: (list: TrackList) => reader.listTracks(list).map(({ title }) => title),
    };
  }
  const describeTile = ({ name, artist, trackCount }: CollectionSummary) =>
    [name, artist, trackCount].join(' / ');

  describe('a section', () => {
    it('sorts the names without accents, and puts the tracks that have none at the end', () => {
      const { reader, add } = setUp();
      add({ genre: 'Zouk' });
      add({ genre: null });
      add({ genre: 'Électro' });
      add({ genre: 'dub' });
      add({ genre: 'electro' });

      const genres = reader.listSection('genre');
      expect(genres.map(({ name, trackCount }) => [name, trackCount])).toEqual([
        ['dub', 1],
        ['Électro', 2],
        ['Zouk', 1],
        [null, 1],
      ]);
      expect(genres.at(-1)?.collection).toEqual({ type: 'genre', id: null });
    });

    it('tells apart two albums with the same title, and shows who signs them', () => {
      const { reader, add } = setUp();
      add({ artist: 'Canal 9', album: 'Nuit' });
      add({ artist: 'Ada', album: 'Nuit' });
      add({ artist: 'Ada' });
      expect(reader.listSection('album').map(describeTile)).toEqual([
        'Nuit / Ada / 1',
        'Nuit / Canal 9 / 1',
        ' /  / 1',
      ]);
    });

    it('gives the lengths of the first 24 tracks, in the order of the list', () => {
      const { reader, add } = setUp();
      for (let number = 30; number > 0; number -= 1) {
        add({
          title: String(100 - number),
          album: 'Nuit',
          genre: 'Jazz',
          trackNumber: number,
          durationMs: number * 1000,
        });
      }
      const [album] = reader.listSection('album');
      const [genre] = reader.listSection('genre');
      const seconds = (tile?: CollectionSummary) => tile?.durationsMs.map((ms) => ms / 1000);
      expect(seconds(album)).toEqual(Array.from({ length: 24 }, (_, index) => index + 1));
      expect(seconds(genre)).toEqual(Array.from({ length: 24 }, (_, index) => 30 - index));
      expect(album?.trackCount).toBe(30);
    });

    it('lists the categories by age, even without any track', () => {
      const { reader, categories, add } = setUp();
      const id = add({ durationMs: 5000 });
      const sport = categories.insert({ name: 'Sport', color: '#86C70B' }, 2);
      categories.insert({ name: 'Été', color: '#FF7A45' }, 1);
      categories.addTracks(sport, [id], 3);

      expect(reader.listSection('category')).toEqual([
        {
          collection: { type: 'category', id: 2 },
          name: 'Été',
          artist: null,
          color: '#FF7A45',
          trackCount: 0,
          durationsMs: [],
        },
        {
          collection: { type: 'category', id: sport },
          name: 'Sport',
          artist: null,
          color: '#86C70B',
          trackCount: 1,
          durationsMs: [5000],
        },
      ]);
    });
  });

  describe('a collection', () => {
    it('adds up its tracks, and counts those that can be played', () => {
      const { reader, tracks, add } = setUp();
      add({ title: 'b', genre: 'Jazz', durationMs: 2000 });
      const lost = add({ title: 'a', genre: 'Jazz', durationMs: 1000 });
      add({ title: 'c', durationMs: 4000 });
      tracks.setMissing([lost], true);

      const jazz = reader.listSection('genre')[0]!.collection;
      expect(reader.findCollection(jazz)).toMatchObject({
        name: 'Jazz',
        trackCount: 2,
        playableCount: 1,
        totalDurationMs: 3000,
        durationsMs: [1000, 2000],
      });
      expect(reader.findCollection({ type: 'all' })).toMatchObject({
        name: null,
        trackCount: 3,
        totalDurationMs: 7000,
      });
    });

    it('is gone with its last track, except a category', () => {
      const { reader, tracks, categories, add } = setUp();
      const id = add({ genre: 'Jazz' });
      const jazz = reader.listSection('genre')[0]!.collection;
      const category = categories.insert({ name: 'Sport', color: '#86C70B' }, 1);
      tracks.remove(id);

      expect(reader.findCollection(jazz)).toBeNull();
      expect(reader.findCollection({ type: 'genre', id: null })).toBeNull();
      expect(reader.findCollection({ type: 'category', id: category })).toMatchObject({
        trackCount: 0,
      });
      categories.remove(category);
      expect(reader.findCollection({ type: 'category', id: category })).toBeNull();
      expect(reader.findCollection({ type: 'all' })).toMatchObject({ trackCount: 0 });
    });

    it('follows the track numbers in an album only', () => {
      const { reader, add, titles } = setUp();
      add({ title: 'b', album: 'Nuit', trackNumber: 1 });
      add({ title: 'a', album: 'Nuit', trackNumber: 10 });
      add({ title: 'd', album: 'Nuit' });
      add({ title: 'c', album: 'Nuit', trackNumber: 2 });
      add({ title: 'z', trackNumber: 1 });
      add({ title: 'y', trackNumber: 2 });

      expect(titles(reader.listSection('album')[0]!.collection)).toEqual(['b', 'c', 'a', 'd']);
      expect(titles({ type: 'album', id: null })).toEqual(['y', 'z']);
      expect(titles({ type: 'artist', id: null })).toEqual(['a', 'b', 'c', 'd', 'y', 'z']);
    });

    it('can be read piece by piece', () => {
      const { reader, add, titles } = setUp();
      ['d', 'a', 'c', 'b', 'e'].forEach((title) => add({ title }));
      const page = (offset: number) =>
        reader.listTracks({ type: 'all' }, { offset, limit: 2 }).map(({ title }) => title);
      expect([...page(0), ...page(2), ...page(4)]).toEqual(titles({ type: 'all' }));
    });
  });

  describe('a search', () => {
    it('finds each word in the title, the artist or the album, in any order', () => {
      const { add, titles } = setUp();
      add({ title: 'Été indien', artist: 'Zoé', album: 'Nuit' });
      add({ title: 'Hiver', artist: 'Zoé' });
      const search = (text: string) => titles({ type: 'search', text });

      expect(search('ete')).toEqual(['Été indien']);
      expect(search('  NUIT   zoe ')).toEqual(['Été indien']);
      expect(search('zoe')).toEqual(['Été indien', 'Hiver']);
      expect(search('ete hiver')).toEqual([]);
      expect(search('')).toHaveLength(2);
    });

    it.each(['100%', '_', '\\', "'", '"', '%%'])('takes "%s" as it is', (text) => {
      const { add, titles } = setUp();
      add({ title: 'Jam' });
      add({ title: `a ${text} b` });
      expect(titles({ type: 'search', text })).toEqual([`a ${text} b`]);
    });
  });

  it('finds what a category does not hold yet', () => {
    const { categories, add, titles } = setUp();
    const category = categories.insert({ name: 'Sport', color: '#86C70B' }, 1);
    categories.addTracks(category, [add({ title: 'Jam' })], 1);
    add({ title: 'Brume' });
    add({ title: 'Jamais' });
    const outside = (text: string) => titles({ type: 'outside', categoryId: category, text });

    expect(outside('')).toEqual(['Brume', 'Jamais']);
    expect(outside('jam')).toEqual(['Jamais']);
  });

  it('tells which categories hold all the given tracks', () => {
    const { reader, categories, add } = setUp();
    const [first, second] = [add({ title: 'a' }), add({ title: 'b' })];
    const sport = categories.insert({ name: 'Sport', color: '#86C70B' }, 1);
    const car = categories.insert({ name: 'Voiture', color: '#FF7A45' }, 2);
    categories.addTracks(sport, [first, second], 1);
    categories.addTracks(car, [first], 1);
    const holding = (...ids: number[]) =>
      reader.listCategories(ids).map(({ isHoldingAll }) => isHoldingAll);

    expect(holding(first)).toEqual([true, true]);
    expect(holding(first, second)).toEqual([true, false]);
    expect(holding()).toEqual([false, false]);
    expect(reader.findCategory(car)).toEqual({ id: car, name: 'Voiture', color: '#FF7A45' });
  });
});
