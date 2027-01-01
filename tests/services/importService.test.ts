import { addedFiles, rejectedFiles, type PickedFile } from '@/domain/importReport';
import { reconcileLibrary } from '@/services/reconciliationService';

import { createTestLibrary, fixture, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

describe('import', () => {
  let library: TestLibrary;

  beforeEach(() => {
    library = createTestLibrary();
  });
  afterEach(() => library.remove());

  const importFiles = (...files: PickedFile[]) =>
    library.importService.importFiles(files, () => undefined);

  /** Lower than the choices of the app, so that the files of the tests stay small. */
  const limitFilesTo = (maxFileBytes: number) => {
    library.settings.maxFileBytes = () => maxFileBytes;
  };

  const storedFiles = () =>
    (['tmp', 'music', 'artwork'] as const).flatMap((folder) => library.files.listPaths(folder));

  it('adds real MP3, M4A and FLAC files with their tags and artwork', async () => {
    const report = await importFiles(
      ...['mp3', 'm4a', 'flac'].map((ext) => fixture(`tagged.${ext}`)),
    );

    expect(addedFiles(report)).toHaveLength(3);
    const tracks = library.tracks.listAll();
    expect(tracks).toHaveLength(3);
    tracks.forEach((track) =>
      expect(track).toMatchObject({
        title: 'Été',
        artist: 'Ada',
        album: 'Marée',
        isMissing: false,
      }),
    );
    expect(library.files.listPaths('music')).toHaveLength(3);
    expect(library.files.listPaths('artwork')).toHaveLength(3);
    expect(library.files.listPaths('tmp')).toEqual([]);
  });

  it('uses the file name as title when there are no tags, never as a path', async () => {
    const name = '../../evil/Jam du 3 mai.wav';
    await importFiles(library.sourceFile(name, buildWavFile(8000)));

    expect(library.tracks.listAll()).toMatchObject([
      {
        title: '../../evil/Jam du 3 mai',
        artist: null,
        filePath: expect.stringMatching(/^music\/[0-9a-f]{32}\.wav$/),
      },
    ]);
  });

  it('refuses a second copy, even under another name or in the same batch', async () => {
    const wav = buildWavFile(8000);
    const report = await importFiles(
      library.sourceFile('first.wav', wav),
      library.sourceFile('second.wav', wav),
    );

    expect(rejectedFiles(report)).toMatchObject([
      { fileName: 'second.wav', rejection: { code: 'DUPLICATE', existingTitle: 'first' } },
    ]);
    expect(library.tracks.listAll()).toHaveLength(1);
    expect(library.files.listPaths('tmp')).toEqual([]);
  });

  it('rejects each unusable file with its reason, and keeps the others', async () => {
    limitFilesTo(10_000);
    const report = await importFiles(
      library.sourceFile('big.wav', buildWavFile(20_000)),
      library.sourceFile('notes.mp3', Buffer.from('not music at all')),
      library.sourceFile('damaged.mp3', Buffer.concat([Buffer.from('ID3'), Buffer.alloc(3000)])),
      { name: 'gone.mp3', uri: 'file:///nowhere/gone.mp3' },
      library.sourceFile('good.wav', buildWavFile(8000)),
    );

    expect(rejectedFiles(report).map(({ rejection }) => rejection)).toEqual([
      { code: 'TOO_LARGE', sizeBytes: 20_044, limitBytes: 10_000 },
      { code: 'UNSUPPORTED_FORMAT' },
      { code: 'DAMAGED' },
      { code: 'UNEXPECTED' },
    ]);
    expect(addedFiles(report)).toMatchObject([{ fileName: 'good.wav', sizeBytes: 8044 }]);
    expect(storedFiles()).toHaveLength(1);
  });

  it('checks the copy when the source hides its size and its content', async () => {
    const big = library.sourceFile('big.wav', buildWavFile(20_000));
    limitFilesTo(10_000);
    const inspect = library.files.inspect;
    library.files.inspect = async (uri) =>
      uri === big.uri ? { sizeBytes: null, header: null } : inspect(uri);

    const report = await importFiles(big);

    expect(rejectedFiles(report)).toMatchObject([{ rejection: { code: 'TOO_LARGE' } }]);
    expect(storedFiles()).toEqual([]);
  });

  it('stops before the reserve of free space', async () => {
    library.files.setFreeBytes(1_000_008_000);
    const report = await importFiles(library.sourceFile('a.wav', buildWavFile(8000)));

    expect(rejectedFiles(report)).toMatchObject([{ rejection: { code: 'NO_SPACE' } }]);
  });

  it('stops at the first file that does not fit, even if a smaller one would', async () => {
    library.files.setFreeBytes(1_000_010_000);
    const report = await importFiles(
      library.sourceFile('first.wav', buildWavFile(8000)),
      library.sourceFile('big.wav', buildWavFile(20_000)),
      library.sourceFile('last.wav', buildWavFile(8004)),
    );

    expect(addedFiles(report)).toMatchObject([{ fileName: 'first.wav' }]);
    expect(rejectedFiles(report)).toMatchObject([
      { fileName: 'big.wav', rejection: { code: 'NO_SPACE' } },
      { fileName: 'last.wav', rejection: { code: 'NO_SPACE' } },
    ]);
  });

  it('refuses ALAC, which looks like any other M4A file', async () => {
    const report = await importFiles(fixture('alac.m4a'));

    expect(rejectedFiles(report)).toMatchObject([{ rejection: { code: 'UNSUPPORTED_CODEC' } }]);
    expect(storedFiles()).toEqual([]);
  });

  it('keeps the file of a track that was added in the meantime', async () => {
    const { insert } = library.tracks;
    library.tracks.insert = (track) => {
      insert(track);
      throw new Error('UNIQUE constraint failed');
    };
    await importFiles(library.sourceFile('a.wav', buildWavFile(8000)));

    expect(library.files.listPaths('music')).toEqual([library.tracks.listAll()[0]?.filePath]);
  });

  it('uses the new limit for the next import, and keeps the tracks above it', async () => {
    const big = library.sourceFile('big.wav', buildWavFile(20_000));
    limitFilesTo(10_000);
    expect(addedFiles(await importFiles(big))).toEqual([]);

    limitFilesTo(50_000_000);
    expect(addedFiles(await importFiles(big))).toHaveLength(1);

    limitFilesTo(10_000);
    reconcileLibrary(library);
    expect(library.tracks.listAll()).toMatchObject([{ title: 'big', isMissing: false }]);
  });

  it('leaves no file behind when the row cannot be written', async () => {
    library.tracks.insert = () => {
      throw new Error('disk error');
    };
    const report = await importFiles(fixture('tagged.mp3'));

    expect(rejectedFiles(report)).toMatchObject([{ rejection: { code: 'UNEXPECTED' } }]);
    expect(storedFiles()).toEqual([]);
  });

  it('gives its file back to a missing track, without losing its title', async () => {
    await importFiles(fixture('tagged.mp3'));
    library.database.run("UPDATE track SET title = 'Corrigé'");
    storedFiles().forEach(library.files.remove);
    reconcileLibrary(library);
    expect(library.tracks.listAll()).toMatchObject([{ isMissing: true }]);

    const report = await importFiles(fixture('tagged.mp3'));

    expect(addedFiles(report)).toHaveLength(1);
    expect(library.tracks.listAll()).toMatchObject([{ title: 'Corrigé', isMissing: false }]);
  });

  it('cleans what an interrupted import has left', async () => {
    await importFiles(fixture('tagged.mp3'));
    const keptFiles = storedFiles();
    for (const path of ['tmp/half-copied', 'music/without-row.mp3', 'artwork/without-row.jpg']) {
      await library.files.write(path, new Uint8Array(10));
    }

    reconcileLibrary(library);

    expect(storedFiles()).toEqual(keptFiles);
    expect(library.tracks.listAll()).toMatchObject([{ isMissing: false }]);
  });

  it('reports its progress before each file', async () => {
    const onProgress = jest.fn();
    await library.importService.importFiles(
      [fixture('tagged.mp3'), fixture('tagged.m4a')],
      onProgress,
    );

    expect(onProgress.mock.calls).toEqual([
      [{ doneCount: 0, totalCount: 2 }],
      [{ doneCount: 1, totalCount: 2 }],
    ]);
  });
});
