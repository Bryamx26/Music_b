import { createServices, type AppServices } from '@/services/createServices';

import { buildTrack } from '../support/buildTrack';
import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

const GREEN = '#86C70B';

describe('editing the categories', () => {
  let library: TestLibrary;
  let services: AppServices;
  let trackIds: number[];

  beforeEach(() => {
    library = createTestLibrary();
    const picker = { pickAudioFiles: async () => [] };
    services = createServices({ ...library, picker, player: createFakeAudioPlayer() });
    trackIds = ['a', 'b', 'c'].map((contentHash) =>
      library.tracks.insert(buildTrack({ contentHash })),
    );
  });
  afterEach(() => library.remove());

  const create = (name: string, ids: number[] = []) => {
    const created = services.categoryEditor.create({ name, color: GREEN }, ids);
    if (!created.ok) throw new Error(created.problem);
    return created.value;
  };
  const categories = () =>
    library.library.listSection('category').map(({ name, trackCount }) => [name, trackCount]);

  it('creates a category that already holds some tracks', () => {
    create('  Sport ', trackIds);
    expect(categories()).toEqual([['Sport', 3]]);
  });

  it('refuses an empty name, and a name already taken whatever its case and accents', () => {
    create('Été');
    const problemOf = (name: string) =>
      services.categoryEditor.create({ name, color: GREEN }, trackIds);
    expect(problemOf(' \u200b ')).toEqual({ ok: false, problem: 'EMPTY_NAME' });
    expect(problemOf('ete')).toEqual({ ok: false, problem: 'NAME_TAKEN' });
    expect(categories()).toEqual([['Été', 0]]);
  });

  it('lets a category change the case of its own name, but not take the one of another', () => {
    const id = create('ete', trackIds);
    create('Sport');
    const update = (name: string) => services.categoryEditor.update(id, { name, color: '#FF7A45' });

    expect(update('Été')).toMatchObject({ ok: true });
    expect(library.library.findCategory(id)).toEqual({ id, name: 'Été', color: '#FF7A45' });
    expect(update('SPORT')).toEqual({ ok: false, problem: 'NAME_TAKEN' });
    expect(categories()[0]).toEqual(['Été', 3]);
  });

  it('never stops the music, and forgets the category of the player once it is deleted', () => {
    const id = create('Sport', trackIds);
    services.launcher.play({ type: 'category', id });
    expect(services.playback.store.getState()).toMatchObject({ categoryId: id, isPlaying: true });

    services.categoryEditor.removeAllTracks(id);
    expect(services.playback.store.getState().queue).toHaveLength(3);
    services.categoryEditor.remove(id);
    expect(services.playback.store.getState()).toMatchObject({ categoryId: null, isPlaying: true });
    // The database may give the same id again: it must not become the category of the player.
    create('Voiture');
    expect(services.playback.store.getState().categoryId).toBeNull();
  });

  it('counts the changes of the tracks and of the categories', () => {
    const before = services.library.version();
    const listener = jest.fn();
    const unsubscribe = services.library.subscribe(listener);
    create('Sport');
    library.tracks.remove(trackIds[0]!);
    unsubscribe();
    create('Voiture');

    expect(listener).toHaveBeenCalledTimes(2);
    expect(services.library.version()).toBe(before + 3);
  });
});
