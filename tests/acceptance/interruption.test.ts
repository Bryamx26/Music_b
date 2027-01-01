import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { addedFiles } from '@/domain/importReport';
import type { FileStore } from '@/domain/ports';
import { FOLDERS } from '@/domain/storage';

import { createPhone, never, type Phone, type RunningApp } from '../support/phone';
import { fixture } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

/** Lets an import go on until the step that never ends. */
const untilItHangs = () => new Promise((resolve) => setTimeout(resolve, 200));

/** Moments when Android can kill the app, in the order of an import. */
const KILLED: [string, (files: FileStore) => Partial<FileStore>][] = [
  [
    'in the middle of the copy',
    (files) => ({
      copyToTmp: async () => {
        await files.write(`${FOLDERS.tmp}/copy-1`, new Uint8Array(100));
        return never();
      },
    }),
  ],
  ['between the copy and the move', () => ({ hash: () => never() })],
  ['after the artwork, before the move', () => ({ move: () => never() })],
  [
    'between the move and the row in the database',
    (files) => ({
      move: async (from, to) => {
        await files.move(from, to);
        return never();
      },
    }),
  ],
];

describe('S0-05 after an interrupted import', () => {
  let phone: Phone;
  let app: RunningApp;

  beforeEach(() => {
    phone = createPhone();
  });
  afterEach(() => {
    app.kill();
    phone.remove();
  });

  const allFiles = () => Object.values(FOLDERS).flatMap((folder) => app.files.listPaths(folder));

  it.each(KILLED)('S0-05 %s: no incomplete track, and tmp/ is empty', async (_, interruption) => {
    app = phone.openApp(interruption);
    void app.importFiles(fixture('tagged.mp3'));
    await untilItHangs();
    app.kill();

    app = phone.openApp();
    expect(app.tracks.listAll()).toEqual([]);
    expect(allFiles()).toEqual([]);

    const report = await app.importFiles(fixture('tagged.mp3'));
    expect(addedFiles(report)).toHaveLength(1);
  });

  it.each(KILLED)('S0-05 %s: the tracks already added are kept', async (_, interruption) => {
    app = phone.openApp();
    await app.importFiles(phone.sourceFile('Jam.wav', buildWavFile(8000)));
    const filesBefore = allFiles();
    app.kill();

    app = phone.openApp(interruption);
    void app.importFiles(fixture('tagged.mp3'));
    await untilItHangs();
    app.kill();

    app = phone.openApp();
    expect(app.tracks.listAll()).toMatchObject([{ title: 'Jam', isMissing: false }]);
    expect(allFiles()).toEqual(filesBefore);
  });

  it.each(KILLED)(
    'S0-05 %s: a track that was getting its lost file back is either whole or missing',
    async (_, interruption) => {
      app = phone.openApp();
      await app.importFiles(fixture('tagged.mp3'));
      allFiles().forEach((path) => app.files.remove(path));
      app.kill();

      app = phone.openApp(interruption);
      expect(app.tracks.listAll()).toMatchObject([{ isMissing: true }]);
      void app.importFiles(fixture('tagged.mp3'));
      await untilItHangs();
      app.kill();

      app = phone.openApp();
      const [track] = app.tracks.listAll();
      const original = readFileSync(fileURLToPath(fixture('tagged.mp3').uri));
      const storedPaths = app.files.listPaths('music');
      expect(storedPaths).toEqual(track!.isMissing ? [] : [track!.filePath]);
      if (!track!.isMissing) {
        expect(readFileSync(fileURLToPath(app.files.toUri(track!.filePath)))).toEqual(original);
      }
      expect(app.files.listPaths('tmp')).toEqual([]);
    },
  );
});

describe('S0-09 after the app is closed and opened again', () => {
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

  it('S0-09 the tracks are still there, unchanged, with readable files', async () => {
    await app.importFiles(
      ...['mp3', 'm4a', 'flac'].map((extension) => fixture(`tagged.${extension}`)),
      phone.sourceFile('Été 🎸 l’"autre".wav', buildWavFile(8000)),
    );
    const before = app.tracks.listAll();
    app.kill();
    app = phone.openApp();
    app.kill();
    app = phone.openApp();

    expect(before).toHaveLength(4);
    expect(app.tracks.listAll()).toEqual(before);
    for (const { filePath } of before) {
      expect(readFileSync(fileURLToPath(app.files.toUri(filePath))).length).toBeGreaterThan(0);
    }
  });

  it('S0-09 a track whose file is gone is kept, and its file can be imported again', async () => {
    const files = [fixture('tagged.mp3'), phone.sourceFile('Jam.wav', buildWavFile(8000))];
    await app.importFiles(...files);
    const before = app.tracks.listAll();
    app.files.listPaths('music').forEach((path) => app.files.remove(path));
    app.kill();

    app = phone.openApp();
    expect(app.tracks.listAll().map(({ isMissing }) => isMissing)).toEqual([true, true]);

    const report = await app.importFiles(...files);
    expect(addedFiles(report)).toHaveLength(2);
    expect(app.tracks.listAll()).toEqual(before);
  });

  // DEFECT: a lost file is only noticed at the next start. Until then its track is announced as
  // unreadable by the player, but importing the file again answers "Déjà dans ta musique", while
  // docs/04 promises that it brings the track back.
  it.failing('S0-09 a file lost while the app is open can be imported again at once', async () => {
    const file = phone.sourceFile('Jam.wav', buildWavFile(8000));
    await app.importFiles(file);
    app.files.listPaths('music').forEach((path) => app.files.remove(path));

    const report = await app.importFiles(file);

    expect(addedFiles(report)).toHaveLength(1);
    expect(app.files.listPaths('music')).toHaveLength(1);
  });
});
