import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { CatalogAlbumDetails } from '@/domain/catalog';
import { isPending } from '@/domain/download';
import type { PickedFile } from '@/domain/importReport';
import { fail } from '@/domain/result';
import { createServices, type AppServices } from '@/services/createServices';
import { reconcileLibrary } from '@/services/reconciliationService';

import type { FakeAlbum, FakeFile } from '../support/fakeArchive';
import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, fixture, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

const PICTURE = Uint8Array.from([0xff, 0xd8, 0xff, 1, 2, 3]);
const OTHER_PICTURE = Uint8Array.from([0xff, 0xd8, 0xff, 9]);
const LICENSE = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';

const taggedMp3 = readFileSync(fileURLToPath(fixture('tagged.mp3').uri));
/** Untagged files. Each size gives another content. */
const wav = (name: string, size = 8000, fields: Record<string, unknown> = {}): FakeFile => ({
  name,
  content: buildWavFile(size),
  ...fields,
});

describe('downloads', () => {
  let library: TestLibrary;
  let services: AppServices;
  let waits: number[];
  let now: number;
  let pickedFiles: PickedFile[];

  beforeEach(() => {
    library = createTestLibrary();
    waits = [];
    now = 0;
    pickedFiles = [];
    services = createServices({
      ...library,
      picker: { pickAudioFiles: async () => pickedFiles },
      player: createFakeAudioPlayer(),
      clock: { now: () => now },
      timer: {
        async wait(durationMs) {
          waits.push(durationMs);
        },
      },
    });
  });
  afterEach(() => library.remove());

  const downloads = () => services.downloads.store.getState().downloads;
  const storedFiles = () =>
    (['tmp', 'music', 'artwork'] as const).flatMap((folder) => library.files.listPaths(folder));
  const requestsOfFiles = () =>
    library.archive.requests.filter((url) => url.includes('/download/'));
  const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

  async function open(album: Partial<FakeAlbum> & Pick<FakeAlbum, 'files'>) {
    library.archive.addAlbum({ id: 'album', ...album });
    const opened = await library.catalog.openAlbum(
      album.id ?? 'album',
      new AbortController().signal,
    );
    if (!opened.ok) throw new Error(opened.problem.code);
    return opened.value;
  }
  async function untilOver() {
    while (Object.values(downloads()).some(isPending)) await nextTurn();
    await nextTurn();
  }
  async function downloadAll(album: CatalogAlbumDetails) {
    services.downloads.add(album, album.tracks);
    await untilOver();
  }
  async function importPicked() {
    const { imports } = services;
    await imports.pickAndImport();
    for (;;) {
      const state = imports.store.getState();
      if (state.status === 'done') return state.report.outcomes;
      await nextTurn();
    }
  }
  /** Holds every download in its middle, until it is let go. */
  function holdDownloads() {
    let letGo!: () => void;
    const held = new Promise<void>((resolve) => (letGo = resolve));
    library.archive.beforeChunk = (_url, received) => (received > 0 ? held : Promise.resolve());
    return letGo;
  }

  it('fills the gaps of a file without tags', async () => {
    const album = await open({
      metadata: { title: 'Marée basse', creator: 'Station Ostende' },
      files: [
        wav('01 Estacade.wav', 8000, { title: 'Estacade', track: '1/8' }),
        { name: 'cover.jpg', format: 'JPEG', content: PICTURE },
      ],
    });
    await downloadAll(album);

    expect(downloads()).toEqual({});
    const [track] = library.tracks.listAll();
    expect(track).toMatchObject({
      title: 'Estacade',
      artist: 'Station Ostende',
      album: 'Marée basse',
    });
    expect(Buffer.from(await library.files.read(track!.artworkPath!))).toEqual(
      Buffer.from(PICTURE),
    );
    expect(library.library.listCredits()).toEqual([
      {
        trackId: track!.id,
        title: 'Estacade',
        artist: 'Station Ostende',
        sourceId: 'album/01 Estacade.wav',
        licenseUrl: LICENSE,
      },
    ]);
    expect(library.database.first('SELECT track_number AS number, source FROM track')).toEqual({
      number: 1,
      source: 'archive',
    });
    expect(library.files.listPaths('tmp')).toEqual([]);
  });

  it('lets the tags and the artwork of the file win', async () => {
    const album = await open({
      metadata: { title: 'Other', creator: 'Other' },
      files: [
        { name: 'x.mp3', title: 'Other', content: taggedMp3 },
        { name: 'cover.jpg', format: 'JPEG', content: PICTURE },
      ],
    });
    await downloadAll(album);

    const [track] = library.tracks.listAll();
    expect(track).toMatchObject({ title: 'Été', artist: 'Ada', album: 'Marée' });
    expect(Buffer.from(await library.files.read(track!.artworkPath!))).not.toEqual(
      Buffer.from(PICTURE),
    );
    expect(requestsOfFiles()).toHaveLength(1);
  });

  it('downloads the cover once for the whole album', async () => {
    const album = await open({
      files: [
        wav('1.wav', 8000),
        wav('2.wav', 8004),
        wav('3.wav', 8008),
        { name: 'cover.jpg', format: 'JPEG', content: PICTURE },
      ],
    });
    await downloadAll(album);
    expect(library.files.listPaths('artwork')).toHaveLength(3);
    expect(requestsOfFiles().filter((url) => url.endsWith('cover.jpg'))).toHaveLength(1);
  });

  it.each([
    ['uses the small picture without a cover', OTHER_PICTURE, 1],
    ['does without any picture', undefined, 0],
    ['does not take an error page for a picture', Buffer.from('<html>'), 0],
  ])('%s', async (_, thumbnail, artworkCount) => {
    await downloadAll(await open({ files: [wav('1.wav')], thumbnail }));
    expect(library.tracks.listAll()).toHaveLength(1);
    expect(library.files.listPaths('artwork')).toHaveLength(artworkCount);
  });

  it('runs two downloads at once, the others wait', async () => {
    const letGo = holdDownloads();
    const album = await open({
      files: [wav('1.wav', 8000), wav('2.wav', 8004), wav('3.wav', 8008)],
    });
    services.downloads.add(album, album.tracks);
    services.downloads.add(album, album.tracks);
    await nextTurn();

    expect(downloads()).toMatchObject({
      'album/1.wav': { status: 'running' },
      'album/2.wav': { status: 'running' },
      'album/3.wav': { status: 'queued' },
    });
    expect(requestsOfFiles()).toHaveLength(2);
    letGo();
    await untilOver();
    expect(library.tracks.listAll()).toHaveLength(3);
    expect(requestsOfFiles()).toHaveLength(3);
  });

  it('shows its progress at most four times a second', async () => {
    const album = await open({ files: [wav('1.wav', 7956)] });
    const shown: unknown[] = [];
    library.archive.downloader.download = async ({ path, onProgress }) => {
      for (let received = 0; received <= 7000; received += 100) {
        now += 50;
        onProgress?.(received);
      }
      await library.files.write(path, buildWavFile(7956));
      onProgress?.(8000);
      return { ok: true, value: undefined };
    };
    services.downloads.store.subscribe(({ downloads: states }) =>
      shown.push(states['album/1.wav']),
    );
    await downloadAll(album);

    const received = shown
      .filter((state) => (state as { status?: string } | undefined)?.status === 'running')
      .map((state) => (state as { receivedBytes: number }).receivedBytes);
    // 71 steps of 50 ms: 3.5 seconds.
    expect(received.length).toBeLessThanOrEqual(17);
    expect(received.at(-1)).toBe(8000);
    expect(shown.at(-1)).toBeUndefined();
  });

  it('leaves nothing of a download that is cancelled, and can start it again', async () => {
    const letGo = holdDownloads();
    const album = await open({
      files: [wav('1.wav', 8000), wav('2.wav', 8004), wav('3.wav', 8008)],
    });
    services.downloads.add(album, album.tracks);
    await nextTurn();
    // One that runs, one that waits, and one that nobody knows.
    services.downloads.cancel(['album/1.wav', 'album/3.wav', 'unknown']);
    expect(Object.keys(downloads())).toEqual(['album/2.wav']);
    letGo();
    await untilOver();
    expect(library.tracks.listAll()).toMatchObject([{ title: '2' }]);
    expect(library.files.listPaths('tmp')).toEqual([]);

    await downloadAll(album);
    expect(library.tracks.listAll()).toHaveLength(3);
  });

  it('can be cancelled until the track enters the library', async () => {
    const album = await open({
      files: [wav('1.wav'), { name: 'cover.jpg', format: 'JPEG', content: PICTURE }],
    });
    library.archive.beforeChunk = async (url) => {
      if (url.endsWith('cover.jpg')) services.downloads.cancel(['album/1.wav']);
    };
    await downloadAll(album);
    await nextTurn();
    expect(library.tracks.listAll()).toEqual([]);
    expect(storedFiles()).toEqual([]);
  });

  it('tells a cut from a phone without any network, and tries again when asked', async () => {
    const album = await open({ files: [wav('1.wav')] });
    library.archive.isOffline = true;
    await downloadAll(album);
    expect(downloads()).toEqual({
      'album/1.wav': { status: 'failed', problem: { code: 'OFFLINE' } },
    });

    library.archive.isOffline = false;
    library.archive.beforeChunk = async (_url, received) => {
      if (received > 0) throw new Error('unexpected end of stream');
    };
    await downloadAll(album);
    expect(downloads()).toEqual({
      'album/1.wav': { status: 'failed', problem: { code: 'INTERRUPTED' } },
    });
    expect(storedFiles()).toEqual([]);

    library.archive.beforeChunk = async () => undefined;
    await downloadAll(album);
    expect(downloads()).toEqual({});
    expect(library.tracks.listAll()).toHaveLength(1);
  });

  it.each([
    ['another content of the same size', { md5: '0'.repeat(32) }],
    ['less than announced', { size: '9000' }],
  ])('refuses %s, after one more try', async (_, lie) => {
    await downloadAll(await open({ files: [wav('1.wav', 8000, lie)] }));
    expect(downloads()).toEqual({
      'album/1.wav': { status: 'failed', problem: { code: 'INCOMPLETE' } },
    });
    expect(requestsOfFiles()).toHaveLength(2);
    expect(storedFiles()).toEqual([]);
  });

  it('refuses a file that is not music, and does not insist', async () => {
    const page = Buffer.from('<html>Not a song, but as long as announced</html>');
    await downloadAll(await open({ files: [{ name: '1.mp3', content: page }] }));
    expect(downloads()).toEqual({
      'album/1.mp3': { status: 'failed', problem: { code: 'UNSUPPORTED_FORMAT' } },
    });
    expect(requestsOfFiles()).toHaveLength(1);
    expect(storedFiles()).toEqual([]);
  });

  it('refuses what does not fit, counting the downloads under way', async () => {
    const letGo = holdDownloads();
    const album = await open({ files: [wav('1.wav', 7956), wav('2.wav', 7960)] });
    library.files.setFreeBytes(1_000_000_000 + 12_000);
    services.downloads.add(album, album.tracks);
    await nextTurn();
    expect(downloads()).toMatchObject({
      'album/1.wav': { status: 'running' },
      'album/2.wav': { status: 'failed', problem: { code: 'NO_SPACE' } },
    });
    expect(requestsOfFiles()).toHaveLength(1);

    // Once over, its promise is gone: the real space counts again.
    letGo();
    await untilOver();
    services.downloads.add(album, album.tracks);
    await untilOver();
    expect(library.tracks.listAll()).toHaveLength(2);
  });

  it('keeps an import away from the space promised to the downloads', async () => {
    const letGo = holdDownloads();
    const album = await open({ files: [wav('1.wav', 7956)] });
    library.files.setFreeBytes(1_000_000_000 + 12_000);
    services.downloads.add(album, album.tracks);
    await nextTurn();
    pickedFiles = [library.sourceFile('import.wav', buildWavFile(7960))];

    expect(await importPicked()).toMatchObject([{ rejection: { code: 'NO_SPACE' } }]);
    letGo();
    await untilOver();
    expect(await importPicked()).toMatchObject([{ status: 'added' }]);
  });

  it('never asks for a file above the limit', async () => {
    library.settings.maxFileBytes = () => 8000;
    await downloadAll(await open({ files: [wav('1.wav', 8000)] }));
    expect(downloads()).toEqual({});
    expect(requestsOfFiles()).toEqual([]);
  });

  it('obeys a limit that was lowered while the track was waiting', async () => {
    const letGo = holdDownloads();
    const album = await open({
      files: [wav('1.wav', 8000), wav('2.wav', 8004), wav('3.wav', 8008)],
    });
    services.downloads.add(album, album.tracks);
    await nextTurn();
    library.settings.maxFileBytes = () => 1000;
    letGo();
    await untilOver();
    expect(library.tracks.listAll()).toHaveLength(2);
    expect(requestsOfFiles()).toHaveLength(2);
  });

  it('does not download what was imported, nor twice the same track', async () => {
    await library.importService.importFiles([fixture('tagged.mp3')], () => undefined);
    const album = await open({
      files: [{ name: 'same content.mp3', content: taggedMp3 }, wav('1.wav')],
    });
    await downloadAll(album);
    await downloadAll(album);
    expect(requestsOfFiles()).toEqual(['https://archive.org/download/album/1.wav']);
    expect(library.tracks.listAll()).toHaveLength(2);
  });

  it('waits when the catalogue asks for it, then goes on by itself', async () => {
    const album = await open({ files: [wav('1.wav')] });
    const { download } = library.archive.downloader;
    const states: unknown[] = [];
    services.downloads.store.subscribe((state) => states.push(state.downloads['album/1.wav']));
    library.archive.downloader.download = async () => {
      library.archive.downloader.download = download;
      return fail({ code: 'HTTP', status: 429 });
    };
    await downloadAll(album);

    expect(states).toContainEqual({ status: 'paused', retryAfterMs: 30_000 });
    expect(waits).toEqual([30_000]);
    expect(library.tracks.listAll()).toHaveLength(1);
  });

  it.each([
    [503, 'NOT_RESPONDING', [1_000, 3_000]],
    [404, 'GONE', []],
    [403, 'GONE', []],
    [429, 'TOO_MANY_REQUESTS', [30_000, 30_000]],
  ])('gives up in the end on an error %i', async (status, code, pauses) => {
    const album = await open({ files: [wav('1.wav')] });
    library.archive.downloader.download = async () => fail({ code: 'HTTP', status });
    await downloadAll(album);
    expect(downloads()).toMatchObject({ 'album/1.wav': { status: 'failed', problem: { code } } });
    expect(waits).toEqual(pauses);
  });

  it('downloads again a track that was deleted', async () => {
    const album = await open({ files: [wav('1.wav')] });
    await downloadAll(album);
    services.trackEditor.remove(library.tracks.listAll()[0]!.id);
    expect(storedFiles()).toEqual([]);

    await downloadAll(album);
    expect(library.tracks.listAll()).toHaveLength(1);
  });

  it('gives its file back to a lost track, even when the catalogue has changed the file', async () => {
    await downloadAll(await open({ files: [wav('1.wav', 8000)] }));
    const [lost] = library.tracks.listAll();
    services.trackEditor.correct(lost!.id, {
      title: 'Corrigé',
      artist: '',
      album: '',
      genre: '',
    });
    storedFiles().forEach(library.files.remove);
    reconcileLibrary(library);

    await downloadAll(await open({ files: [wav('1.wav', 8004)] }));
    expect(downloads()).toEqual({});
    const [found] = library.tracks.listAll();
    expect(found).toMatchObject({ id: lost!.id, title: 'Corrigé', isMissing: false });
    expect(storedFiles()).toEqual([found!.filePath]);
  });

  it('stores one track when an import brings the same file at the same time', async () => {
    pickedFiles = [library.sourceFile('same.wav', buildWavFile(8000))];
    const album = await open({ files: [wav('1.wav', 8000), wav('2.wav', 8004)] });
    services.downloads.add(album, album.tracks);
    await importPicked();
    await untilOver();

    const tracks = library.tracks.listAll();
    expect(tracks).toHaveLength(2);
    tracks.forEach(({ filePath }) => expect(library.files.exists(filePath)).toBe(true));
    expect(library.files.listPaths('music')).toHaveLength(2);
    expect(library.files.listPaths('tmp')).toEqual([]);
  });

  it('leaves nothing incomplete when the app is killed', async () => {
    holdDownloads();
    const album = await open({ files: [wav('1.wav')] });
    services.downloads.add(album, album.tracks);
    await nextTurn();
    expect(library.files.listPaths('tmp')).toHaveLength(1);

    reconcileLibrary(library);
    expect(storedFiles()).toEqual([]);
    expect(library.tracks.listAll()).toEqual([]);
  });
});
