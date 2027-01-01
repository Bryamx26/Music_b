import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createSettingRepository } from '@/data/settingRepository';
import { addedFiles, rejectedFiles, type ImportReport } from '@/domain/importReport';
import { describeRejection } from '@/strings';

import { buildFlacFile, buildFlacFileWithoutAudio } from '../support/flac';
import { createPhone, type Phone, type RunningApp } from '../support/phone';
import { fixture } from '../support/testLibrary';
import { buildWavFile, buildWavHeader } from '../support/wav';

/** The tags, then the single frame that describes the others: 56 kbit/s at 22.05 kHz is 182 bytes. */
function buildMp3FileWithoutSound(): Buffer {
  const file = readFileSync(join(__dirname, '../fixtures/tagged.mp3'));
  const firstFrame = file.indexOf(Buffer.from([0xff, 0xf3]));
  const size = 182;
  const description = file.subarray(firstFrame, firstFrame + size);
  if (!description.includes('Info')) throw new Error('This frame describes nothing.');
  return file.subarray(0, firstFrame + size);
}

const MEGABYTE = 1_000_000;
const GIGABYTE = 1_000_000_000;

/** Expected results come from docs/09-plan.md, "Tranche 1", criteria 1 to 9. */
describe('importing files, slice 1', () => {
  let phone: Phone;
  let app: RunningApp;

  beforeEach(() => {
    phone = createPhone();
    app = phone.openApp();
  });
  afterEach(() => {
    app.kill();
    phone.remove();
  });

  const settings = () => createSettingRepository(app.database);
  const restart = () => {
    app.kill();
    app = phone.openApp();
  };
  const titles = () => app.tracks.listAll().map(({ title }) => title);
  const wav = (name: string, dataByteCount: number) =>
    phone.sourceFile(name, buildWavFile(dataByteCount));
  const reasons = (report: ImportReport) =>
    rejectedFiles(report).map(({ rejection }) => describeRejection(rejection));
  const store = (key: string, value: string) =>
    app.database.run('INSERT OR REPLACE INTO setting (key, value) VALUES (?, ?)', [key, value]);

  describe('S1-01 S1-02 the size limit', () => {
    it.each([50, 100, 200, 500])(
      'S1-01 %i Mo: a file of that size is accepted, one byte more is not',
      async (megabytes) => {
        settings().saveMaxFileBytes(megabytes * MEGABYTE);
        const report = await app.importFiles(
          phone.wavOfSize('juste.wav', megabytes * MEGABYTE),
          phone.wavOfSize('trop.wav', megabytes * MEGABYTE + 1),
        );

        expect(addedFiles(report).map(({ fileName }) => fileName)).toEqual(['juste.wav']);
        expect(reasons(report)).toEqual([`${megabytes + 1} Mo, ta limite est de ${megabytes} Mo`]);
      },
    );

    it('S1-01 a new limit is used by the next imports, also after a restart', async () => {
      const file = phone.wavOfSize('concert.wav', 150 * MEGABYTE);
      expect(reasons(await app.importFiles(file))).toEqual(['150 Mo, ta limite est de 100 Mo']);

      settings().saveMaxFileBytes(200 * MEGABYTE);
      restart();

      expect(settings().maxFileBytes()).toBe(200 * MEGABYTE);
      expect(addedFiles(await app.importFiles(file))).toHaveLength(1);
      restart();
      expect(titles()).toEqual(['concert']);
    });

    it('S1-02 a lower limit deletes nothing, even after a restart, but rules the next import', async () => {
      await app.importFiles(phone.wavOfSize('long.wav', 90 * MEGABYTE), wav('court.wav', 8000));
      settings().saveMaxFileBytes(50 * MEGABYTE);
      restart();

      expect(titles()).toEqual(['court', 'long']);
      expect(app.files.listPaths('music')).toHaveLength(2);
      expect(app.tracks.listAll().some(({ isMissing }) => isMissing)).toBe(false);
      const report = await app.importFiles(phone.wavOfSize('autre.wav', 60 * MEGABYTE));
      expect(reasons(report)).toEqual(['60 Mo, ta limite est de 50 Mo']);
    });

    it.each(['', 'abc', '-1', '0', 'NaN', '1e999', '50,5', '100 Mo'])(
      'S1-01 UC-08 the unreadable setting "%s" counts as 100 Mo',
      async (value) => {
        store('max_file_bytes', value);
        const report = await app.importFiles(
          phone.wavOfSize('juste.wav', 100 * MEGABYTE),
          phone.wavOfSize('trop.wav', 100 * MEGABYTE + 1),
        );
        expect(addedFiles(report)).toHaveLength(1);
        expect(reasons(report)).toEqual(['101 Mo, ta limite est de 100 Mo']);
      },
    );

    // DEFECT: `parseMaxFileBytes` takes any whole number. With "1", every file is refused, the message
    // says "ta limite est de 1 Mo", and none of the four choices is shown as chosen.
    it.failing.each(['1', '73000000', '900000000000'])(
      'S1-01 UC-08 the setting "%s", which is not one of the four choices, counts as 100 Mo',
      (value) => {
        store('max_file_bytes', value);
        expect(settings().maxFileBytes()).toBe(100 * MEGABYTE);
      },
    );

    it('S1-18 unknown values of shuffle and repeat count as off', () => {
      store('shuffle', 'maybe');
      store('repeat', 'sometimes');
      expect(settings().playMode()).toEqual({ isShuffled: false, repeat: 'off' });
    });
  });

  describe('S1-03 a phone that is almost full', () => {
    /** The free space goes down with each copy, as on a real phone. */
    function openAppWithFreeBytes(startBytes: number) {
      let freeBytes = startBytes;
      app.kill();
      app = phone.openApp((files) => ({
        freeBytes: () => freeBytes,
        async copyToTmp(uri) {
          freeBytes -= (await files.inspect(uri)).sizeBytes ?? 0;
          return files.copyToTmp(uri);
        },
      }));
      return () => freeBytes;
    }
    const names = (report: ImportReport) => [
      addedFiles(report).map(({ fileName }) => fileName),
      rejectedFiles(report).map(({ fileName }) => fileName),
    ];

    it('S1-03 stops in the middle of the batch, keeps what is copied and lists the rest', async () => {
      const freeBytes = openAppWithFreeBytes(GIGABYTE + 25 * MEGABYTE);
      const report = await app.importFiles(
        ...[10, 9, 8, 1, 2].map((megabytes) =>
          phone.wavOfSize(`${megabytes}.wav`, megabytes * MEGABYTE),
        ),
      );

      expect(names(report)).toEqual([
        ['10.wav', '9.wav'],
        ['8.wav', '1.wav', '2.wav'],
      ]);
      expect(reasons(report)).toEqual(
        Array(3).fill(
          'Plus assez de place : 1 Go doit rester libre. Libère de l’espace, puis réessaie.',
        ),
      );
      expect(freeBytes()).toBeGreaterThanOrEqual(GIGABYTE);
      expect(titles()).toEqual(['10', '9']);
      expect(app.files.listPaths('music')).toHaveLength(2);
      expect(app.files.listPaths('tmp')).toEqual([]);
    });

    it('S1-03 a file may leave exactly 1 Go free, not one byte less', async () => {
      openAppWithFreeBytes(GIGABYTE + 10 * MEGABYTE);
      const exact = await app.importFiles(phone.wavOfSize('a.wav', 10 * MEGABYTE));
      expect(names(exact)).toEqual([['a.wav'], []]);

      openAppWithFreeBytes(GIGABYTE + 10 * MEGABYTE - 1);
      const short = await app.importFiles(phone.wavOfSize('b.wav', 10 * MEGABYTE));
      expect(names(short)).toEqual([[], ['b.wav']]);
    });

    it('S1-03 imports again once some space is free', async () => {
      openAppWithFreeBytes(GIGABYTE - 1);
      const file = wav('Jam.wav', 8000);
      expect(names(await app.importFiles(file))).toEqual([[], ['Jam.wav']]);
      openAppWithFreeBytes(2 * GIGABYTE);
      expect(names(await app.importFiles(file))).toEqual([['Jam.wav'], []]);
    });

    it('S1-03 a disk that fills up during the copy leaves nothing behind', async () => {
      app.kill();
      let copies = 0;
      app = phone.openApp((files) => ({
        async copyToTmp(uri) {
          copies += 1;
          if (copies === 2) throw new Error('ENOSPC: no space left on device');
          return files.copyToTmp(uri);
        },
      }));
      const report = await app.importFiles(
        wav('a.wav', 8000),
        wav('b.wav', 8004),
        wav('c.wav', 8008),
      );
      expect(names(report)).toEqual([['a.wav', 'c.wav'], ['b.wav']]);
      expect(app.files.listPaths('tmp')).toEqual([]);
    });
  });

  it('S1-04 refuses ALAC with a clear reason, and keeps the AAC file of the same batch', async () => {
    const report = await app.importFiles(
      fixture('alac.m4a'),
      { ...fixture('alac.m4a'), name: 'renommé.mp3' },
      fixture('tagged.m4a'),
    );
    expect(addedFiles(report).map(({ fileName }) => fileName)).toEqual(['tagged.m4a']);
    expect(reasons(report)).toHaveLength(2);
    reasons(report).forEach((reason) => expect(reason).toMatch(/ALAC/));
    expect(app.files.listPaths('music')).toHaveLength(1);
  });

  describe('S1-05 tags with null or invisible characters', () => {
    const importTags = async (tags: Record<string, string>) => {
      const report = await app.importFiles(phone.sourceFile('Brouillon.flac', buildFlacFile(tags)));
      expect(addedFiles(report)).toHaveLength(1);
      return app.tracks.listAll()[0]!;
    };

    // DEFECT: `cleanTag` (src/domain/text.ts) gives up the whole tag as soon as it holds a null
    // character. Criterion 5 says that the character is removed, and that the tag only counts as
    // absent when nothing readable is left. tests/domain/rules.test.ts still asserts the old rule.
    it.failing.each([
      ['at the start', '\0Intro'],
      ['in the middle', 'In\0tro'],
      ['at the end', 'Intro\0'],
      ['everywhere', '\0In\0\0tro\0\0'],
    ])('S1-05 removes null characters %s, and keeps the rest', async (_, tag) => {
      const track = await importTags({ TITLE: tag, ARTIST: tag, ALBUM: tag });
      expect(track).toMatchObject({ title: 'Intro', artist: 'Intro', album: 'Intro' });
    });

    // DEFECT: `cleanTag` only looks for them to know whether something else is left. They stay in the
    // title: the search then misses "Intro", and two artists with the same name can appear.
    it.failing.each([
      ['a zero-width space', '\u200bIn\u200btro\u200b'],
      ['a control character', '\u0007Intro\u0001'],
      ['a direction mark', '\u200eIntro\u202c'],
    ])('S1-05 removes %s from a readable tag', async (_, tag) => {
      const track = await importTags({ TITLE: tag, ARTIST: tag });
      expect(track).toMatchObject({ title: 'Intro', artist: 'Intro' });
    });

    // DEFECT: one unknown character, drawn "\uFFFD", makes the whole tag absent: "Caf\uFFFD del Mar"
    // becomes the name of the file, although it can be read.
    it.failing('S1-05 keeps a tag that is still readable around a damaged letter', async () => {
      expect((await importTags({ TITLE: 'Caf\uFFFD del Mar' })).title).toMatch(/^Caf.? del Mar$/);
    });

    it.each([
      ['null characters', '\0\0'],
      ['null and invisible characters', '\0\u200b \u200e\0'],
      ['spaces', '   '],
    ])('S1-05 a tag made only of %s is absent', async (_, tag) => {
      const track = await importTags({ TITLE: tag, ARTIST: tag, ALBUM: tag, GENRE: tag });
      expect(track).toMatchObject({ title: 'Brouillon', artist: null, album: null });
    });

    it('S1-05 keeps an emoji made of several characters, and accents', async () => {
      const track = await importTags({ TITLE: '👩\u200d🎤 Été', ARTIST: 'Zoe\u0308' });
      expect(track.title).toBe('👩\u200d🎤 Été');
      expect(track.artist?.normalize('NFC')).toBe('Zoë');
    });
  });

  it.each([
    ['FLAC', 'coupé.flac', () => buildFlacFileWithoutAudio()],
    ['WAV', 'coupé.wav', () => buildWavHeader(MEGABYTE)],
  ])('S1-06 declares a %s file without any sound as damaged', async (_, name, build) => {
    const report = await app.importFiles(phone.sourceFile(name, build()));
    expect(reasons(report)).toEqual(['Fichier abîmé, lecture impossible']);
    expect(app.files.listPaths('music')).toEqual([]);
  });

  // DEFECT: `holdsSound` (src/adapters/musicMetadataReader.ts) trusts every MP3. Most of them start
  // with a frame that only describes the others ("Xing" or "Info"), and announces the whole duration.
  // A file cut just after it is added as a healthy track of 2 seconds.
  it.failing('S1-06 declares an MP3 file without any sound as damaged', async () => {
    const report = await app.importFiles(phone.sourceFile('coupé.mp3', buildMp3FileWithoutSound()));
    expect(reasons(report)).toEqual(['Fichier abîmé, lecture impossible']);
  });

  it.each([
    ['Vol. 3 - Live', 'Vol. 3 - Live'],
    ['01. Intro', '01. Intro'],
    ['Mr. Blue.wav', 'Mr. Blue'],
    ['Live 12.05.2026', 'Live 12.05.2026'],
    ['Piste.WAV', 'Piste'],
  ])('S1-07 the name "%s" gives the title "%s"', async (name, title) => {
    await app.importFiles(wav(name, 8000));
    expect(titles()).toEqual([title]);
  });

  describe('S1-08 two imports at the same time', () => {
    it('S1-08 lose no file and report everything', async () => {
      const files = Array.from({ length: 12 }, (_, index) => wav(`${index}.wav`, 8000 + index * 4));
      const [first, second, third] = await Promise.all([
        app.importFiles(...files.slice(0, 8)),
        app.importFiles(...files.slice(4)),
        app.importFiles(...files.slice(0, 2)),
      ]);

      expect(titles()).toHaveLength(12);
      expect(app.files.listPaths('music')).toHaveLength(12);
      expect([first, second, third].map((report) => addedFiles(report).length)).toEqual([8, 4, 0]);
      expect([first, second, third].map((report) => report.outcomes.length)).toEqual([8, 8, 2]);
      restart();
      expect(app.tracks.listAll().some(({ isMissing }) => isMissing)).toBe(false);
    });

    it('S1-08 a failure of the first one does not stop the second one', async () => {
      app.kill();
      let inspections = 0;
      app = phone.openApp((files) => ({
        async inspect(uri) {
          inspections += 1;
          if (inspections === 1) throw new Error('the source has gone');
          return files.inspect(uri);
        },
      }));
      const [first, second] = await Promise.all([
        app.importFiles(wav('a.wav', 8000)),
        app.importFiles(wav('b.wav', 8004)),
      ]);
      expect(reasons(first)).toEqual(['Import impossible. Réessaie.']);
      expect(addedFiles(second)).toHaveLength(1);
    });
  });

  describe('S1-09 a file lost while the app is open', () => {
    const loseFiles = () => app.files.listPaths('music').forEach((path) => app.files.remove(path));

    it.each(['Jam.wav', 'Autre nom.wav', 'sans extension'])(
      'S1-09 comes back when it is imported as "%s", with its title and its place',
      async (secondName) => {
        const file = wav('Jam.wav', 8000);
        await app.importFiles(file);
        const before = app.tracks.listAll();
        loseFiles();

        const report = await app.importFiles({ ...file, name: secondName });

        expect(addedFiles(report)).toHaveLength(1);
        expect(app.tracks.listAll()).toEqual(before);
        expect(app.files.exists(before[0]!.filePath)).toBe(true);
        restart();
        expect(app.tracks.listAll()).toEqual(before);
      },
    );

    it('S1-09 then counts as already there again', async () => {
      const file = wav('Jam.wav', 8000);
      await app.importFiles(file);
      loseFiles();
      await app.importFiles(file);
      expect(reasons(await app.importFiles(file))).toEqual(['Déjà dans ta musique : Jam']);
    });

    it('S1-09 twice in the same batch: back once, then already there', async () => {
      const file = wav('Jam.wav', 8000);
      await app.importFiles(file);
      loseFiles();
      const report = await app.importFiles(file, { ...file, name: 'copie.wav' });
      expect(addedFiles(report)).toHaveLength(1);
      expect(reasons(report)).toEqual(['Déjà dans ta musique : Jam']);
      expect(titles()).toEqual(['Jam']);
    });

    it('S1-09 tells the screens that the track is back', async () => {
      const file = wav('Jam.wav', 8000);
      await app.importFiles(file);
      loseFiles();
      const listener = jest.fn();
      app.tracks.subscribe(listener);
      await app.importFiles(file);
      expect(listener).toHaveBeenCalled();
    });
  });
});
