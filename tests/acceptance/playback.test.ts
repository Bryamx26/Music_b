import { createAudioPlaylist, type AudioPlaylist } from 'expo-audio';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import { currentTrack, type PlaybackState, type QueueTrack } from '@/domain/playback';
import type { AudioPlayer } from '@/domain/ports';

import { FakeAudioPlaylist } from '../support/fakeAudioPlaylist';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: jest.fn(),
}));

const PLAYING = { playing: true, isLoaded: true };
const PLAYING_FOR_A_WHILE = { ...PLAYING, currentTime: 60 };
const ERROR = { error: { message: 'Source error', code: 2005 } };

const buildQueue = (count: number): QueueTrack[] =>
  Array.from({ length: count }, (_, id) => ({
    id,
    title: `Title ${id}`,
    artist: `Artist ${id}`,
    album: null,
    durationMs: 200_000,
    audioUri: `file:///music/${id}.mp3`,
    artworkUri: null,
  }));

describe('playing a queue', () => {
  let player: AudioPlayer;
  let state: PlaybackState;
  let skippedIds: number[];

  beforeEach(async () => {
    FakeAudioPlaylist.all = [];
    jest
      .mocked(createAudioPlaylist)
      .mockImplementation(
        ({ sources = [] } = {}) =>
          new FakeAudioPlaylist(sources as { uri: string }[]) as unknown as AudioPlaylist,
      );
    skippedIds = [];
    player = await createExpoAudioPlayer();
    player.subscribe({
      onStateChange: (newState) => (state = newState),
      onTrackSkipped: ({ id }) => skippedIds.push(id),
    });
  });

  const currentId = () => currentTrack(state)?.id;
  const phone = () => FakeAudioPlaylist.last;
  const playsSound = (playlist: FakeAudioPlaylist) =>
    (playlist.play.mock.invocationCallOrder.at(-1) ?? 0) >
    (playlist.pause.mock.invocationCallOrder.at(-1) ?? 0);

  /** What is written on the locked screen, whichever playlist holds it. */
  const lockScreen = (): { title: string; artist: string } => {
    const { setActiveForLockScreen, updateLockScreenMetadata } = phone();
    return (
      updateLockScreenMetadata.mock.calls.at(-1)?.[0] ?? setActiveForLockScreen.mock.calls[0]?.[1]
    );
  };

  /** The phone reaches the next track by itself, the screen being off. */
  function reachNextTrack() {
    phone().currentIndex += 1;
    phone().send({ isLoaded: false, isBuffering: true, playing: true });
    phone().send(PLAYING);
    phone().send(PLAYING_FOR_A_WHILE);
  }

  it('S0-06 S0-07 goes through 60 tracks by itself, with the right title on the locked screen', () => {
    player.load(buildQueue(60), 0);
    phone().send(PLAYING_FOR_A_WHILE);

    for (let id = 1; id < 60; id += 1) {
      reachNextTrack();
      expect(currentId()).toBe(id);
      expect(phone().currentUri).toBe(`file:///music/${id}.mp3`);
      expect(lockScreen()).toMatchObject({ title: `Title ${id}`, artist: `Artist ${id}` });
      expect(state.isPlaying).toBe(true);
    }
    expect(FakeAudioPlaylist.all).toHaveLength(1);
  });

  it('S0-06 stops after the last track, back on the first one', () => {
    player.load(buildQueue(2), 1);
    phone().send(PLAYING_FOR_A_WHILE);
    phone().send({ isLoaded: true, currentTime: 200, duration: 200, didJustFinish: true });

    expect(currentId()).toBe(0);
    expect(state.isPlaying).toBe(false);
  });

  it('S0-07 keeps the locked screen right when going back and forth', () => {
    player.load(buildQueue(30), 15);
    player.next();
    expect(lockScreen()).toMatchObject({ title: 'Title 16' });
    player.previous();
    player.previous();
    expect(lockScreen()).toMatchObject({ title: 'Title 14' });
  });

  it('S0-08 goes on by itself after an unreadable track, and the locked screen follows', () => {
    player.load(buildQueue(5), 0);
    phone().send(PLAYING_FOR_A_WHILE);
    phone().currentIndex = 1;
    phone().send(ERROR);

    expect(skippedIds).toEqual([1]);
    expect(currentId()).toBe(2);
    expect(playsSound(phone())).toBe(true);
    expect(lockScreen()).toMatchObject({ title: 'Title 2', artist: 'Artist 2' });

    phone().send(PLAYING_FOR_A_WHILE);
    reachNextTrack();
    expect(currentId()).toBe(3);
    expect(lockScreen()).toMatchObject({ title: 'Title 3' });
  });

  it('S0-08 skips two unreadable tracks in a row without stopping', () => {
    player.load(buildQueue(4), 0);
    phone().send(PLAYING_FOR_A_WHILE);
    phone().currentIndex = 1;
    phone().send(ERROR);
    phone().send(ERROR);

    expect(skippedIds).toEqual([1, 2]);
    expect(currentId()).toBe(3);
    expect(playsSound(phone())).toBe(true);
  });

  it('S0-08 reports the unreadable last track, and then is silent', () => {
    player.load(buildQueue(3), 2);
    phone().send(ERROR);

    expect(skippedIds).toEqual([2]);
    expect(FakeAudioPlaylist.all.some(playsSound)).toBe(false);
    expect(state.isPlaying).toBe(false);
  });

  it('S0-08 reports each track when all of them are unreadable, and then is silent', () => {
    player.load(buildQueue(4), 0);
    while (state.queue.length > 0) phone().send(ERROR);

    expect(skippedIds).toEqual([0, 1, 2, 3]);
    expect(state.isPlaying).toBe(false);
    expect(FakeAudioPlaylist.all.every(({ isDestroyed }) => isDestroyed)).toBe(true);
  });

  it('UC-06 forgets the track that was loading when another one is chosen', () => {
    const queue = buildQueue(5);
    player.load(queue, 0);
    const abandoned = phone();
    player.load(queue, 3);

    abandoned.send(ERROR);
    abandoned.send(PLAYING_FOR_A_WHILE);

    expect(currentId()).toBe(3);
    expect(skippedIds).toEqual([]);
    expect(FakeAudioPlaylist.all.filter(playsSound)).toEqual([phone()]);
  });

  it('UC-06 stays on the first and on the last track when there is nothing beyond', () => {
    player.load(buildQueue(2), 0);
    phone().send(PLAYING_FOR_A_WHILE);
    player.previous();
    expect(currentId()).toBe(0);
    expect(state.positionMs).toBe(0);

    player.next();
    player.next();
    expect(currentId()).toBe(1);
  });

  it('UC-06 gives the phone a small part of a queue of 10,000 tracks, whatever the start', () => {
    for (const start of [0, 5000, 9999]) {
      player.load(buildQueue(10_000), start);
      expect(currentId()).toBe(start);
      expect(phone().currentUri).toBe(`file:///music/${start}.mp3`);
      expect(phone().sources.length).toBeLessThan(50);
    }
  });
});
