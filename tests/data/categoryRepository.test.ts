import { createCategoryRepository } from '@/data/categoryRepository';
import { createLibraryReader } from '@/data/libraryReader';
import { prepareDatabase } from '@/data/migrations';
import { createTrackRepository } from '@/data/trackRepository';

import { buildTrack } from '../support/buildTrack';
import { openNodeDatabase } from '../support/nodeDatabase';

const SPORT = { name: 'Sport', color: '#86C70B' };

describe('category repository', () => {
  function setUp() {
    const database = openNodeDatabase();
    prepareDatabase(database);
    const tracks = createTrackRepository(database);
    const reader = createLibraryReader(database);
    return {
      database,
      tracks,
      categories: createCategoryRepository(database),
      addTrack: (contentHash: string) => tracks.insert(buildTrack({ contentHash })),
      count: (id: number) => reader.findCollection({ type: 'category', id })?.trackCount,
      reader,
    };
  }

  it('finds a category whatever the case and the accents', () => {
    const { categories } = setUp();
    const id = categories.insert({ ...SPORT, name: 'Été' }, 1);
    expect(categories.findByName(' ETE ')).toEqual({ id, name: 'Été', color: '#86C70B' });
    expect(categories.findByName('hiver')).toBeNull();
    expect(() => categories.insert({ ...SPORT, name: 'ete' }, 2)).toThrow();
  });

  it('renames a category and changes its color', () => {
    const { categories, reader } = setUp();
    const id = categories.insert(SPORT, 1);
    categories.update(id, { name: 'Course', color: '#FF7A45' });
    expect(reader.findCategory(id)).toEqual({ id, name: 'Course', color: '#FF7A45' });
    expect(categories.findByName('sport')).toBeNull();
  });

  it('holds a track once, and ignores what is gone', () => {
    const { categories, addTrack, count, database } = setUp();
    const id = categories.insert(SPORT, 1);
    const trackIds = [addTrack('a'), addTrack('b')];
    categories.addTracks(id, trackIds, 1);
    categories.addTracks(id, [...trackIds, 999], 2);
    categories.addTracks(999, trackIds, 2);
    expect(count(id)).toBe(2);
    expect(database.all('SELECT DISTINCT added_at FROM track_category')).toEqual([{ added_at: 1 }]);
  });

  it('never removes the tracks themselves', () => {
    const { categories, tracks, addTrack, count } = setUp();
    const id = categories.insert(SPORT, 1);
    const trackIds = [addTrack('a'), addTrack('b'), addTrack('c')];
    categories.addTracks(id, trackIds, 1);

    categories.removeTracks(id, [trackIds[0]!]);
    expect(count(id)).toBe(2);
    categories.removeAllTracks(id);
    expect(count(id)).toBe(0);
    categories.addTracks(id, trackIds, 1);
    categories.remove(id);
    expect(count(id)).toBeUndefined();
    expect(tracks.listAll()).toHaveLength(3);
  });

  it('tells its listeners about each change', () => {
    const { categories } = setUp();
    const listener = jest.fn();
    categories.subscribe(listener);
    const id = categories.insert(SPORT, 1);
    categories.remove(id);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
