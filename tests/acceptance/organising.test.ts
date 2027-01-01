import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { SECTIONS, type Section, type TrackList } from '@/domain/collection';
import type { FileStore } from '@/domain/ports';
import { FOLDERS } from '@/domain/storage';
import { createServices, type AppServices } from '@/services/createServices';
import type { TypedTags } from '@/services/trackEditor';

import { buildTrack } from '../support/buildTrack';
import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createPhone, type Phone, type RunningApp } from '../support/phone';
import { fixture } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

const GREEN = '#86C70B';
const ALL: TrackList = { type: 'all' };

/** Names that a tag or a keyboard can give. */
const NASTY_NAMES: [string, string][] = [
  ['quotes', `L'été "chaud" « oui » ’`],
  ['an SQL command', `'); DROP TABLE track; --`],
  ['emojis', '👨‍👩‍👧 Fête 🎸 🏴󠁧󠁢󠁳󠁣󠁴󠁿'],
  ['signs of LIKE', '100% _brut_ \\ %_%'],
  ['text from right to left', 'أغنية الليل'],
  ['signs of JSON and of addresses', '{"id":[1]}/../?a=b&c#d'],
  ['300 letters', 'é'.repeat(300)],
  ['another alphabet', '夜に駆ける'],
  ['accents apart from their letters', 'E\u0301te\u0301'],
];

