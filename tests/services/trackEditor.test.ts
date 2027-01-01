import { currentTrack } from '@/domain/playback';
import { createServices, type AppServices } from '@/services/createServices';
import { reconcileLibrary } from '@/services/reconciliationService';

import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, fixture, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

const ALL = { type: 'all' } as const;

describe('editing a track', () => {
  let library: TestLibrary;
  let services: AppServices;

  beforeEach(async () => {
    library = createTestLibrary();
    const picker = { pickAudioFiles: async () => [] };
    services = createServices({ ...library, picker, player: createFakeAudioPlayer() });
    await library.importService.importFiles(
      [
        fixture('tagged.mp3'),
        library.sourceFile('Brume.wav', buildWavFile(8000)),
        library.sourceFile('Jam.wav', buildWavFile(8004)),
      ],
      () => undefined,
    );
  });
  afterEach(() => library.remove());

  const idOf = (title: string) =>
    library.tracks.listAll().find((track) => track.title === title)!.id;
  const files = () =>
    [...library.files.listPaths('music'), ...library.files.listPaths('artwork')].length;
  const playing = () => currentTrack(services.playback.store.getState())?.title;
  const typed = { title: 'Jam', artist: '', album: '', genre: '' };

  it('cleans what was typed, and takes an empty field as "none"', () => {
    const id = idOf('Jam');
    const tags = { title: '  Jam\u200b 2 ', artist: ' Ada ', album: '\u200b', genre: 'Jazz' };
    expect(services.trackEditor.correct(id, tags)).toMatchObject({ ok: true });
    expect(library.library.findTrack(id)).toMatchObject({
      title: 'Jam 2',
      artist: 'Ada',
      album: null,
      genre: 'Jazz',
    });
  });

  it.each(['', '   ', '\u200b'])('refuses the title "%s", and changes nothing', (title) => {
    const id = idOf('Jam');
    expect(services.trackEditor.correct(id, { ...typed, title, artist: 'Ada' })).toEqual({
      ok: false,
      problem: 'EMPTY_TITLE',
    });
    expect(library.library.findTrack(id)).toMatchObject({ title: 'Jam', artist: null });
  });

  it('shows the correction of the current track at once, without touching the playback', () => {
    services.launcher.playFrom(ALL, idOf('Jam'));
    const before = services.playback.store.getState();
    services.trackEditor.correct(idOf('Jam'), { ...typed, title: 'Zazou' });

    expect(playing()).toBe('Zazou');
    expect(services.playback.store.getState()).toMatchObject({
      index: before.index,
      isPlaying: true,
    });
  });

  it('erases the files of a track, and takes it out of the library and of the queue', () => {
    expect(files()).toBe(4);
    services.launcher.playFrom(ALL, idOf('Brume'));
    services.trackEditor.remove(idOf('Été'));

    expect(files()).toBe(2);
    expect(library.tracks.listAll().map(({ title }) => title)).toEqual(['Brume', 'Jam']);
    expect(services.playback.store.getState().queue).toHaveLength(2);
    expect(playing()).toBe('Brume');

    services.trackEditor.remove(idOf('Brume'));
    expect(playing()).toBe('Jam');
    services.trackEditor.remove(idOf('Jam'));
    expect(services.playback.store.getState()).toMatchObject({ queue: [], isPlaying: false });
    expect(files()).toBe(0);
  });

  it('writes in the database before it touches the files, and survives a file that resists', () => {
    const steps: string[] = [];
    const { remove } = library.files;
    library.files.remove = (path) => {
      steps.push(`file, with ${library.tracks.listAll().length} rows left`);
      remove(path);
      throw new Error('busy');
    };
    services.trackEditor.remove(idOf('Jam'));
    expect(steps).toEqual(['file, with 2 rows left']);
  });

  it('leaves nothing behind after a cut between the row and the files', () => {
    const { remove } = library.files;
    library.files.remove = () => undefined;
    services.trackEditor.remove(idOf('Été'));
    expect(files()).toBe(4);

    library.files.remove = remove;
    reconcileLibrary(library);
    expect(files()).toBe(2);
    expect(library.tracks.listAll().every(({ isMissing }) => !isMissing)).toBe(true);
  });
});
