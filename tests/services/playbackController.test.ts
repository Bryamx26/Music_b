import { createPlaybackController } from '@/services/playbackController';

import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

describe('playback controller', () => {
  let library: TestLibrary;

  beforeEach(() => {
    library = createTestLibrary();
  });
  afterEach(() => library.remove());

  const open = () => {
    const player = createFakeAudioPlayer();
    return { player, playback: createPlaybackController(player, library.files, library.settings) };
  };

  it('remembers shuffle and repeat, but loads no track, when the app is opened again', () => {
    const { player, playback } = open();
    playback.toggleShuffle();
    playback.changeRepeat();
    expect(player.setMode).toHaveBeenLastCalledWith({ isShuffled: true, repeat: 'all' });

    const reopened = open();
    expect(reopened.player.setMode).toHaveBeenCalledWith({ isShuffled: true, repeat: 'all' });
    expect(reopened.playback.store.getState()).toMatchObject({
      queue: [],
      mode: { isShuffled: true, repeat: 'all' },
    });
  });

  it('goes from no repeat to the list, then to the track, then back', () => {
    const { playback } = open();
    const repeats = Array.from({ length: 3 }, () => {
      playback.changeRepeat();
      return playback.store.getState().mode.repeat;
    });
    expect(repeats).toEqual(['all', 'one', 'off']);
  });
});