/** Expected results come from docs/09-plan.md, "Lot A", criteria 1 to 24, and from docs/04. */
describe('organising the music, until the app is opened again', () => {
  let phone: Phone;
  let app: RunningApp;
  let services: AppServices;

  function open(change?: (files: FileStore) => Partial<FileStore>) {
    app = phone.openApp(change);
    const picker = { pickAudioFiles: async () => [] };
    services = createServices({ ...app, picker, player: createFakeAudioPlayer() });
  }
  function openAgain() {
    app.kill();
    open();
  }
  beforeEach(() => {
    phone = createPhone();
    open();
  });
  afterEach(() => {
    app.kill();
    phone.remove();
  });

  let count = 0;
  /** With a real file, or the track would be missing once the app is opened again. */
  async function add(track: Parameters<typeof buildTrack>[0]) {
    count += 1;
    const contentHash = `hash${count}`;
    const filePath = `music/${contentHash}.mp3`;
    await app.files.write(filePath, new Uint8Array(1));
    return app.tracks.insert(buildTrack({ artist: null, contentHash, filePath, ...track }));
  }
  const addCategory = (name: string, trackIds: number[] = [], color = GREEN) => {
    const created = services.categoryEditor.create({ name, color }, trackIds);
    if (!created.ok) throw new Error(created.problem);
    return created.value;
  };
  const tagsOf = (id: number) => {
    const { title, artist, album, genre } = app.library.findTrack(id)!;
    return { title, artist, album, genre };
  };
  /** As the screen does: the fields hold what the track has, and the user changes some of them. */
  function correct(id: number, change: Partial<TypedTags>) {
    const { title, artist, album, genre } = tagsOf(id);
    return services.trackEditor.correct(id, {
      title,
      artist: artist ?? '',
      album: album ?? '',
      genre: genre ?? '',
      ...change,
    });
  }
  const titles = (list: TrackList) => app.library.listTracks(list).map(({ title }) => title);
  const search = (text: string) => titles({ type: 'search', text });
  const tiles = (section: Section) =>
    app.library
      .listSection(section)
      .map(({ name, artist, trackCount }) => [name, artist, trackCount].join('/'));
  const everything = () => ({
    tracks: app.database.all('SELECT * FROM track ORDER BY id'),
    artists: app.database.all('SELECT * FROM artist ORDER BY id'),
    albums: app.database.all('SELECT * FROM album ORDER BY id'),
    genres: app.database.all('SELECT * FROM genre ORDER BY id'),
    categories: app.database.all('SELECT * FROM category ORDER BY id'),
    filing: app.database.all('SELECT * FROM track_category ORDER BY category_id, track_id'),
  });
  const storedFiles = () => Object.values(FOLDERS).flatMap((folder) => app.files.listPaths(folder));

  /** Nothing in the tables that no track uses, and a search text that follows the names. */
  function expectTidy() {
    for (const [table, column] of [
      ['genre', 'genre_id'],
      ['album', 'album_id'],
    ]) {
      expect(
        app.database.all(
          `SELECT * FROM ${table} WHERE id NOT IN
             (SELECT ${column} FROM track WHERE ${column} IS NOT NULL)`,
        ),
      ).toEqual([]);
    }
    for (const { id } of app.tracks.listAll()) {
      const { title, artist, album } = tagsOf(id);
      for (const name of [title, artist, album]) {
        if (name) expect(titles({ type: 'search', text: name })).toContain(title);
      }
    }
  }

  describe('browsing', () => {
    it('A-03 every track is in exactly one tile of each section, whatever its tags', async () => {
      const values = [null, 'Ada', 'ÀDA', '%', 'Zoé'];
      for (const artist of values) {
        for (const album of values) {
          for (const genre of values) {
            await add({ title: `${artist} ${album} ${genre}`, artist, album, genre });
          }
        }
      }
      app.tracks.setMissing([3, 50], true);
      for (const section of SECTIONS.filter((name) => name !== 'category')) {
        const summaries = app.library.listSection(section);
        const ids = summaries.flatMap(({ collection }) =>
          app.library.listTracks(collection).map(({ id }) => id),
        );
        expect(ids.sort((a, b) => a - b)).toEqual(
          Array.from({ length: 125 }, (_, index) => index + 1),
        );
        // The tile without a name comes last, and only once.
        expect(summaries.map(({ name }) => name === null)).toEqual([
          ...Array.from({ length: summaries.length - 1 }, () => false),
          true,
        ]);
        for (const { collection, trackCount } of summaries) {
          expect(app.library.listTracks(collection)).toHaveLength(trackCount);
          expect(app.library.findCollection(collection)).toMatchObject({ trackCount });
        }
      }
    });

    it('A-03 a track without anything can be found, played, filed, corrected and deleted', async () => {
      const id = await add({ title: '?' });
      for (const section of ['genre', 'artist', 'album'] as const) {
        expect(titles({ type: section, id: null })).toEqual(['?']);
      }
      const sport = addCategory('Sport', [id]);
      expect(titles({ type: 'category', id: sport })).toEqual(['?']);
      services.launcher.play({ type: 'album', id: null });
      expect(services.playback.store.getState().queue).toHaveLength(1);
      expect(correct(id, { title: 'Jam' }).ok).toBe(true);
      expect(tagsOf(id)).toEqual({ title: 'Jam', artist: null, album: null, genre: null });
      services.trackEditor.remove(id);
      expect(app.library.countTracks()).toBe(0);
    });

    it('A-05 two albums of the same name by two artists, even after a restart', async () => {
      await add({ title: 'a', artist: 'Ada', album: 'Nuit' });
      await add({ title: 'b', artist: 'Zoé', album: 'NUIT' });
      await add({ title: 'c', artist: 'ADA', album: 'nuit' });
      openAgain();
      expect(tiles('album')).toEqual(['Nuit/Ada/2', 'NUIT/Zoé/1']);
    });

    it('A-04 tracks without a number follow those that have one, and titles ignore accents', async () => {
      await add({ title: 'Zut', album: 'Nuit', trackNumber: 2 });
      await add({ title: 'élan', album: 'Nuit' });
      await add({ title: 'Été', album: 'Nuit' });
      await add({ title: 'Eau', album: 'Nuit' });
      await add({ title: 'Yak', album: 'Nuit', trackNumber: 1 });
      const album = app.library.listSection('album')[0]!.collection;
      expect(titles(album)).toEqual(['Yak', 'Zut', 'Eau', 'élan', 'Été']);
      expect(titles(ALL)).toEqual(['Eau', 'élan', 'Été', 'Yak', 'Zut']);
    });
  });

  describe('searching', () => {
    it.each(NASTY_NAMES)('A-08 A-09 finds a title made of %s', async (_, name) => {
      const id = await add({ title: name, artist: 'Ada' });
      await add({ title: 'Autre', artist: 'Zoé' });
      expect(search(name)).toEqual([app.library.findTrack(id)!.title]);
      expect(search(` ADA   ${name} `)).toHaveLength(1);
      expect(search(`zoe ${name}`)).toEqual([]);
    });

    it('A-08 by title, artist or album, without accents or capitals, in the middle of a word', async () => {
      await add({ title: 'Été', artist: 'Zoé', album: 'Forêt' });
      for (const text of ['ete', 'ÉTÉ', 'zoe', 'ZOÉ', 'foret', 'rêt', 'E\u0301te']) {
        expect(search(text)).toEqual(['Été']);
      }
    });

    it('A-09 each word must be found, in any order, and may be in another field', async () => {
      await add({ title: 'Nuit blanche', artist: 'Ada', album: 'Ligne 41' });
      await add({ title: 'Nuit', artist: 'Zoé', album: 'Blanche neige' });
      await add({ title: 'Jour', artist: 'Ada', album: 'Ligne 41' });
      expect(search('blanche nuit')).toEqual(['Nuit', 'Nuit blanche']);
      expect(search('41 ada blanche')).toEqual(['Nuit blanche']);
      expect(search('ada zoe')).toEqual([]);
    });

    it('A-09 "%" and "_" only find themselves', async () => {
      await add({ title: '100% coton' });
      await add({ title: 'snake_case' });
      await add({ title: 'Brume' });
      expect(search('%')).toEqual(['100% coton']);
      expect(search('_')).toEqual(['snake_case']);
      expect(search('0% c')).toEqual(['100% coton']);
      expect(search('1_0')).toEqual([]);
      expect(search('\\')).toEqual([]);
    });

    it('A-09 the end of a field and the start of the next one are not one word', async () => {
      await add({ title: 'Mer', artist: 'Lin', album: 'Oz' });
      expect(search('merlin')).toEqual([]);
      expect(search('linoz')).toEqual([]);
      expect(search('\u001f')).toEqual(['Mer']);
    });

    it('A-09 200 characters, as many words as possible', async () => {
      await add({ title: 'a b c' });
      expect(search('a b c '.repeat(34).slice(0, 200))).toEqual(['a b c']);
      expect(search('x'.repeat(200))).toEqual([]);
    });
  });

  describe('categories', () => {
    it.each(['Été', 'ete', ' ÉTÉ ', 'E\u0301te\u0301', 'é\u200bté', '\u0000été'])(
      'A-12 "%s" is taken once "Été" exists, for a new category and for another one',
      (name) => {
        addCategory('Été');
        const sport = addCategory('Sport');
        const draft = { name, color: GREEN };
        const refusal = { ok: false, problem: 'NAME_TAKEN' };
        expect(services.categoryEditor.create(draft, [])).toEqual(refusal);
        expect(services.categoryEditor.update(sport, draft)).toEqual(refusal);
        expect(tiles('category')).toEqual(['Été//0', 'Sport//0']);
      },
    );

    it.each(['', '   ', '\t\n', '\u0000', '\u200b\u200e', '\u0301'])(
      'A-12 a name where nothing can be read is refused: %j',
      (name) => {
        const sport = addCategory('Sport');
        const refusal = { ok: false, problem: 'EMPTY_NAME' };
        expect(services.categoryEditor.create({ name, color: GREEN }, [])).toEqual(refusal);
        expect(services.categoryEditor.update(sport, { name, color: GREEN })).toEqual(refusal);
      },
    );

    it.each(NASTY_NAMES)(
      'A-11 A-14 a category named with %s lives a whole life',
      async (_, name) => {
        const id = await add({ title: 'Jam' });
        const category = addCategory(name, [id]);
        openAgain();
        expect(app.library.findCategory(category)?.name).toBe(name);
        expect(services.categoryEditor.create({ name, color: GREEN }, [])).toMatchObject({
          problem: 'NAME_TAKEN',
        });
        const update = services.categoryEditor.update(category, {
          name: 'Sport',
          color: '#F48FC4',
        });
        expect(update.ok).toBe(true);
        addCategory(name);
        services.categoryEditor.remove(category);
        openAgain();
        expect(tiles('category')).toEqual([`${name}//0`]);
        expect(titles(ALL)).toEqual(['Jam']);
      },
    );

    it('A-13 A-14 filing, renaming, emptying and deleting never touch the tracks', async () => {
      const ids = [await add({ title: 'a', artist: 'Ada' }), await add({ title: 'b' })];
      const before = app.database.all('SELECT * FROM track');
      const sport = addCategory('Sport', ids);
      const car = addCategory('Voiture');
      services.categoryEditor.addTracks(car, [ids[0]!, ids[0]!, 999]);
      services.categoryEditor.addTracks(car, [ids[0]!]);
      openAgain();
      expect(tiles('category')).toEqual(['Sport//2', 'Voiture//1']);

      services.categoryEditor.removeTracks(sport, [ids[0]!]);
      services.categoryEditor.update(car, { name: 'Trajet', color: '#FF7A45' });
      openAgain();
      expect(tiles('category')).toEqual(['Sport//1', 'Trajet//1']);
      services.categoryEditor.removeAllTracks(sport);
      services.categoryEditor.remove(car);
      openAgain();
      expect(tiles('category')).toEqual(['Sport//0']);
      expect(app.database.all('SELECT * FROM track')).toEqual(before);
    });

    it('A-16 a deleted category, whose id comes back, does not light the player again', async () => {
      const id = await add({ title: 'Jam' });
      const sport = addCategory('Sport', [id]);
      services.launcher.play({ type: 'category', id: sport });
      services.categoryEditor.remove(sport);
      expect(addCategory('Voiture')).toBe(sport);
      expect(services.playback.store.getState()).toMatchObject({
        categoryId: null,
        isPlaying: true,
      });
    });
  });

  describe('correcting', () => {
    it.each(NASTY_NAMES)('A-18 every field takes %s, and keeps it', async (_, name) => {
      const id = await add({ title: 'Jam' });
      expect(correct(id, { title: name, artist: name, album: name, genre: name }).ok).toBe(true);
      const expected = { title: name, artist: name, album: name, genre: name };
      expect(tagsOf(id)).toEqual(expected);
      openAgain();
      expect(tagsOf(id)).toEqual(expected);
      expect(tiles('artist')).toEqual([`${name}//1`]);
      expect(tiles('album')).toEqual([`${name}/${name}/1`]);
      expect(tiles('genre')).toEqual([`${name}//1`]);
      expectTidy();
    });

    it.each(['title', 'artist', 'album', 'genre'] as const)(
      'A-18 correcting the %s alone leaves the other fields and the other tracks',
      async (field) => {
        const tags = { artist: 'Ada', album: 'Nuit', genre: 'Jazz' };
        const id = await add({ title: 'Jam', ...tags, trackNumber: 4 });
        const other = await add({ title: 'Brume', ...tags, trackNumber: 5 });
        const sport = addCategory('Sport', [id, other]);
        correct(id, { [field]: 'Autre' });
        openAgain();

        expect(tagsOf(id)).toEqual({ title: 'Jam', ...tags, [field]: 'Autre' });
        expect(tagsOf(other)).toEqual({ title: 'Brume', ...tags });
        expect(app.library.listTracks({ type: 'category', id: sport })).toHaveLength(2);
        expect(search('autre')).toEqual(field === 'genre' ? [] : [tagsOf(id).title]);
        expectTidy();
      },
    );

    it('A-18 a title of 300 letters is not cut when only the artist is corrected', async () => {
      const title = 'x'.repeat(300);
      const id = await add({ title });
      correct(id, { artist: 'Ada' });
      expect(tagsOf(id).title).toBe(title);
    });

    it('A-18 A-19 there and back again, then a restart, gives the same library', async () => {
      const ids = [
        await add({ title: 'a', artist: 'Ada', album: 'Nuit', genre: 'Jazz' }),
        await add({ title: 'b', artist: 'Ada', album: 'Nuit', genre: 'Jazz' }),
        await add({ title: 'c', artist: 'Zoé', album: 'Nuit', genre: null }),
        await add({ title: 'd', artist: 'Motel', album: 'Best of', albumArtist: 'Divers' }),
      ];
      const sections = () => SECTIONS.map(tiles);
      const before = { tags: ids.map(tagsOf), sections: sections() };
      for (const id of ids) {
        const original = tagsOf(id);
        correct(id, { title: 'z', artist: 'zoe', album: 'NUIT', genre: 'Électro' });
        correct(id, { artist: '', album: '', genre: '' });
        correct(id, {
          title: original.title,
          artist: original.artist ?? '',
          album: original.album ?? '',
          genre: original.genre ?? '',
        });
      }
      openAgain();
      expect(ids.map(tagsOf)).toEqual(before.tags);
      expectTidy();
      // "Best of" has no longer any trace of "Divers": the track had left it.
      expect(tiles('album').slice(1)).toEqual(['Nuit/Ada/2', 'Nuit/Zoé/1']);
      expect(tiles('artist')).toEqual(['Ada//2', 'Motel//1', 'Zoé//1']);
      expect(tiles('genre')).toEqual(['Jazz//2', '//2']);
    });

    // DEFECT: `findSigner` (src/data/trackRepository.ts:141) signs an album that the track does not
    // have yet with the artist of the track. A track taken out of a compilation by mistake, or whose
    // album was missing from the start, can never join the others: a second tile of the same name
    // appears next to the first one.
    it.failing('A-18 a track joins a compilation once its album is typed', async () => {
      const compilation = { album: 'Best of', albumArtist: 'Divers' };
      const id = await add({ title: 'a', artist: 'Ada', ...compilation });
      await add({ title: 'b', artist: 'Zoé', ...compilation });
      correct(id, { album: '' });
      expect(tiles('album')).toEqual(['Best of/Divers/1', '//1']);
      correct(id, { album: 'Best of' });
      expect(tiles('album')).toEqual(['Best of/Divers/2']);
    });

    it('A-19 an artist corrected to one that exists joins him, whatever is typed', async () => {
      await add({ title: 'a', artist: 'Zoé Brun' });
      for (const typed of ['zoe brun', 'ZOÉ BRUN', '  Zoe   Brun ', 'Zoe\u0301 Brun']) {
        const id = await add({ title: 'b', artist: 'Zoe B.' });
        correct(id, { artist: typed });
        expect(tiles('artist')).toEqual(['Zoé Brun//2']);
        expect(tagsOf(id).artist).toBe('Zoé Brun');
        services.trackEditor.remove(id);
      }
    });

    it('A-19 the albums of an artist who joins another one become one', async () => {
      await add({ title: 'a', artist: 'Zoé', album: 'Nuit', trackNumber: 1 });
      const id = await add({ title: 'b', artist: 'Zoé B', album: 'nuit', trackNumber: 2 });
      correct(id, { artist: 'zoe' });
      expect(tiles('album')).toEqual(['Nuit/Zoé/2']);
      expect(titles(app.library.listSection('album')[0]!.collection)).toEqual(['a', 'b']);
    });

    it('A-19 an album, an artist and a genre disappear with their last track', async () => {
      const id = await add({ title: 'a', artist: 'Ada', album: 'Nuit', genre: 'Jazz' });
      const [artist] = app.library.listSection('artist');
      correct(id, { artist: 'Zoé', album: 'Jour', genre: 'Dub' });
      expect(app.library.findCollection(artist!.collection)).toBeNull();
      expect(SECTIONS.slice(1).map(tiles)).toEqual([['Dub//1'], ['Zoé//1'], ['Jour/Zoé/1']]);
      services.trackEditor.remove(id);
      for (const table of ['artist', 'album', 'genre']) {
        expect(app.database.all(`SELECT * FROM ${table}`)).toEqual([]);
      }
    });

    it('A-18 a correction that changes nothing changes nothing', async () => {
      const tags = { artist: 'ada', album: 'Best of', albumArtist: 'Divers', genre: 'Jazz' };
      const id = await add({ title: 'a', ...tags });
      await add({ title: 'b', ...tags, artist: 'Zoé' });
      const before = everything();
      correct(id, {});
      expect(everything()).toEqual(before);
    });

    it('A-18 A-24 a filed track, corrected, loses its file, and comes back as it was', async () => {
      const report = await app.importFiles(fixture('tagged.mp3'));
      expect(report.outcomes).toMatchObject([{ status: 'added' }]);
      const { id } = app.tracks.listAll()[0]!;
      const sport = addCategory('Sport', [id]);
      correct(id, { title: 'Corrigé', artist: 'Zoé', genre: '' });
      const before = app.library.findTrack(id);
      storedFiles().forEach((path) => app.files.remove(path));
      openAgain();
      expect(app.library.findTrack(id)).toMatchObject({ title: 'Corrigé', isMissing: true });

      expect((await app.importFiles(fixture('tagged.mp3'))).outcomes).toMatchObject([
        { status: 'added', trackId: id },
      ]);
      openAgain();
      expect(app.library.findTrack(id)).toEqual(before);
      expect(titles({ type: 'category', id: sport })).toEqual(['Corrigé']);
      expect(existsSync(fileURLToPath(app.files.toUri(before!.artworkPath!)))).toBe(true);
    });
  });

  describe('deleting', () => {
    it('A-21 erases the file and the artwork, and leaves the original', async () => {
      const original = phone.sourceFile('Jam.wav', buildWavFile(8000));
      await app.importFiles(original, fixture('tagged.mp3'));
      expect(storedFiles()).toHaveLength(3);
      addCategory(
        'Sport',
        app.tracks.listAll().map(({ id }) => id),
      );
      for (const { id } of app.tracks.listAll()) services.trackEditor.remove(id);

      expect(storedFiles()).toEqual([]);
      expect(existsSync(fileURLToPath(original.uri))).toBe(true);
      expect(existsSync(fileURLToPath(fixture('tagged.mp3').uri))).toBe(true);
      const { categories, ...rest } = everything();
      expect(categories).toHaveLength(1);
      expect(Object.values(rest).flat()).toEqual([]);

      // It can come back, with the tags of its file.
      await app.importFiles(original);
      expect(titles(ALL)).toEqual(['Jam']);
    });

    it('A-21 A-24 a track that has lost its file, and then its artwork', async () => {
      await app.importFiles(fixture('tagged.mp3'));
      const { id } = app.tracks.listAll()[0]!;
      app.files.listPaths('music').forEach((path) => app.files.remove(path));
      openAgain();
      services.trackEditor.remove(id);
      expect(storedFiles()).toEqual([]);
      expect(app.library.countTracks()).toBe(0);
    });

    // DEFECT: `erase` (src/services/trackEditor.ts:27) trusts the paths of the row. They are always
    // built from a hash today, so only a damaged database can lead there: on the phone,
    // "SQLite/library.db" would erase the whole library.
    it.failing('A-21 a damaged row cannot make the app erase another file', async () => {
      const library = '../library.db';
      expect(app.files.exists(library)).toBe(true);
      const id = app.tracks.insert(buildTrack({ contentHash: 'x', filePath: library }));
      services.trackEditor.remove(id);
      expect(app.files.exists(library)).toBe(true);
    });

    it.each([0, 1, 2])(
      'A-23 the process is killed after %i of the two files is erased',
      async (erasedCount) => {
        await app.importFiles(
          fixture('tagged.mp3'),
          phone.sourceFile('Jam.wav', buildWavFile(8000)),
        );
        const tagged = app.tracks.listAll().find(({ artworkPath }) => artworkPath)!;
        app.kill();
        let calls = 0;
        open((files) => ({
          remove(path) {
            calls += 1;
            if (calls <= erasedCount) files.remove(path);
          },
        }));
        services.trackEditor.remove(tagged.id);
        openAgain();

        expect(titles(ALL)).toEqual(['Jam']);
        expect(app.tracks.listAll()[0]!.isMissing).toBe(false);
        expect(storedFiles()).toEqual([app.tracks.listAll()[0]!.filePath]);
      },
    );

    it.each(['a deletion', 'a correction'])(
      'A-23 %s cut at any of its steps in the database is done entirely or not at all',
      async (change) => {
        const id = await add({ title: 'a', artist: 'Ada', album: 'Nuit', genre: 'Jazz' });
        await add({ title: 'b', artist: 'Zoé', album: 'Best of', albumArtist: 'Divers' });
        addCategory('Sport', [id]);
        const before = { library: everything(), files: storedFiles() };
        const { run } = app.database;

        /** Returns false when the change was over before this step. */
        function isCutAt(lastStep: number): boolean {
          let step = 0;
          app.database.run = (sql, params) => {
            if (step === lastStep) throw new Error('killed');
            step += 1;
            run(sql, params);
          };
          try {
            if (change === 'a deletion') services.trackEditor.remove(id);
            else correct(id, { title: 'c', artist: 'Zoé', album: 'Jour', genre: 'Dub' });
            return false;
          } catch {
            return true;
          } finally {
            app.database.run = run;
          }
        }
        let stepCount = 0;
        for (; isCutAt(stepCount); stepCount += 1) {
          expect({ library: everything(), files: storedFiles() }).toEqual(before);
        }
        expect(stepCount).toBeGreaterThan(3);
        expect(everything()).not.toEqual(before.library);
      },
    );
  });
});
