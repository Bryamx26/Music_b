import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { addedFiles, rejectedFiles, type ImportReport } from '@/domain/importReport';
import { describeRejection } from '@/strings';

import { buildFlacFile, buildFlacFileWithoutAudio } from '../support/flac';
import { createPhone, type Phone, type RunningApp } from '../support/phone';
import { fixture } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

const LIMIT_BYTES = 100_000_000;
const RESERVE_BYTES = 1_000_000_000;

/** What the report writes under the name of each file left aside. */
const reasons = (report: ImportReport) =>
  rejectedFiles(report).map(({ fileName, rejection }) => [fileName, describeRejection(rejection)]);

describe('importing files', () => {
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

  const titles = () => app.tracks.listAll().map(({ title }) => title);
  /** Each length gives another content, so another track. */
  const wav = (name: string, dataByteCount: number) =>
    phone.sourceFile(name, buildWavFile(dataByteCount));

  describe('S0-01 a chosen file appears with its title, artist and duration', () => {
    it('S0-01 recognises a file from its content when its extension is wrong', async () => {
      const report = await app.importFiles(
        phone.sourceFile('really-flac.mp3', buildFlacFile({ TITLE: 'Brume', ARTIST: 'Ada' })),
      );

      expect(addedFiles(report)).toHaveLength(1);
      expect(app.tracks.listAll()).toMatchObject([
        {
          title: 'Brume',
          artist: 'Ada',
          durationMs: 2000,
          filePath: expect.stringMatching(/\.flac$/),
        },
      ]);
    });

    it('S0-01 adds 9 files out of 10 and names the damaged one (UC-02)', async () => {
      const files = Array.from({ length: 10 }, (_, index) =>
        index === 4
          ? phone.sourceFile('abîmé.mp3', Buffer.concat([Buffer.from('ID3'), Buffer.alloc(3000)]))
          : wav(`piste ${index}.wav`, 4000 + index * 4),
      );

      const report = await app.importFiles(...files);

      expect(addedFiles(report)).toHaveLength(9);
      expect(reasons(report)).toEqual([['abîmé.mp3', 'Fichier abîmé, lecture impossible']]);
      expect(titles()).toHaveLength(9);
      expect(app.files.listPaths('music')).toHaveLength(9);
      expect(app.files.listPaths('tmp')).toEqual([]);
    });

    it('S0-01 sorts a batch where every file has another problem', async () => {
      const good = wav('bon.wav', 8000);
      const report = await app.importFiles(
        phone.wavOfSize('trop lourd.wav', LIMIT_BYTES + 1),
        good,
        { ...good, name: 'copie.wav' },
        phone.sourceFile(
          'photo.mp3',
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8]),
        ),
        phone.sourceFile('vide.mp3', Buffer.alloc(0)),
        wav('autre.mp3', 8004),
      );

      expect(addedFiles(report).map(({ fileName }) => fileName)).toEqual(['bon.wav', 'autre.mp3']);
      expect(rejectedFiles(report).map(({ fileName }) => fileName)).toEqual([
        'trop lourd.wav',
        'copie.wav',
        'photo.mp3',
        'vide.mp3',
      ]);
      expect(app.files.listPaths('tmp')).toEqual([]);
    });

    // DEFECT: the CHECK (length(trim(title)) > 0) of schema.sql, and the same one on the keys of
    // artist, album and genre, stop at the first NUL character, which cleanTag lets through. A
    // healthy file is then refused with "Import impossible. Réessaie.", and trying again fails too.
    it.failing.each([
      ['title', { TITLE: '\u0000Intro', ARTIST: 'Ada' }],
      ['artist', { TITLE: 'Intro', ARTIST: '\u0000' }],
      ['genre', { TITLE: 'Intro', GENRE: '\u0000' }],
    ])('S0-01 adds a healthy file whose %s starts with a NUL character', async (_, tags) => {
      const report = await app.importFiles(phone.sourceFile('intro.flac', buildFlacFile(tags)));

      expect(reasons(report)).toEqual([]);
      expect(titles()).toHaveLength(1);
    });

    // DEFECT: only the header is read, and the header of a FLAC file announces a duration. A file cut
    // before its first sound is added as a healthy track; its damage only shows when it is played.
    it.failing('S0-01 reports a FLAC file that holds no sound at all as damaged', async () => {
      const report = await app.importFiles(
        phone.sourceFile('coupé.flac', buildFlacFileWithoutAudio()),
      );

      expect(reasons(report)).toEqual([['coupé.flac', 'Fichier abîmé, lecture impossible']]);
    });

    it('S0-01 keeps a tag of one million characters without failing', async () => {
      const title = 'x'.repeat(1_000_000);
      await app.importFiles(phone.sourceFile('long.flac', buildFlacFile({ TITLE: title })));

      expect(titles()).toEqual([title]);
    });
  });

  describe('S0-02 a file without information takes its name as title, by "Inconnu"', () => {
    it.each([
      ['accents', 'Été à Liège.wav', 'Été à Liège'],
      ['decomposed accents', 'E\u0301te\u0301.wav', 'E\u0301te\u0301'],
      ['emoji', 'Concert 🎸🔥.wav', 'Concert 🎸🔥'],
      ['quotes', `L'"autre" — «jour».wav`, `L'"autre" — «jour»`],
      ['SQL', `x'); DROP TABLE track; --.wav`, `x'); DROP TABLE track; --`],
      ['LIKE wildcards', '100%_pur.wav', '100%_pur'],
      ['a path', '../../databases/library.db.wav', '../../databases/library.db'],
      ['5,000 characters', `${'é'.repeat(5000)}.wav`, 'é'.repeat(5000)],
    ])('S0-02 a name with %s', async (_, name, title) => {
      await app.importFiles(wav(name, 8000));

      expect(app.tracks.listAll()).toMatchObject([
        { title, artist: null, filePath: expect.stringMatching(/^music\/[0-9a-f]{32}\.wav$/) },
      ]);
    });

    it.each([
      ['no name', ''],
      ['only an extension', '.wav'],
      ['only spaces', '   .wav'],
    ])('S0-02 still adds a file with %s, under a title that can be read', async (_, name) => {
      await app.importFiles(wav(name, 8000));

      expect(titles()).toEqual([expect.stringMatching(/\S/)]);
    });

    it('S0-02 treats tags made only of spaces as absent', async () => {
      await app.importFiles(
        phone.sourceFile(
          'Brouillon.flac',
          buildFlacFile({ TITLE: ' \u00a0\u3000', ARTIST: '\t ' }),
        ),
      );

      expect(app.tracks.listAll()).toMatchObject([{ title: 'Brouillon', artist: null }]);
    });

    // DEFECT: cleanTag says that it "treats a tag without any visible character as absent", but it
    // only knows spaces and accents. The library then shows a row without title, and without
    // "Inconnu".
    it.failing.each([
      ['control characters', '\u0001\u0002'],
      ['zero-width characters', '\u200b\u200e'],
    ])('S0-02 treats tags made only of %s as absent', async (_, tag) => {
      await app.importFiles(
        phone.sourceFile('Brouillon.flac', buildFlacFile({ TITLE: tag, ARTIST: tag })),
      );

      expect(app.tracks.listAll()).toMatchObject([{ title: 'Brouillon', artist: null }]);
    });

    // DEFECT: removeExtension cuts at the last dot, whatever follows it. Android gives some files
    // without any extension: "Vol. 3 - Live" becomes "Vol".
    it.failing('S0-02 keeps the whole name when it has a dot but no extension', async () => {
      await app.importFiles(wav('Vol. 3 - Live', 8000));

      expect(titles()).toEqual(['Vol. 3 - Live']);
    });
  });

  describe('S0-03 the same file imported twice appears once, and the report says so', () => {
    it('S0-03 in the same batch, in a later one, and under another name and extension', async () => {
      const file = wav('Jam.wav', 8000);
      const first = await app.importFiles(file, file);
      const second = await app.importFiles({ ...file, name: 'Jam (1).mp3' });

      expect(reasons(first)).toEqual([['Jam.wav', 'Déjà dans ta musique : Jam']]);
      expect(reasons(second)).toEqual([['Jam (1).mp3', 'Déjà dans ta musique : Jam']]);
      expect(titles()).toEqual(['Jam']);
      expect(app.files.listPaths('music')).toHaveLength(1);
    });

    // DEFECT: both imports look for the duplicate before either has written its row. The slower one
    // fails on the UNIQUE constraint, then trackStorage deletes "its" file, which is the file of the
    // track just added: the music is lost, and the library still shows it as available.
    // No screen can start two imports today: only useImport.ts, a hook, prevents it.
    it.failing('S0-03 when two imports of it run at the same time, without losing it', async () => {
      const file = wav('Jam.wav', 8000);
      await Promise.all([app.importFiles(file), app.importFiles({ ...file, name: 'Copie.wav' })]);

      const [track] = app.tracks.listAll();
      expect(titles()).toHaveLength(1);
      expect(app.files.listPaths('music')).toEqual([track?.filePath]);
    });

    it('S0-03 two different files with the same name are two tracks', async () => {
      await app.importFiles(wav('Piste 1.wav', 8000), wav('Piste 1.wav', 8004));

      expect(titles()).toEqual(['Piste 1', 'Piste 1']);
    });
  });

  describe('S0-04 a file over 100 MB is left aside with its weight and the limit', () => {
    it('S0-04 accepts a file of exactly the limit, and refuses one byte more', async () => {
      const report = await app.importFiles(
        phone.wavOfSize('juste.wav', LIMIT_BYTES),
        phone.wavOfSize('un octet de trop.wav', LIMIT_BYTES + 1),
      );

      expect(addedFiles(report)).toMatchObject([{ fileName: 'juste.wav' }]);
      expect(reasons(report)).toEqual([
        ['un octet de trop.wav', '101 Mo, ta limite est de 100 Mo'],
      ]);
    });

    it('S0-04 refuses it without copying it first', async () => {
      const copyToTmp = jest.fn(app.files.copyToTmp);
      app.files.copyToTmp = copyToTmp;
      await app.importFiles(phone.wavOfSize('concert.wav', 412_000_000));

      expect(copyToTmp).not.toHaveBeenCalled();
    });
  });

  describe('UC-02 a phone that fills up during the import', () => {
    it('UC-02 keeps the tracks already copied, lists the others, and never uses the reserve', async () => {
      const startBytes = RESERVE_BYTES + 20_000;
      const usedBytes = () =>
        app.database.first<{ total: number }>(
          'SELECT ifnull(sum(size_bytes), 0) AS total FROM track',
        )!.total;
      app.files.freeBytes = () => startBytes - usedBytes();

      const report = await app.importFiles(
        ...[8000, 8004, 8008, 8012].map((size, index) => wav(`piste ${index}.wav`, size)),
      );

      expect(addedFiles(report).map(({ fileName }) => fileName)).toEqual([
        'piste 0.wav',
        'piste 1.wav',
      ]);
      expect(rejectedFiles(report)).toMatchObject([
        { fileName: 'piste 2.wav', rejection: { code: 'NO_SPACE' } },
        { fileName: 'piste 3.wav', rejection: { code: 'NO_SPACE' } },
      ]);
      expect(app.files.freeBytes()).toBeGreaterThanOrEqual(RESERVE_BYTES);
    });

    it('UC-02 leaves no file behind when the disk is full in the middle of a copy', async () => {
      const { write } = app.files;
      app.files.write = async (path, bytes) => {
        await write(path, bytes.subarray(0, 10));
        throw new Error('ENOSPC');
      };
      const report = await app.importFiles(fixture('tagged.mp3'), wav('suivant.wav', 8000));

      expect(rejectedFiles(report)).toMatchObject([{ fileName: 'tagged.mp3' }]);
      expect(titles()).toEqual(['suivant']);
      expect(app.files.listPaths('artwork')).toEqual([]);
      expect(app.files.listPaths('tmp')).toEqual([]);
    });
  });

  it('UC-02 plays from its own copy: the original can be deleted or changed', async () => {
    const content = buildWavFile(8000);
    const file = phone.sourceFile('Jam.wav', content);
    await app.importFiles(file);
    phone.sourceFile('other.wav', buildWavFile(4));

    const [track] = app.tracks.listAll();
    const uri = app.files.toUri(track!.filePath);
    expect(uri).not.toBe(file.uri);
    expect(readFileSync(fileURLToPath(uri))).toEqual(content);
  });
});
