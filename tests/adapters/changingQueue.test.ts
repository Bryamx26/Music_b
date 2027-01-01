import { createAudioPlaylist, type AudioPlaylist } from 'expo-audio';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import { currentTrack, type PlaybackState, type QueueTrack } from '@/domain/playback';
import { REPEAT_MODES, type PlayMode } from '@/domain/playOrder';
import type { AudioPlayer } from '@/domain/ports';

import { seededRandom } from '../support/random';
import { SimulatedPhone } from '../support/simulatedPhone';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: jest.fn(),
}));

const TRACK_MS = 10_000;

const buildQueue = (count: number): QueueTrack[] =>
  Array.from({ length: count }, (_, id) => ({
    id,
    title: `Title ${id}`,
    artist: null,
    album: null,
    durationMs: TRACK_MS,
    audioUri: `file:///music/${id}.mp3`,
    artworkUri: null,
  }));
const idOf = (uri: string | undefined) => Number(/(\d+)\.mp3$/.exec(uri ?? '')?.[1]);

describe('a queue that changes while it plays', () => {
  let phone: SimulatedPhone;
  let player: AudioPlayer;
  let state: PlaybackState;

  async function start(mode: PlayMode, seed = 1) {
    phone = new SimulatedPhone({ durationMs: TRACK_MS });
    jest
      .mocked(createAudioPlaylist)
      .mockImplementation(
        ({ sources = [] } = {}) =>
          phone.createPlaylist(sources as { uri: string }[]) as unknown as AudioPlaylist,
      );
    player = await createExpoAudioPlayer(seededRandom(seed));
    player.subscribe({
      onStateChange: (newState) => (state = newState),
      onTrackSkipped: () => undefined,
    });
    player.setMode(mode);
  }

  const IN_ORDER: PlayMode = { isShuffled: false, repeat: 'off' };
  const heardIds = () => phone.heard.map(({ uri }) => idOf(uri));
  const shownId = () => currentTrack(state)?.id;

  function expectConsistent() {
    expect(idOf(phone.active.currentUri)).toBe(shownId());
    expect(phone.active.lockScreen?.title).toBe(currentTrack(state)?.title);
    expect(phone.active.isMeantToPlay).toBe(state.isPlaying);
    expect(phone.audible.length).toBeLessThanOrEqual(1);
  }

  it.each([0, 4, 6, 9])(
    'plays on while track %i, which is not the current one, leaves the queue',
    async (removedId) => {
      await start(IN_ORDER);
      player.load(buildQueue(10), 5);
      phone.advance(3000);
      player.removeTrack(removedId);
      expect(state).toMatchObject({ isPlaying: true, positionMs: 2750 });
      expect(state.queue).toHaveLength(9);
      expect(shownId()).toBe(5);
      phone.advance(6 * TRACK_MS);

      expect(phone.cuts).toEqual([]);
      expect(phone.playlists).toHaveLength(1);
      expect(heardIds()).toEqual([5, 6, 7, 8, 9].filter((id) => id !== removedId));
      expect(shownId()).toBe(removedId === 0 ? 1 : 0);
    },
  );

  it.each([true, false])(
    'moves to the next track when the current one leaves, and keeps playing: %s',
    async (isPlaying) => {
      await start(IN_ORDER);
      player.load(buildQueue(30), 12);
      phone.advance(3000);
      if (!isPlaying) player.pause();
      phone.advance(500);
      player.removeTrack(12);

      expect(shownId()).toBe(13);
      expect(state).toMatchObject({ isPlaying, positionMs: 0, durationMs: TRACK_MS });
      phone.advance(500);
      expectConsistent();
      expect(state.isPlaying).toBe(isPlaying);
      expect(phone.active.uris).not.toContain('file:///music/12.mp3');

      player.play();
      phone.advance(2 * TRACK_MS);
      expect(heardIds()).toEqual([12, 13, 14, 15].slice(0, heardIds().length));
      expect(heardIds().length).toBeGreaterThanOrEqual(3);
    },
  );

  it('goes back to the first track, paused, when the last one of the list leaves', async () => {
    await start(IN_ORDER);
    player.load(buildQueue(40), 39);
    phone.advance(3000);
    player.removeTrack(39);
    phone.advance(1000);

    expect(shownId()).toBe(0);
    expect(state).toMatchObject({ isPlaying: false, hasNext: true });
    expectConsistent();
    phone.pressPlay();
    phone.advance(1.5 * TRACK_MS);
    expect(heardIds()).toEqual([39, 0, 1]);
  });

  it.each(['all', 'one'] as const)(
    'goes on with the next lap when it is repeated: %s',
    async (repeat) => {
      await start({ isShuffled: false, repeat });
      player.load(buildQueue(3), 2);
      phone.advance(3000);
      player.removeTrack(2);
      phone.advance(1000);

      expect(shownId()).toBe(0);
      expect(state.isPlaying).toBe(true);
      expectConsistent();
    },
  );

  it('stops without an error when its only track leaves', async () => {
    await start({ isShuffled: true, repeat: 'all' });
    player.load(buildQueue(1), 0);
    phone.advance(3000);
    player.removeTrack(0);

    expect(state).toMatchObject({ queue: [], isPlaying: false });
    expect(phone.audible).toEqual([]);
    expect(phone.active.isDestroyed).toBe(true);
    player.removeTrack(0);
  });

  it('shows a correction in the app and on the lock screen, without touching the sound', async () => {
    await start(IN_ORDER);
    player.load(buildQueue(5), 1);
    phone.advance(3000);
    const correct = (id: number, title: string) =>
      player.updateTrack({ ...buildQueue(5)[id]!, title });
    const update = jest.spyOn(phone.active, 'updateLockScreenMetadata');

    correct(2, 'Later');
    expect(update).not.toHaveBeenCalled();
    correct(1, 'Right');
    expect(currentTrack(state)?.title).toBe('Right');
    expect(phone.active.lockScreen?.title).toBe('Right');
    phone.advance(TRACK_MS);

    expect(currentTrack(state)?.title).toBe('Later');
    expectConsistent();
    expect(phone.cuts).toEqual([]);
    expect(phone.playlists).toHaveLength(1);
  });

  it('never plays a removed track again, whatever is pressed, whenever', async () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const random = seededRandom(seed * 7919);
      const pick = (count: number) => Math.floor(random() * count);
      const count = [2, 3, 5, 12, 21, 40][pick(6)]!;
      let mode: PlayMode = { isShuffled: random() < 0.5, repeat: REPEAT_MODES[pick(3)]! };
      await start(mode, seed);
      player.load(buildQueue(count), pick(count));
      const removedAt = new Map<number, number>();

      for (let step = 0; step < 40 && state.queue.length > 0; step += 1) {
        phone.callCostMs = pick(4) === 0 ? pick(20) : 0;
        phone.isJsLate = pick(4) === 0;
        phone.runJs();
        const action = pick(7);
        if (action === 0) player.next();
        else if (action === 1) player.previous();
        else if (action === 2) {
          mode = { isShuffled: random() < 0.5, repeat: REPEAT_MODES[pick(3)]! };
          player.setMode(mode);
        } else if (action === 3) {
          if (state.isPlaying) player.pause();
          else player.play();
        } else {
          const isCurrent = pick(3) === 0;
          const { id } = isCurrent ? currentTrack(state)! : state.queue[pick(state.queue.length)]!;
          player.removeTrack(id);
          removedAt.set(id, phone.now);
        }
        phone.advance(pick(3) === 0 ? pick(TRACK_MS * 2) : pick(400), 25);
      }
      phone.isJsLate = false;
      phone.callCostMs = 0;
      phone.advance(600);

      if (state.queue.length > 0) expectConsistent();
      else expect(phone.audible).toEqual([]);
      for (const { uri, at } of phone.heard) {
        expect(at).toBeLessThanOrEqual(removedAt.get(idOf(uri)) ?? Infinity);
      }
      if (mode.repeat !== 'off') continue;
      const ids = phone.active.uris.map(idOf);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
