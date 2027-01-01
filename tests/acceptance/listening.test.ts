import { createAudioPlaylist, type AudioPlaylist } from 'expo-audio';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import { currentTrack, type PlaybackState, type QueueTrack } from '@/domain/playback';
import type { PlayMode, RepeatMode } from '@/domain/playOrder';
import type { AudioPlayer } from '@/domain/ports';

import { seededRandom } from '../support/random';
import { SimulatedPhone } from '../support/simulatedPhone';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: jest.fn(),
}));

const TRACK_MS = 10_000;
const REPEAT_MODES = ['off', 'all', 'one'] as const;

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
const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const sorted = (ids: readonly number[]) => [...ids].sort((a, b) => a - b);

/** Expected results come from docs/09-plan.md, "Tranche 1", criteria 11 to 19. */
describe('listening', () => {
  let phone: SimulatedPhone;
  let player: AudioPlayer;
  let state: PlaybackState;
  let skippedIds: number[];

  async function start(
    options: ConstructorParameters<typeof SimulatedPhone>[0] = {},
    seed = 1,
  ): Promise<void> {
    phone = new SimulatedPhone({ durationMs: TRACK_MS, ...options });
    jest
      .mocked(createAudioPlaylist)
      .mockImplementation(
        ({ sources = [] } = {}) =>
          phone.createPlaylist(sources as { uri: string }[]) as unknown as AudioPlaylist,
      );
    skippedIds = [];
    player = await createExpoAudioPlayer(seededRandom(seed));
    player.subscribe({
      onStateChange: (newState) => (state = newState),
      onTrackSkipped: ({ id }) => skippedIds.push(id),
    });
  }

  const mode = (isShuffled: boolean, repeat: RepeatMode): PlayMode => ({ isShuffled, repeat });
  const heardIds = () => phone.heard.map(({ uri }) => idOf(uri));
  const playTracks = (count: number) => phone.advance(count * TRACK_MS);
  const shownId = () => currentTrack(state)?.id;

  /** What the screen, the lock screen and the sound say must be the same track. */
  function expectConsistent() {
    expect(idOf(phone.active.currentUri)).toBe(shownId());
    expect(phone.active.lockScreen?.title).toBe(`Title ${shownId()}`);
    expect(phone.active.isMeantToPlay).toBe(state.isPlaying);
    expect(phone.audible.length).toBeLessThanOrEqual(1);
  }

  describe('S1-11 shuffled, the chosen track comes first, then each other track once', () => {
    it.each([1, 2, 3, 21, 22])('S1-11 in a list of %i tracks', async (count) => {
      for (let seed = 1; seed <= 10; seed += 1) {
        for (const first of new Set([0, Math.floor(count / 2), count - 1])) {
          await start({}, seed);
          player.setMode(mode(true, 'off'));
          player.load(buildQueue(count), first);
          playTracks(count + 3);

          expect(heardIds()[0]).toBe(first);
          expect(sorted(heardIds())).toEqual(range(count));
          expect(phone.cuts).toEqual([]);
        }
      }
    });

    it('S1-11 in a list of 10,000 tracks', async () => {
      await start({ durationMs: 500 });
      player.setMode(mode(true, 'off'));
      player.load(buildQueue(10_000), 4321);
      phone.advance(10_010 * 500, 250);

      expect(heardIds()[0]).toBe(4321);
      expect(heardIds()).toHaveLength(10_000);
      expect(new Set(heardIds()).size).toBe(10_000);
    });

    it('S1-11 with the next button as well as by itself', async () => {
      for (let seed = 1; seed <= 20; seed += 1) {
        await start({}, seed);
        player.setMode(mode(true, 'off'));
        player.load(buildQueue(22), 7);
        const random = seededRandom(seed);
        const reached = [shownId()];
        for (let step = 1; step < 22; step += 1) {
          phone.advance(200 + Math.floor(random() * 3000));
          if (random() < 0.5) player.next();
          else phone.pressNext();
          phone.advance(100);
          reached.push(shownId());
          expectConsistent();
        }
        expect(new Set(reached).size).toBe(22);
        expect(state.hasNext).toBe(false);
      }
    });

    it('S1-11 plays another order the next time', async () => {
      await start();
      player.setMode(mode(true, 'off'));
      const orders = range(5).map(() => {
        const from = phone.heard.length;
        player.load(buildQueue(22), 0);
        playTracks(23);
        return heardIds().slice(from).join();
      });
      expect(new Set(orders).size).toBe(5);
    });
  });

  describe('S1-12 switching the shuffle never cuts the track, and then goes on rightly', () => {
    it.each([
      ['the first', 0],
      ['a middle', 20],
      ['the last', 39],
    ])('S1-12 switched on during %s track', async (_, first) => {
      await start();
      player.load(buildQueue(40), first);
      phone.advance(5000);
      player.setMode(mode(true, 'off'));
      playTracks(45);

      expect(phone.cuts).toEqual([]);
      expect(heardIds()[0]).toBe(first);
      expect(sorted(heardIds())).toEqual(range(40));
    });

    it('S1-12 switched off, the list goes on from the current track', async () => {
      for (let seed = 1; seed <= 10; seed += 1) {
        await start({}, seed);
        player.setMode(mode(true, 'off'));
        player.load(buildQueue(40), 20);
        playTracks(7.5);
        const current = shownId()!;
        const playedBefore = heardIds().length;
        player.setMode(mode(false, 'off'));
        playTracks(45);

        expect(phone.cuts).toEqual([]);
        expect(heardIds().slice(playedBefore - 1)).toEqual(range(40).slice(current));
      }
    });

    it('S1-12 switched many times in the same track', async () => {
      await start();
      player.load(buildQueue(25), 12);
      phone.advance(1000);
      for (let count = 0; count < 9; count += 1) {
        player.setMode(mode(count % 2 === 0, 'off'));
        if (count % 3 === 0) phone.advance(300);
      }
      expect(heardIds()).toEqual([12]);
      playTracks(30);

      expect(phone.cuts).toEqual([]);
      expect(sorted(heardIds())).toEqual(range(25));
    });

    it('S1-12 switched while the track is still loading', async () => {
      await start({ loadingMs: 2000 });
      player.load(buildQueue(25), 12);
      phone.advance(500);
      player.setMode(mode(true, 'off'));
      phone.advance(500);
      player.setMode(mode(false, 'off'));
      player.setMode(mode(true, 'off'));
      playTracks(30);

      expect(heardIds()[0]).toBe(12);
      expect(sorted(heardIds())).toEqual(range(25));
    });

    it('S1-12 switched at any moment of the last second, even when the track ends meanwhile', async () => {
      for (const callCostMs of [0, 1, 7, 30]) {
        for (let moment = TRACK_MS - 1000; moment <= TRACK_MS + 100; moment += 20) {
          for (const repeat of ['off', 'all'] as const) {
            await start();
            player.setMode(mode(false, repeat));
            player.load(buildQueue(30), 10);
            phone.advance(moment + phone.loadingMs, 10);
            phone.callCostMs = callCostMs;
            player.setMode(mode(true, repeat));
            phone.callCostMs = 0;
            phone.advance(3 * TRACK_MS);

            expectConsistent();
            expect(state.isPlaying).toBe(true);
            const ids = heardIds();
            expect(ids.length).toBeGreaterThanOrEqual(4);
            ids.slice(1).forEach((id, index) => expect(id).not.toBe(ids[index]));
          }
        }
      }
    });
  });

  describe('S1-13 repeating the whole list', () => {
    it('S1-13 in its order', async () => {
      await start();
      player.setMode(mode(false, 'all'));
      player.load(buildQueue(3), 1);
      playTracks(10);

      expect(heardIds().slice(0, 9)).toEqual([1, 2, 0, 1, 2, 0, 1, 2, 0]);
    });

    it.each([2, 3, 21, 22])(
      'S1-13 shuffled: %i tracks, each once per round, never twice in a row',
      async (count) => {
        for (let seed = 1; seed <= 10; seed += 1) {
          await start({}, seed);
          player.setMode(mode(true, 'all'));
          player.load(buildQueue(count), 0);
          playTracks(4 * count + 1);

          const ids = heardIds();
          const rounds = range(4).map((round) => ids.slice(round * count, (round + 1) * count));
          rounds.forEach((round) => expect(sorted(round)).toEqual(range(count)));
          ids.slice(1).forEach((id, index) => expect(id).not.toBe(ids[index]));
          if (count > 20) expect(new Set(rounds.map(String)).size).toBe(4);
          expect(phone.cuts).toEqual([]);
        }
      },
    );

    it('S1-13 a list of one track plays again and again', async () => {
      await start();
      player.setMode(mode(true, 'all'));
      player.load(buildQueue(1), 0);
      playTracks(30);
      expect(heardIds().length).toBeGreaterThanOrEqual(29);
      expectConsistent();
    });

    it('S1-13 switched on during the last track, before and after its last second', async () => {
      for (const moment of [1000, TRACK_MS - 200]) {
        await start();
        player.load(buildQueue(5), 4);
        phone.advance(moment);
        player.setMode(mode(false, 'all'));
        phone.advance(TRACK_MS + 1000);

        expect(phone.cuts).toEqual([]);
        expect(heardIds().slice(0, 2)).toEqual([4, 0]);
        expect(state.isPlaying).toBe(true);
      }
    });

    it('S1-13 switched off again during the last track, the list ends there', async () => {
      await start();
      player.setMode(mode(false, 'all'));
      player.load(buildQueue(5), 4);
      phone.advance(1000);
      player.setMode(mode(false, 'one'));
      player.setMode(mode(false, 'off'));
      playTracks(3);

      expect(heardIds()).toEqual([4]);
      expect(state).toMatchObject({ index: 0, isPlaying: false, positionMs: 0 });
    });
  });

  describe('S1-14 repeating one track', () => {
    it('S1-14 starts it again at its end, and the next button still leaves it', async () => {
      await start();
      player.setMode(mode(false, 'one'));
      player.load(buildQueue(3), 2);
      playTracks(5.5);
      expect(new Set(heardIds())).toEqual(new Set([2]));
      expect(heardIds().length).toBeGreaterThanOrEqual(5);

      player.next();
      phone.advance(500);
      expect(shownId()).toBe(0);
      phone.pressNext();
      phone.advance(500);
      expect(shownId()).toBe(1);
      const from = heardIds().length;
      playTracks(3);
      expect(new Set(heardIds().slice(from))).toEqual(new Set([1]));
      expectConsistent();
    });

    it('S1-14 chosen during the last track of the list, until it is switched off', async () => {
      await start();
      player.load(buildQueue(4), 3);
      phone.advance(TRACK_MS - 300);
      player.setMode(mode(false, 'one'));
      playTracks(3);
      expect(new Set(heardIds())).toEqual(new Set([3]));
      expect(state.isPlaying).toBe(true);

      player.setMode(mode(false, 'off'));
      playTracks(2);
      expect(state).toMatchObject({ index: 0, isPlaying: false });
    });
  });

  describe('S1-15 at the end of the list', () => {
    it.each([
      ['in order', false],
      ['shuffled', true],
    ])(
      'S1-15 %s: back to the first track, paused, and play starts the list again',
      async (_, isShuffled) => {
        for (const press of ['app', 'lock screen'] as const) {
          await start();
          player.setMode(mode(isShuffled, 'off'));
          player.load(buildQueue(14), isShuffled ? 6 : 0);
          playTracks(16);

          const firstRound = heardIds();
          expect(firstRound).toHaveLength(14);
          expect(state).toMatchObject({ isPlaying: false, positionMs: 0 });
          expect(shownId()).toBe(firstRound[0]);
          expect(phone.audible).toEqual([]);
          expectConsistent();

          if (press === 'app') player.play();
          else phone.pressPlay();
          playTracks(16);
          expect(sorted(heardIds().slice(14))).toEqual(range(14));
          expect(heardIds()[14]).toBe(firstRound[0]);
        }
      },
    );

    it('S1-15 when the last track was chosen, the list goes back to its very first track', async () => {
      await start();
      player.load(buildQueue(50), 49);
      playTracks(2);
      expect(shownId()).toBe(0);
      expect(state.isPlaying).toBe(false);
      expectConsistent();
    });

    it('S1-15 a list of one track', async () => {
      await start();
      player.load(buildQueue(1), 0);
      playTracks(3);
      expect(heardIds()).toEqual([0]);
      expect(state).toMatchObject({ isPlaying: false, positionMs: 0 });
      phone.pressPlay();
      phone.advance(1000);
      expect(heardIds()).toEqual([0, 0]);
      expect(state.isPlaying).toBe(true);
    });
  });

  describe('S1-16 previous', () => {
    it.each([
      [2900, 4],
      [3500, 5],
    ])('S1-16 after %i ms, track 5 gives way to track %i', async (playedMs, expectedId) => {
      for (const press of ['app', 'lock screen'] as const) {
        await start();
        player.load(buildQueue(10), 5);
        phone.advance(playedMs + phone.loadingMs);
        if (press === 'app') player.previous();
        else phone.pressPrevious();
        phone.advance(500);

        expect(shownId()).toBe(expectedId);
        expect(state.positionMs).toBeLessThan(600);
        expectConsistent();
      }
    });

    it('S1-16 on the first track, starts it again, whenever it is pressed', async () => {
      await start();
      player.load(buildQueue(10), 0);
      phone.advance(1000);
      player.previous();
      phone.advance(500);
      expect(shownId()).toBe(0);
      expect(state).toMatchObject({ isPlaying: true });
      expect(state.positionMs).toBeLessThan(600);
    });

    it('S1-16 shuffled, goes back through the tracks as they were heard', async () => {
      await start();
      player.setMode(mode(true, 'off'));
      player.load(buildQueue(30), 3);
      phone.advance(500);
      for (let count = 0; count < 15; count += 1) {
        player.next();
        phone.advance(500);
      }
      const heard = heardIds();
      const back: (number | undefined)[] = [shownId()];
      for (let count = 0; count < 15; count += 1) {
        player.previous();
        phone.advance(500);
        back.push(shownId());
      }
      expect(back).toEqual([...heard].reverse());
    });
  });

  describe('S1-17 with the screen off', () => {
    it.each([
      ['in order', false, 'off'],
      ['shuffled', true, 'off'],
      ['shuffled and repeated', true, 'all'],
      ['repeated', false, 'all'],
    ] as const)(
      'S1-17 %s: the same tracks as with the screen on, while JavaScript is late by 9 tracks',
      async (_, isShuffled, repeat) => {
        const listen = async (isJsLate: boolean) => {
          await start({}, 5);
          player.setMode(mode(isShuffled, repeat));
          player.load(buildQueue(50), 2);
          phone.advance(1000);
          phone.isJsLate = isJsLate;
          for (let time = 0; time < 54; time += 9) {
            playTracks(9);
            phone.runJs();
          }
          return heardIds();
        };
        const expected = await listen(false);
        expect(await listen(true)).toEqual(expected);
        expect(phone.cuts).toEqual([]);
        expectConsistent();
      },
    );

    it('S1-17 keeps giving tracks to the phone for 8 hours, without the app in front', async () => {
      await start({ durationMs: 200_000 });
      player.setMode(mode(true, 'all'));
      player.load(buildQueue(12), 0);
      phone.advance(8 * 3_600_000, 1000);

      expect(heardIds().length).toBeGreaterThanOrEqual(140);
      expect(phone.active.uris.length - phone.active.currentIndexNow).toBe(11);
      expectConsistent();
    });

    it('S1-17 goes on by itself when JavaScript wakes up after the last known track', async () => {
      await start();
      player.setMode(mode(false, 'all'));
      player.load(buildQueue(50), 0);
      phone.advance(1000);
      phone.isJsLate = true;
      playTracks(30);
      expect(phone.audible).toEqual([]);
      phone.isJsLate = false;
      playTracks(3);

      expect(state.isPlaying).toBe(true);
      expect(heardIds().slice(0, 13)).toEqual(range(13));
      expectConsistent();
    });
  });

  describe('S1-19 and S0-08 unreadable tracks', () => {
    it.each(REPEAT_MODES)('S1-19 all unreadable, "%s": stops and says it', async (repeat) => {
      for (const isShuffled of [false, true]) {
        for (const count of [1, 2, 5, 10, 11, 40]) {
          await start({ isUnreadable: () => true });
          player.setMode(mode(isShuffled, repeat));
          player.load(buildQueue(count), Math.floor(count / 2));
          phone.advance(60_000);
          const playlistCount = phone.playlists.length;
          phone.advance(600_000);

          expect(phone.playlists).toHaveLength(playlistCount);
          expect(skippedIds.length).toBeGreaterThanOrEqual(1);
          expect(new Set(skippedIds).size).toBe(skippedIds.length);
          expect(heardIds()).toEqual([]);
          expect(state.isPlaying).toBe(false);
        }
      }
    });

    it.each(REPEAT_MODES)(
      'S0-08 all unreadable but one, "%s": the readable one is heard',
      async (repeat) => {
        for (const isShuffled of [false, true]) {
          for (const readable of [0, 2, 5]) {
            await start({ isUnreadable: (uri) => idOf(uri) !== readable });
            player.setMode(mode(isShuffled, repeat));
            player.load(buildQueue(6), 0);
            phone.advance(5 * TRACK_MS);

            expect(new Set(heardIds())).toEqual(new Set([readable]));
            if (repeat === 'off') expect(heardIds()).toHaveLength(1);
            else expect(heardIds().length).toBeGreaterThanOrEqual(4);
            expect(state.isPlaying).toBe(repeat !== 'off');
          }
        }
      },
    );

    it.each(REPEAT_MODES)(
      'S0-08 only the last one unreadable, "%s": the others go on',
      async (repeat) => {
        await start({ isUnreadable: (uri) => idOf(uri) === 4 });
        player.setMode(mode(false, repeat));
        player.load(buildQueue(5), 3);
        phone.advance(3.5 * TRACK_MS);

        if (repeat === 'off') {
          expect(heardIds()).toEqual([3]);
          expect(skippedIds).toEqual([4]);
          expect(shownId()).toBe(0);
          expect(state.isPlaying).toBe(false);
          phone.pressPlay();
          phone.advance(4.5 * TRACK_MS);
          expect(heardIds()).toEqual([3, 0, 1, 2, 3]);
        } else if (repeat === 'all') {
          expect(heardIds()).toEqual([3, 0, 1, 2]);
          expect(skippedIds).toEqual([4]);
          expect(state.isPlaying).toBe(true);
        } else {
          expect(new Set(heardIds())).toEqual(new Set([3]));
        }
      },
    );

    it('S1-14 leaves an unreadable track that had to be repeated', async () => {
      await start({ isUnreadable: (uri) => idOf(uri) === 1 });
      player.setMode(mode(false, 'one'));
      player.load(buildQueue(3), 1);
      playTracks(3.5);

      expect(skippedIds).toEqual([1]);
      expect(new Set(heardIds())).toEqual(new Set([2]));
      expectConsistent();
    });
  });

  // DEFECT: after 10 failures in a row, the player gives up and empties the list, although a track
  // that can be read follows. Criterion 19 asks for that only when everything is unreadable.
  it.failing.each(REPEAT_MODES)(
    'S0-08 more than 10 unreadable tracks in a row, "%s": reaches the one that follows',
    async (repeat) => {
      await start({ isUnreadable: (uri) => idOf(uri) !== 15 });
      player.setMode(mode(false, repeat));
      player.load(buildQueue(22), 0);
      phone.advance(TRACK_MS);

      expect(heardIds()).toEqual([15]);
    },
  );

  // DEFECT: `withoutTrackAt` forgets the round before. When the first track of a round has become
  // unreadable since the last one, the second track takes its place, and it can be the one that has
  // just ended.
  it.failing('S1-13 never twice in a row, even when a round starts with a lost file', async () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const lost = new Set<string>();
      await start({ isUnreadable: (uri) => lost.has(uri) }, seed);
      player.setMode(mode(true, 'all'));
      player.load(buildQueue(4), 0);
      playTracks(3.5);
      lost.add(phone.active.uris[phone.active.currentIndexNow + 1]!);
      playTracks(2);

      const ids = heardIds();
      ids.slice(1).forEach((id, index) => expect(id).not.toBe(ids[index]));
    }
  });

  // DEFECT: while `setMode` rearranges the playlist, the phone goes on. When it reaches an unreadable
  // track that is being removed, `handleStatus` drops the error, because its slot is no longer in the
  // order. The player stays stopped for good, and the app still shows "Mettre en pause".
  it.failing(
    'S1-12 S0-08 shuffle pressed in the last hundredths of a second before an unreadable track',
    async () => {
      for (let beforeEndMs = 50; beforeEndMs > 0; beforeEndMs -= 5) {
        const unreadable = new Set<string>();
        await start({ loadingMs: 1, isUnreadable: (uri) => unreadable.has(uri) });
        player.setMode(mode(false, 'all'));
        player.load(buildQueue(30), 0);
        phone.advance(TRACK_MS - beforeEndMs, 1);
        unreadable.add('file:///music/1.mp3');
        phone.callCostMs = 2;
        player.setMode(mode(true, 'all'));
        phone.callCostMs = 0;
        phone.advance(TRACK_MS, 10);

        expect(phone.active.isMeantToPlay).toBe(state.isPlaying);
      }
    },
  );

  // DEFECT: the status of the end says that nothing plays. Its echo, sent while the following tracks
  // are added, arrives after `goOnAfterPlaylist` has asked to play: a track that fails at that moment
  // is skipped, but the music does not start again.
  it.failing(
    'S1-17 S0-08 JavaScript wakes up after the last known track, and the next is unreadable',
    async () => {
      await start({ isUnreadable: (uri) => idOf(uri) === 11 });
      player.setMode(mode(false, 'all'));
      player.load(buildQueue(50), 0);
      phone.advance(1000);
      phone.isJsLate = true;
      playTracks(15);
      phone.isJsLate = false;
      playTracks(2);

      expect(skippedIds).toEqual([11]);
      expect(heardIds().at(-1)).toBe(13);
    },
  );

  // DEFECT: after the end, the phone holds the first 11 tracks, and still the last 11 behind them
  // (`returnToFirstTrack` only adds). If JavaScript is late by more than 10 tracks, the phone jumps
  // from track 10 to track 35 instead of waiting.
  it.failing('S1-17 a list started again never jumps, however late JavaScript is', async () => {
    await start();
    player.load(buildQueue(50), 45);
    playTracks(6);
    phone.pressPlay();
    phone.advance(1000);
    const from = heardIds().length - 1;
    phone.isJsLate = true;
    playTracks(15);

    expect(heardIds().slice(from)).toEqual(range(11));
  });

  it('S1-12 a new list replaces the old one while it is being rearranged', async () => {
    await start();
    player.load(buildQueue(40), 20);
    phone.advance(3000);
    phone.isJsLate = true;
    player.setMode(mode(true, 'all'));
    player.load(buildQueue(8), 5);
    player.setMode(mode(false, 'all'));
    phone.isJsLate = false;
    playTracks(4.5);

    expect(heardIds()).toEqual([20, 5, 6, 7, 0, 1]);
    expect(phone.audible).toHaveLength(1);
    expectConsistent();
  });

  it('S1-11 to S1-17 whatever is pressed, whenever, the sound and the screen agree', async () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const random = seededRandom(seed * 7919);
      const pick = (count: number) => Math.floor(random() * count);
      const count = [1, 2, 3, 12, 21, 22, 60][pick(7)]!;
      const broken = new Set(pick(3) === 0 ? range(count).filter(() => random() < 0.3) : []);
      await start({ isUnreadable: (uri) => broken.has(idOf(uri)) }, seed);
      let current = mode(random() < 0.5, REPEAT_MODES[pick(3)]!);
      player.setMode(current);
      player.load(buildQueue(count), pick(count));
      for (let step = 0; step < 40; step += 1) {
        phone.callCostMs = pick(4) === 0 ? pick(20) : 0;
        phone.isJsLate = pick(4) === 0;
        const action = pick(9);
        // A touch on the app waits behind the statuses already sent. The lock screen does not.
        if (action !== 2 && action !== 3) phone.runJs();
        if (action === 0) player.next();
        else if (action === 1) player.previous();
        else if (action === 2) phone.pressNext();
        else if (action === 3) phone.pressPrevious();
        else if (action === 4 || action === 5) {
          current = { ...current, isShuffled: !current.isShuffled };
          player.setMode(current);
        } else if (action === 6) {
          current = { ...current, repeat: REPEAT_MODES[pick(3)]! };
          player.setMode(current);
        } else if (action === 7) {
          if (state.isPlaying) player.pause();
          else player.play();
        } else if (state.queue.length > 0) player.seekTo(TRACK_MS - pick(500));
        phone.advance(pick(3) === 0 ? pick(TRACK_MS * 2) : pick(400), 25);
      }
      phone.isJsLate = false;
      phone.callCostMs = 0;
      phone.advance(600);
      if (state.queue.length > 0) expectConsistent();
      else expect(phone.audible).toEqual([]);
    }
  });
});
