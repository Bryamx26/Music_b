import { createAudioPlaylist, setAudioModeAsync, type AudioPlaylist } from 'expo-audio';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import { currentTrack, type PlaybackState, type QueueTrack } from '@/domain/playback';
import type { AudioPlayer } from '@/domain/ports';

import { FakeAudioPlaylist } from '../support/fakeAudioPlaylist';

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
    player = await createExpoAudioPlayer();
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

  it('stops when no track is left, or when too many fail in a row', () => {
    player.load(buildQueue(1), 0);
    FakeAudioPlaylist.last.send(ERROR);
    expect(state.queue).toEqual([]);

    FakeAudioPlaylist.all = [];
    player.load(buildQueue(100), 0);
    while (state.queue.length > 0) FakeAudioPlaylist.last.send(ERROR);

    expect(FakeAudioPlaylist.all).toHaveLength(10);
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
});
