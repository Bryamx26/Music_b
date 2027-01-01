import { currentTrack } from '@/domain/playback';
import { createListLauncher } from '@/services/listLauncher';
import { createPlaybackController } from '@/services/playbackController';

import { buildTrack } from '../support/buildTrack';
import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

describe('starting a list', () => {
  let library: TestLibrary;
  let genre: { type: 'genre'; id: number };

  beforeEach(() => {
    library = createTestLibrary();
    ['d', 'a', 'c', 'b'].forEach((title) =>
      library.tracks.insert(buildTrack({ title, contentHash: title, genre: 'Jazz' })),
    );
    library.tracks.insert(buildTrack({ title: 'z', contentHash: 'z' }));
    genre = library.library.listSection('genre')[0]!.collection as typeof genre;
  });
  afterEach(() => library.remove());

  function open(randomNumber = 0) {
    const playback = createPlaybackController(
      createFakeAudioPlayer(),
      library.files,
      library.settings,
    );
    const launcher = createListLauncher(library.library, playback, () => randomNumber);
    const state = () => {
      const { queue, mode, categoryId } = playback.store.getState();
      return {
        queue: queue.map(({ title }) => title).join(''),
        first: currentTrack(playback.store.getState())?.title,
        isShuffled: mode.isShuffled,
        categoryId,
      };
    };
    return { playback, launcher, state };
  }

  it('plays it in its order from its first track, even after a shuffle', () => {
    const { playback, launcher, state } = open();
    playback.toggleShuffle();
    launcher.play(genre);
    expect(state()).toEqual({ queue: 'abcd', first: 'a', isShuffled: false, categoryId: null });
  });

  it('plays it shuffled, from any of its tracks', () => {
    const { launcher, state } = open(0.6);
    launcher.playShuffled(genre);
    expect(state()).toMatchObject({ queue: 'abcd', first: 'c', isShuffled: true });
  });

  it('plays it from the chosen track, without changing the shuffle', () => {
    const { playback, launcher, state } = open();
    playback.toggleShuffle();
    const { id } = library.library.listTracks(genre)[1]!;
    launcher.playFrom(genre, id);
    expect(state()).toMatchObject({ queue: 'abcd', first: 'b', isShuffled: true });
  });

  it('leaves out the tracks without a file, and does nothing when none is left', () => {
    const { launcher, state } = open();
    const ids = library.library.listTracks(genre).map(({ id }) => id);
    library.tracks.setMissing([ids[0]!], true);
    launcher.play(genre);
    expect(state()).toMatchObject({ queue: 'bcd', first: 'b' });

    library.tracks.setMissing(ids, true);
    launcher.play(genre);
    launcher.playShuffled(genre);
    expect(state().queue).toBe('bcd');
  });

  it('remembers the category that it comes from, until another list starts', () => {
    const { launcher, state } = open();
    const id = library.categories.insert({ name: 'Sport', color: '#86C70B' }, 1);
    library.categories.addTracks(
      id,
      library.tracks.listAll().map((track) => track.id),
      1,
    );
    launcher.play({ type: 'category', id });
    expect(state()).toMatchObject({ queue: 'abcdz', categoryId: id });
    launcher.play({ type: 'search', text: 'z' });
    expect(state()).toMatchObject({ queue: 'z', categoryId: null });
  });
});
