import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist } from 'expo-audio';

import { Platform } from 'react-native';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import { currentTrack, type PlaybackState, type QueueTrack } from '@/domain/playback';
import type { AudioPlayer } from '@/domain/ports';

import { FakeAudioPlaylist } from '../support/fakeAudioPlaylist';
import { seededRandom } from '../support/random';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: jest.fn(),
}));

const buildQueue = (count: number): QueueTrack[] =>
  Array.from({ length: count }, (_, index) => ({
    id: index,
    title: `Title ${index}`,
    artist: index === 0 ? null : 'Ada',
    album: 'Nuit',
    durationMs: 200_000,
    audioUri: `file:///music/${index}.mp3`,
    artworkUri: null,
  }));

const PLAYING = { playing: true, isLoaded: true };
const ERROR = { error: { message: 'Source error', code: 2000 } };

describe('expo-audio player', () => {
  let player: AudioPlayer;
  let state: PlaybackState;
  let skippedTitles: string[];

  beforeEach(async () => {
    FakeAudioPlaylist.all = [];
    jest
      .mocked(createAudioPlaylist)
      .mockImplementation(
        ({ sources = [] } = {}) =>
          new FakeAudioPlaylist(sources as { uri: string }[]) as unknown as AudioPlaylist,
      );
    skippedTitles = [];
    player = await createExpoAudioPlayer(seededRandom(1));
    player.subscribe({
      onStateChange: (newState) => (state = newState),
      onTrackSkipped: ({ title }) => skippedTitles.push(title),
    });
  });

  const currentId = () => currentTrack(state)?.id;

  it('asks for background playback and for the audio focus', () => {
    expect(setAudioModeAsync).toHaveBeenCalledWith({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMixPersistent',
    });
  });

  it('plays the chosen track first, with the previous ones within reach', () => {
    player.load(buildQueue(5), 3);

    const playlist = FakeAudioPlaylist.last;
    expect(playlist.play).toHaveBeenCalled();
    expect(playlist.currentUri).toBe('file:///music/3.mp3');
    expect(playlist.sources).toHaveLength(5);
    expect(state).toMatchObject({ index: 3, isPlaying: true, durationMs: 200_000 });

    playlist.send({ ...PLAYING, currentTime: 2, duration: 180 });
    expect(state).toMatchObject({ index: 3, positionMs: 2000, durationMs: 180_000 });
    player.previous();
    expect(currentId()).toBe(2);
  });

  it('gives a long queue to the phone piece by piece, and never loses its place', () => {
    player.load(buildQueue(10_000), 500);
    const playlist = FakeAudioPlaylist.last;
    expect(playlist.sources).toHaveLength(21);

    for (let step = 1; step <= 50; step += 1) {
      player.next();
      expect(currentId()).toBe(500 + step);
      expect(playlist.currentUri).toBe(`file:///music/${500 + step}.mp3`);
    }
    for (let step = 1; step <= 80; step += 1) player.previous();
    expect(currentId()).toBe(470);
    expect(playlist.currentUri).toBe('file:///music/470.mp3');
  });

  it('updates the lock screen when the phone moves to the next track by itself', () => {
    player.load(buildQueue(3), 0);
    const playlist = FakeAudioPlaylist.last;
    expect(playlist.setActiveForLockScreen).toHaveBeenCalledWith(
      true,
      { title: 'Title 0', artist: 'Inconnu', albumTitle: 'Nuit', artworkUrl: undefined },
      { showPreviousTrack: true, showNextTrack: true },
    );

    playlist.currentIndex = 1;
    playlist.send(PLAYING);
    playlist.send({ ...PLAYING, currentTime: 1 });

    expect(playlist.updateLockScreenMetadata).toHaveBeenCalledTimes(1);
    expect(playlist.updateLockScreenMetadata).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Title 1', artist: 'Ada' }),
    );
  });

  it('follows a pause decided by the phone, but not the silence of a loading track', () => {
    player.load(buildQueue(2), 0);
    const playlist = FakeAudioPlaylist.last;
    playlist.send({ playing: false, isLoaded: false });
    expect(state.isPlaying).toBe(true);

    playlist.send(PLAYING);
    playlist.send({ playing: false, isLoaded: true });
    expect(state.isPlaying).toBe(false);
  });

  it('skips an unreadable track in a new playlist, and keeps playing', () => {
    player.load(buildQueue(4), 1);
    const failed = FakeAudioPlaylist.last;
    failed.send(ERROR);

    const replacement = FakeAudioPlaylist.last;
    expect(replacement).not.toBe(failed);
    expect(skippedTitles).toEqual(['Title 1']);
    expect(currentId()).toBe(2);
    expect(replacement.currentUri).toBe('file:///music/2.mp3');
    expect(replacement.play).toHaveBeenCalled();
    expect(state.queue.map(({ id }) => id)).toEqual([0, 2, 3]);
  });

  it('does not lose an error sent while the phone was being given more tracks', () => {
    player.load(buildQueue(100), 50);
    const playlist = FakeAudioPlaylist.last;
    const trackCount = playlist.sources.length;
    playlist.currentIndex += 1;
    playlist.send(PLAYING);
    expect(playlist.sources.length).toBeGreaterThan(trackCount);

    playlist.send({ ...ERROR, trackCount });

    expect(skippedTitles).toEqual(['Title 51']);
    expect(currentId()).toBe(52);
  });

  it('keeps the failed playlist on the lock screen until the new one really plays', () => {
    player.load(buildQueue(4), 1);
    const failed = FakeAudioPlaylist.last;
    failed.send(ERROR);
    FakeAudioPlaylist.last.send({ ...PLAYING, currentTime: 0.2 });
    expect(failed.isDestroyed).toBe(false);

    FakeAudioPlaylist.last.send({ ...PLAYING, currentTime: 1 });
    expect(failed.isDestroyed).toBe(true);
    expect(failed.release).toHaveBeenCalled();
  });

  it('stays paused when the track reached during a pause is unreadable', () => {
    player.load(buildQueue(3), 0);
    FakeAudioPlaylist.last.send(PLAYING);
    player.pause();
    FakeAudioPlaylist.last.send({ playing: false, isLoaded: true });
    player.next();
    FakeAudioPlaylist.last.send(ERROR);

    expect(currentId()).toBe(2);
    expect(state.isPlaying).toBe(false);
    expect(FakeAudioPlaylist.last.play).not.toHaveBeenCalled();
  });

  it('stops when no track is left, without piling up the playlists that failed', () => {
    player.load(buildQueue(1), 0);
    FakeAudioPlaylist.last.send(ERROR);
    expect(state.queue).toEqual([]);

    FakeAudioPlaylist.all = [];
    player.load(buildQueue(100), 0);
    while (state.queue.length > 0) {
      FakeAudioPlaylist.last.send(ERROR);
      const alive = FakeAudioPlaylist.all.filter(({ isDestroyed }) => !isDestroyed);
      expect(alive.length).toBeLessThanOrEqual(11);
    }

    expect(FakeAudioPlaylist.all).toHaveLength(100);
    expect(FakeAudioPlaylist.all.every(({ isDestroyed }) => isDestroyed)).toBe(true);
  });

  it('starts the last track again after the end of the queue', () => {
    player.load(buildQueue(1), 0);
    const playlist = FakeAudioPlaylist.last;
    playlist.send(PLAYING);
    playlist.send({ isLoaded: true, currentTime: 200, didJustFinish: true });
    expect(playlist.pause).toHaveBeenCalled();
    expect(state.isPlaying).toBe(false);

    player.play();
    expect(playlist.seekTo).toHaveBeenLastCalledWith(0);
    expect(playlist.play).toHaveBeenCalledTimes(2);
  });

  it('goes back to the start of the first track instead of doing nothing', () => {
    player.load(buildQueue(2), 0);
    player.previous();

    expect(FakeAudioPlaylist.last.seekTo).toHaveBeenCalledWith(0);
  });

  describe('at the end of a list that is not repeated', () => {
    it('comes back to the first track, paused, in the same playlist', () => {
      player.load(buildQueue(100), 99);
      const playlist = FakeAudioPlaylist.last;
      playlist.send({ ...PLAYING, currentTime: 199 });
      playlist.finishTrack();

      expect(playlist.pause).toHaveBeenCalled();
      expect(playlist.currentUri).toBe('file:///music/0.mp3');
      expect(state).toMatchObject({ index: 0, isPlaying: false, positionMs: 0, hasNext: true });
      expect(playlist.updateLockScreenMetadata).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: 'Title 0' }),
      );
      expect(FakeAudioPlaylist.all).toHaveLength(1);

      // From the lock screen: nothing tells the player about it, except the statuses.
      playlist.send(PLAYING);
      playlist.finishTrack();
      expect(state).toMatchObject({ index: 1, isPlaying: true });
    });

    it('comes back to the first track of the shuffle', () => {
      player.setMode({ isShuffled: true, repeat: 'off' });
      player.load(buildQueue(30), 12);
      for (let count = 0; count < 30; count += 1) FakeAudioPlaylist.last.finishTrack();

      expect(state).toMatchObject({ index: 12, isPlaying: false });
    });

    it('goes on when the list is repeated while the last track ends', () => {
      player.load(buildQueue(3), 2);
      const playlist = FakeAudioPlaylist.last;
      playlist.send(PLAYING);
      playlist.holdStatuses();
      playlist.finishTrack();
      player.setMode({ isShuffled: false, repeat: 'all' });
      playlist.deliverStatuses();

      expect(playlist.currentUri).toBe('file:///music/0.mp3');
      expect(state).toMatchObject({ index: 0, isPlaying: true });
    });

    it('comes back to the first track when the last one is unreadable', () => {
      player.load(buildQueue(3), 2);
      FakeAudioPlaylist.last.send(ERROR);

      expect(skippedTitles).toEqual(['Title 2']);
      expect(state).toMatchObject({ index: 0, isPlaying: false });
      expect(FakeAudioPlaylist.last.play).not.toHaveBeenCalled();
    });
  });

  describe('previous', () => {
    it('starts the track again after more than 3 seconds, and leaves it before', () => {
      player.load(buildQueue(3), 1);
      const playlist = FakeAudioPlaylist.last;
      playlist.send({ ...PLAYING, currentTime: 3.1 });
      player.previous();
      expect(playlist.seekTo).toHaveBeenLastCalledWith(0);
      expect(currentId()).toBe(1);

      playlist.send({ ...PLAYING, currentTime: 3 });
      player.previous();
      expect(currentId()).toBe(0);
    });

    it.each([
      ['Android 12, which only knows the button of expo-audio', 32, true],
      ['Android 13, where the button of Media3 follows the same rule', 33, false],
    ])('is a button of the lock screen on %s', (_, androidVersion, showPreviousTrack) => {
      const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(androidVersion);
      player.load(buildQueue(3), 1);
      version.mockRestore();

      expect(FakeAudioPlaylist.last.setActiveForLockScreen).toHaveBeenCalledWith(
        true,
        expect.anything(),
        { showPreviousTrack, showNextTrack: true },
      );
    });
  });

  describe('repeating', () => {
    it('gives the phone the start of the list before its end, and never its own "loop all"', () => {
      player.setMode({ isShuffled: false, repeat: 'all' });
      player.load(buildQueue(12), 11);
      const playlist = FakeAudioPlaylist.last;
      playlist.holdStatuses();

      const played = Array.from({ length: 10 }, () => {
        playlist.finishTrack();
        return playlist.currentUri;
      });

      expect(played).toEqual(Array.from({ length: 10 }, (_, id) => `file:///music/${id}.mp3`));
      playlist.deliverStatuses();
      expect(state).toMatchObject({ index: 9, isPlaying: true, hasNext: true });
    });

    it('goes from the first track to the last one', () => {
      player.setMode({ isShuffled: false, repeat: 'all' });
      player.load(buildQueue(50), 0);
      player.previous();
      expect(currentId()).toBe(49);
    });

    it('repeats one track at its end, while the buttons still change track', () => {
      player.setMode({ isShuffled: false, repeat: 'one' });
      player.load(buildQueue(3), 1);
      const playlist = FakeAudioPlaylist.last;
      for (let count = 0; count < 30; count += 1) playlist.finishTrack();
      expect(currentId()).toBe(1);

      player.next();
      expect(currentId()).toBe(2);
      player.next();
      expect(currentId()).toBe(0);
      player.previous();
      expect(currentId()).toBe(2);
    });

    it.each(['all', 'one'] as const)('skips an unreadable track with "%s"', (repeat) => {
      player.setMode({ isShuffled: false, repeat });
      player.load(buildQueue(3), 2);
      FakeAudioPlaylist.last.send(ERROR);

      expect(skippedTitles).toEqual(['Title 2']);
      expect(state).toMatchObject({ index: 0, isPlaying: true });
      expect(FakeAudioPlaylist.last.sources.map(({ uri }) => uri)).not.toContain(
        'file:///music/2.mp3',
      );
    });

    it.each([
      [3, 'all'],
      [3, 'one'],
      [100, 'all'],
      [100, 'one'],
    ] as const)('stops when none of %i tracks can be read, with "%s"', (count, repeat) => {
      player.setMode({ isShuffled: true, repeat });
      player.load(buildQueue(count), 1);
      while (state.queue.length > 0) FakeAudioPlaylist.last.send(ERROR);

      expect(skippedTitles).toHaveLength(count);
      expect(state.isPlaying).toBe(false);
    });
  });

  describe('changing the mode during the playback', () => {
    const idsIn = (playlist: FakeAudioPlaylist) =>
      playlist.sources.map(({ uri }) => Number(/(\d+)\.mp3$/.exec(uri)?.[1]));

    const expectUntouched = (playlist: FakeAudioPlaylist, change: () => void) => {
      const { currentUri } = playlist;
      const skipTo = jest.spyOn(playlist, 'skipTo');
      const countOrders = () =>
        [playlist.play, playlist.pause, playlist.seekTo, skipTo].map(
          ({ mock }) => mock.calls.length,
        );
      const ordersBefore = countOrders();
      change();
      expect(playlist.currentUri).toBe(currentUri);
      expect(countOrders()).toEqual(ordersBefore);
      expect(FakeAudioPlaylist.last).toBe(playlist);
    };

    it('plays each other track once after the shuffle, then follows the list again', () => {
      player.load(buildQueue(40), 20);
      const playlist = FakeAudioPlaylist.last;
      playlist.send({ ...PLAYING, currentTime: 50 });
      expectUntouched(playlist, () => player.setMode({ isShuffled: true, repeat: 'off' }));
      expect(state).toMatchObject({ index: 20, isPlaying: true, positionMs: 50_000 });

      const played = [20];
      for (let count = 0; count < 25; count += 1) {
        playlist.finishTrack();
        played.push(currentId()!);
      }
      expect(new Set(played).size).toBe(26);
      expect(played).not.toEqual([...played].sort((a, b) => a - b));

      const lastId = currentId()!;
      expectUntouched(playlist, () => player.setMode({ isShuffled: false, repeat: 'off' }));
      expect(state.hasNext).toBe(lastId < 39);
      if (lastId < 39) playlist.finishTrack();
      expect(currentId()).toBe(Math.min(lastId + 1, 39));
    });

    it('adds the start of the list, then takes it back', () => {
      player.load(buildQueue(5), 4);
      const playlist = FakeAudioPlaylist.last;
      expectUntouched(playlist, () => player.setMode({ isShuffled: false, repeat: 'all' }));
      expect(state.hasNext).toBe(true);
      expect(idsIn(playlist)[playlist.currentIndex + 1]).toBe(0);

      expectUntouched(playlist, () => player.setMode({ isShuffled: false, repeat: 'off' }));
      expect(state.hasNext).toBe(false);
      expect(idsIn(playlist)).toEqual([0, 1, 2, 3, 4]);
    });

    it('starts from the track that the phone has reached, even if nobody was told yet', () => {
      player.load(buildQueue(40), 20);
      const playlist = FakeAudioPlaylist.last;
      playlist.send(PLAYING);
      playlist.holdStatuses();
      playlist.finishTrack();
      expectUntouched(playlist, () => player.setMode({ isShuffled: true, repeat: 'off' }));
      playlist.deliverStatuses();

      expect(currentId()).toBe(21);
      expect(new Set(idsIn(playlist)).size).toBe(playlist.sources.length);
    });

    it('never shows another track while the statuses of the change arrive', () => {
      player.setMode({ isShuffled: false, repeat: 'all' });
      player.load(buildQueue(40), 20);
      const playlist = FakeAudioPlaylist.last;
      playlist.send({ ...PLAYING, currentTime: 50 });
      const shownIds: (number | undefined)[] = [];
      player.subscribe({
        onStateChange: () => shownIds.push(currentId()),
        onTrackSkipped: () => undefined,
      });

      playlist.holdStatuses();
      player.setMode({ isShuffled: true, repeat: 'all' });
      player.setMode({ isShuffled: false, repeat: 'all' });
      playlist.deliverStatuses();

      expect(shownIds.length).toBeGreaterThan(40);
      expect(new Set(shownIds)).toEqual(new Set([20]));
    });

    it('never loses its place, whatever happens and however late JavaScript is', () => {
      const random = seededRandom(7);
      const chance = (share: number) => random() < share;
      for (let queueLength = 1; queueLength <= 31; queueLength += 5) {
        player.load(buildQueue(queueLength), Math.floor(random() * queueLength));
        const playlist = FakeAudioPlaylist.last;
        for (let step = 0; step < 300; step += 1) {
          if (chance(0.3)) playlist.holdStatuses();
          if (chance(0.2)) {
            const repeat = (['off', 'all', 'one'] as const)[Math.floor(random() * 3)]!;
            expectUntouched(playlist, () => player.setMode({ isShuffled: chance(0.5), repeat }));
          } else if (chance(0.3)) player.next();
          else if (chance(0.3)) player.previous();
          else if (chance(0.3)) playlist.next();
          else playlist.finishTrack();
          if (chance(0.3)) continue;

          playlist.deliverStatuses();
          expect(playlist.currentUri).toBe(currentTrack(state)?.audioUri);
          const ids = idsIn(playlist);
          const near = ids.slice(Math.max(0, playlist.currentIndex - 5), playlist.currentIndex + 6);
          if (queueLength > 1) {
            near.slice(1).forEach((id, index) => expect(id).not.toBe(near[index]));
          }
          expect(playlist.currentIndex < ids.length - 1).toBe(state.hasNext);
        }
      }
    });
  });
});
