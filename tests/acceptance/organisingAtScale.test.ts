import { SECTIONS, type TrackList } from '@/domain/collection';
import { createServices, type AppServices } from '@/services/createServices';

import { buildTrack } from '../support/buildTrack';
import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

const TRACK_COUNT = 10_000;
const CATEGORY_COUNT = 200;
const PAGE_SIZE = 200;

/**
 * Targets of docs/09-plan.md, "Lot A", criteria 7 and 8. They are for the phone, whose processor and
 * storage are several times slower than those of a computer: hence the margin.
 */
const PHONE_SLOWDOWN = 5;
const OPENING_LIMIT_MS = 1000 / PHONE_SLOWDOWN;
const SEARCH_LIMIT_MS = 300 / PHONE_SLOWDOWN;
/** docs/03-exigences.md. Measured on a phone only: see the QA report. */
const LAUNCH_LIMIT_MS = 500;

describe('a library of 10,000 tracks and 200 categories', () => {
  let library: TestLibrary;
  let services: AppServices;
  let readRowCount = 0;
  const categoryIds: number[] = [];

  beforeAll(() => {
    library = createTestLibrary();
    const { database, tracks, categories } = library;
    const { transaction, all } = database;
    database.transaction = (work) => work();
    database.execute('BEGIN');
    const trackIds: number[] = [];
    for (let index = 0; index < TRACK_COUNT; index += 1) {
      const shuffledIndex = (index * 7919) % TRACK_COUNT;
      trackIds.push(
        tracks.insert(
          buildTrack({
            title: `Morceau ${shuffledIndex}`,
            artist: index % 11 === 0 ? null : `Artiste ${index % 800}`,
            album: index % 13 === 0 ? null : `Album ${index % 1500}`,
            genre: index % 17 === 0 ? null : `Genre ${index % 30}`,
            trackNumber: (index % 12) + 1,
            durationMs: 90_000 + (index % 300) * 1000,
            contentHash: String(index),
          }),
        ),
      );
    }
    for (let index = 0; index < CATEGORY_COUNT; index += 1) {
      const id = categories.insert({ name: `Catégorie ${index}`, color: '#86C70B' }, index);
      // The first one holds everything, the others 50 tracks each.
      const held = index === 0 ? trackIds : trackIds.slice(index * 40, index * 40 + 50);
      categories.addTracks(id, held, 1);
      categoryIds.push(id);
    }
    database.execute('COMMIT');
    database.transaction = transaction;
    database.all = (sql, params) => {
      const rows = all(sql, params);
      readRowCount += rows.length;
      return rows as never[];
    };
    services = createServices({
      ...library,
      picker: { pickAudioFiles: async () => [] },
      player: createFakeAudioPlayer(),
    });
  });
  afterAll(() => library.remove());

  /** The best of several times: the others also measure what else the computer does. */
  function measure<Value>(work: () => Value): { value: Value; rows: number; ms: number } {
    let best = Infinity;
    let value!: Value;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      readRowCount = 0;
      const startedAt = performance.now();
      value = work();
      best = Math.min(best, performance.now() - startedAt);
    }
    return { value, rows: readRowCount, ms: best };
  }
  const page = (list: TrackList, offset = 0) =>
    library.library.listTracks(list, { offset, limit: PAGE_SIZE });

  it.each(SECTIONS)('A-07 opens "Ma musique" on the section "%s"', (section) => {
    const { value, rows, ms } = measure(() => ({
      count: library.library.countTracks(),
      tiles: library.library.listSection(section),
      all: library.library.findCollection({ type: 'all' }),
    }));
    expect(value.count).toBe(TRACK_COUNT);
    expect(ms).toBeLessThan(OPENING_LIMIT_MS);
    // One row per tile, and the first tracks of the tile "Tous les morceaux": never the library.
    expect(rows).toBe(value.tiles.length + 42);
    for (const { durationsMs } of value.tiles) expect(durationsMs.length).toBeLessThanOrEqual(24);
  });

  it('A-07 opens and scrolls a list piece by piece, as fast at its end as at its start', () => {
    const lists: TrackList[] = [
      { type: 'all' },
      { type: 'category', id: categoryIds[0]! },
      { type: 'genre', id: null },
      { type: 'search', text: 'morceau' },
      { type: 'outside', categoryId: categoryIds[1]!, text: '' },
      { type: 'outside', categoryId: categoryIds[0]!, text: '' },
    ];
    for (const list of lists) {
      for (const offset of [0, 5000, 9800]) {
        const { value, rows, ms } = measure(() => page(list, offset));
        expect(rows).toBe(value.length);
        expect(rows).toBeLessThanOrEqual(PAGE_SIZE);
        expect(ms).toBeLessThan(OPENING_LIMIT_MS);
      }
    }
  });

  it.each(['m', 'morceau', 'artiste 7 album 1', 'xyz', '%', 'a b c d e f g h '.repeat(6)])(
    'A-08 searches "%s" in less than 300 ms',
    (text) => {
      const { ms } = measure(() => page({ type: 'search', text }));
      expect(ms).toBeLessThan(SEARCH_LIMIT_MS);
    },
  );

  it('A-07 opens a category, the sheet of a track, and the details of a list', () => {
    for (const work of [
      () => library.library.findCollection({ type: 'category', id: categoryIds[0]! }),
      () => library.library.findCollection({ type: 'all' }),
      () => library.library.findCollection({ type: 'album', id: 1 }),
      () => library.library.listCategories([1]),
      () => library.library.listCategories(Array.from({ length: 500 }, (_, index) => index + 1)),
      () => library.library.findTrack(1),
    ]) {
      const { ms } = measure<unknown>(work);
      expect(ms).toBeLessThan(OPENING_LIMIT_MS);
    }
  });

  it('A-07 corrects, files and deletes a track without reading the library again', () => {
    services.launcher.playFrom({ type: 'all' }, 5000);
    let id = 5000;
    const changes = [
      () =>
        services.trackEditor.correct(id, { title: 'x', artist: 'y', album: 'z', genre: 'Genre 1' }),
      () => services.categoryEditor.addTracks(categoryIds[1]!, [id]),
      () => services.trackEditor.remove((id += 1)),
    ];
    for (const change of changes) {
      const { rows, ms } = measure(change);
      expect(rows).toBe(0);
      expect(ms).toBeLessThan(OPENING_LIMIT_MS);
    }
  });

  it('A-06 A-07 starts the whole library, or any part of it', () => {
    const { ms } = measure(() => services.launcher.play({ type: 'all' }));
    expect(ms).toBeLessThan(LAUNCH_LIMIT_MS);
    expect(services.playback.store.getState().queue.length).toBeGreaterThan(TRACK_COUNT - 10);
  });
});
