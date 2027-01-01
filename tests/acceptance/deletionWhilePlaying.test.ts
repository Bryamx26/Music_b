import { createAudioPlaylist, type AudioPlaylist } from 'expo-audio';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import type { TrackList } from '@/domain/collection';
import { currentTrack } from '@/domain/playback';
import { REPEAT_MODES, type PlayMode, type RepeatMode } from '@/domain/playOrder';
import { createServices, type AppServices } from '@/services/createServices';

import { buildTrack } from '../support/buildTrack';
import { seededRandom } from '../support/random';
import { SimulatedPhone } from '../support/simulatedPhone';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: jest.fn(),
}));

const TRACK_MS = 10_000;
const ALL: TrackList = { type: 'all' };

/**
 * Expected results come from docs/09-plan.md, "Lot A", criteria 20 and 22. The whole app is there,
 * from the buttons of the options down to a phone that has its own clock. Only the screens are not.
 */
describe('correcting and deleting tracks while the music plays', () => {
  const opened: TestLibrary[] = [];
  let library: TestLibrary;
  let services: AppServices;
  let phone: SimulatedPhone;
  /** In the order of their titles, which is the one of the list. */
  let ids: number[];

  async function start(
    trackCount: number,
    { isShuffled, repeat }: PlayMode = { isShuffled: false, repeat: 'off' },
    seed = 1,
  ) {
    opened.splice(0).forEach((old) => old.remove());
    library = createTestLibrary();
    opened.push(library);
    phone = new SimulatedPhone({ durationMs: TRACK_MS });
    jest
      .mocked(createAudioPlaylist)
      .mockImplementation(
        ({ sources = [] } = {}) =>
          phone.createPlaylist(sources as { uri: string }[]) as unknown as AudioPlaylist,
      );
    library.settings.savePlayMode({ isShuffled, repeat });
    services = createServices({
      ...library,
      picker: { pickAudioFiles: async () => [] },
      player: await createExpoAudioPlayer(seededRandom(seed)),
    });
    ids = [];
    for (let index = 0; index < trackCount; index += 1) {
      const contentHash = String(index).padStart(3, '0');
      const files = { filePath: `music/${contentHash}.mp3`, artworkPath: `artwork/${contentHash}` };
      await library.files.write(files.filePath, new Uint8Array(1));
      await library.files.write(files.artworkPath, new Uint8Array(1));
      ids.push(
        library.tracks.insert(
          buildTrack({
            title: `Title ${contentHash}`,
            contentHash,
            ...files,
            durationMs: TRACK_MS,
          }),
        ),
      );
    }
  }
  afterEach(() => opened.splice(0).forEach((old) => old.remove()));

  const state = () => services.playback.store.getState();
  const shownId = () => currentTrack(state())?.id;
  const idOf = (uri: string | undefined) => ids[Number(/(\d+)\.mp3$/.exec(uri ?? '')?.[1])];
  const heardIds = () => phone.heard.map(({ uri }) => idOf(uri));
  const removeTrack = (id: number) => services.trackEditor.remove(id);
  const playFrom = (index: number) => services.launcher.playFrom(ALL, ids[index]!);

  /** What the screen, the lock screen and the sound say must be the same track. */
  function expectConsistent() {
    expect(idOf(phone.active.currentUri)).toBe(shownId());
    expect(phone.active.lockScreen?.title).toBe(currentTrack(state())?.title);
    expect(phone.active.isMeantToPlay).toBe(state().isPlaying);
    expect(phone.audible.length).toBeLessThanOrEqual(1);
  }

  describe('A-22 the current track is deleted', () => {
    const LAST = 4;
    const cases = REPEAT_MODES.flatMap((repeat) =>
      [0, 2, LAST].flatMap((index) =>
        [true, false].map((isPlaying) => ({ repeat, index, isPlaying })),
      ),
    );

    it.each(cases)(
      'A-22 track $index of 5, playing: $isPlaying, repeat: $repeat',
      async ({ repeat, index, isPlaying }) => {
        await start(5, { isShuffled: false, repeat });
        playFrom(index);
        phone.advance(4000);
        if (!isPlaying) services.playback.togglePlay();
        phone.advance(300);

        removeTrack(ids[index]!);

        const isEndOfList = index === LAST && repeat === 'off';
        const expectedId = ids[index === LAST ? 0 : index + 1];
        const expected = { isPlaying: isPlaying && !isEndOfList, positionMs: 0 };
        // At once, for the person who looks at the screen…
        expect(shownId()).toBe(expectedId);
        expect(state()).toMatchObject(expected);
        // … and once the phone has answered.
        phone.advance(0);
        phone.runJs();
        expect(shownId()).toBe(expectedId);
        expect(state().isPlaying).toBe(expected.isPlaying);
        expectConsistent();

        if (!state().isPlaying) services.playback.togglePlay();
        phone.advance(TRACK_MS / 2);
        expect(shownId()).toBe(expectedId);
        expect(heardIds().at(-1)).toBe(expectedId);
        expect(phone.playlists).toHaveLength(1);
      },
    );

    it.each(REPEAT_MODES)('A-22 alone, repeat: %s: the player closes', async (repeat) => {
      await start(1, { isShuffled: repeat === 'all', repeat });
      playFrom(0);
      phone.advance(2000);
      removeTrack(ids[0]!);
      phone.advance(3000);

      expect(state()).toMatchObject({ queue: [], isPlaying: false });
      expect(phone.audible).toEqual([]);
      expect(phone.active.isDestroyed).toBe(true);
      // The buttons of a player that closes can still be touched.
      services.playback.togglePlay();
      services.playback.next();
      services.playback.previous();
      services.playback.seekTo(1000);
      services.playback.toggleShuffle();
      services.playback.changeRepeat();
      expect(state().queue).toEqual([]);
      removeTrack(ids[0]!);
    });

    it('A-22 a closed player opens again with another list', async () => {
      await start(3);
      services.launcher.play({ type: 'search', text: 'title 001' });
      phone.advance(1000);
      removeTrack(ids[1]!);
      playFrom(2);
      phone.advance(1000);
      expect(shownId()).toBe(ids[2]);
      expectConsistent();
    });

    it('A-22 shuffled, the track that the phone has prepared takes its place', async () => {
      for (const repeat of REPEAT_MODES) {
        for (let seed = 1; seed <= 15; seed += 1) {
          await start(15, { isShuffled: true, repeat }, seed);
          playFrom(seed - 1);
          phone.advance(((seed % 5) + 0.4) * TRACK_MS * (repeat === 'one' ? 0.1 : 1));
          const { uris, currentIndexNow } = phone.active;
          const expectedId = idOf(uris[currentIndexNow + 1]);
          removeTrack(shownId()!);
          phone.advance(200);

          expect(shownId()).toBe(expectedId);
          expect(state().isPlaying).toBe(true);
          expectConsistent();
        }
      }
    });

    it('A-22 twice in a row, before the phone has answered', async () => {
      for (const repeat of REPEAT_MODES) {
        for (const isJsLate of [true, false]) {
          await start(6, { isShuffled: false, repeat });
          playFrom(1);
          phone.advance(3000);
          phone.isJsLate = isJsLate;
          removeTrack(ids[1]!);
          removeTrack(ids[1]!);
          expect(shownId()).toBe(ids[2]);
          removeTrack(ids[2]!);
          expect(shownId()).toBe(ids[3]);
          phone.isJsLate = false;
          phone.advance(500);

          expect(shownId()).toBe(ids[3]);
          expect(state().isPlaying).toBe(true);
          expect(state().queue.map(({ id }) => id)).toEqual([ids[0], ids[3], ids[4], ids[5]]);
          expectConsistent();
        }
      }
    });

    it('A-22 while it ends by itself, to the nearest millisecond', async () => {
      for (const repeat of REPEAT_MODES) {
        for (const index of [1, 3]) {
          for (let beforeEndMs = -6; beforeEndMs <= 12; beforeEndMs += 1) {
            for (const callCostMs of [0, 3]) {
              await start(4, { isShuffled: false, repeat });
              playFrom(index);
              // The phone opens the file first.
              phone.advance(TRACK_MS + phone.loadingMs - beforeEndMs, 1);
              phone.callCostMs = callCostMs;
              removeTrack(ids[index]!);
              phone.callCostMs = 0;
              phone.advance(700, 10);

              const isEndOfList = index === 3 && repeat === 'off';
              expect(state().queue.map(({ id }) => id)).toEqual(
                ids.filter((id) => id !== ids[index]),
              );
              expect(shownId()).toBe(ids[index === 3 ? 0 : index + 1]);
              expect(state().isPlaying).toBe(!isEndOfList);
              expectConsistent();
            }
          }
        }
      }
    });
  });

  it('A-22 every track is deleted, one after the other, in any mode', async () => {
    for (const repeat of REPEAT_MODES) {
      for (const isShuffled of [false, true]) {
        await start(25, { isShuffled, repeat }, 3);
        playFrom(12);
        const random = seededRandom(9);
        let left = [...ids];
        while (left.length > 0) {
          const removedId = random() < 0.5 ? shownId()! : left[Math.floor(random() * left.length)]!;
          const previousId = shownId();
          removeTrack(removedId);
          left = left.filter((id) => id !== removedId);
          phone.advance(300);

          expect(state().queue.map(({ id }) => id)).toEqual(left);
          if (removedId !== previousId) expect(shownId()).toBe(previousId);
          if (left.length > 0) expectConsistent();
        }
        expect(phone.audible).toEqual([]);
        expect(library.files.listPaths('music')).toEqual([]);
        expect(library.files.listPaths('artwork')).toEqual([]);
        expect(library.library.countTracks()).toBe(0);
      }
    }
  });

  describe('A-22 a track that waits in the queue is deleted', () => {
    it('A-22 is never played, and each other track is still heard once', async () => {
      for (let seed = 1; seed <= 40; seed += 1) {
        const random = seededRandom(seed * 31);
        const isShuffled = seed % 2 === 0;
        await start(14, { isShuffled, repeat: 'off' }, seed);
        // Without the shuffle, only what follows is heard.
        playFrom(isShuffled ? 5 : 0);
        const removed = new Set<number>();
        for (let step = 0; step < 5; step += 1) {
          phone.advance(Math.floor(random() * 15_000), 50);
          const heard = new Set(heardIds());
          const waiting = state().queue.filter(({ id }) => !heard.has(id));
          const victim = waiting[Math.floor(random() * waiting.length)];
          if (!victim) break;
          removeTrack(victim.id);
          removed.add(victim.id);
        }
        phone.advance(15 * TRACK_MS);

        expect([...heardIds()].sort((a, b) => a! - b!)).toEqual(
          ids.filter((id) => !removed.has(id)),
        );
        expect(phone.cuts).toEqual([]);
        expect(state().isPlaying).toBe(false);
      }
    });

    it('A-22 even when JavaScript is asleep from then on', async () => {
      await start(30);
      playFrom(3);
      phone.advance(2000);
      for (const index of [4, 6, 13, 14]) removeTrack(ids[index]!);
      phone.isJsLate = true;
      phone.advance(8 * TRACK_MS);
      expect(heardIds()).toEqual([3, 5, 7, 8, 9, 10, 11, 12, 15].map((index) => ids[index]));
    });

    it('A-22 repeating the list, the deleted tracks do not come back in the next rounds', async () => {
      for (const isShuffled of [false, true]) {
        await start(6, { isShuffled, repeat: 'all' }, 5);
        playFrom(0);
        phone.advance(1.5 * TRACK_MS);
        removeTrack(state().queue.find(({ id }) => id !== shownId())!.id);
        const left = state().queue.map(({ id }) => id);
        const from = phone.heard.length;
        phone.advance(30 * TRACK_MS);
        const heard = heardIds().slice(from);
        expect(new Set(heard)).toEqual(new Set(left));
        heard.slice(1).forEach((id, index) => expect(id).not.toBe(heard[index]));
      }
    });
  });

  it('A-22 A-16 a track deleted from a category that plays, then the category itself', async () => {
    await start(4);
    const created = services.categoryEditor.create({ name: 'Sport', color: '#86C70B' }, ids);
    const id = created.ok ? created.value : 0;
    services.launcher.play({ type: 'category', id });
    phone.advance(2000);
    removeTrack(ids[0]!);
    expect(state().categoryId).toBe(id);
    services.categoryEditor.remove(id);
    phone.advance(2.2 * TRACK_MS);

    expect(heardIds()).toEqual(ids);
    expect(state()).toMatchObject({ categoryId: null, isPlaying: true });
    expectConsistent();
  });

  describe('A-20 a track of the queue is corrected', () => {
    const tags = { title: 'Juste', artist: 'Zoé', album: 'Nuit', genre: 'Jazz' };

    it.each(REPEAT_MODES)(
      'A-20 the current one, repeat: %s: no cut',
      async (repeat: RepeatMode) => {
        for (const isShuffled of [false, true]) {
          await start(12, { isShuffled, repeat });
          playFrom(4);
          phone.advance(3000);
          const { positionMs } = state();
          services.trackEditor.correct(ids[4]!, tags);

          expect(currentTrack(state())).toMatchObject({
            title: 'Juste',
            artist: 'Zoé',
            album: 'Nuit',
          });
          expect(state()).toMatchObject({ positionMs, isPlaying: true });
          expect(phone.active.lockScreen).toMatchObject({
            title: 'Juste',
            artist: 'Zoé',
            albumTitle: 'Nuit',
          });
          phone.advance(3000);
          expect(phone.cuts).toEqual([]);
          expect(phone.heard).toHaveLength(1);
          expect(phone.playlists).toHaveLength(1);
          expectConsistent();
        }
      },
    );

    it('A-20 an artist taken away becomes "Inconnu" on the lock screen', async () => {
      await start(2);
      playFrom(0);
      phone.advance(500);
      services.trackEditor.correct(ids[0]!, { ...tags, artist: '', album: '' });
      expect(phone.active.lockScreen).toMatchObject({ title: 'Juste', artist: 'Inconnu' });
      expect(phone.active.lockScreen?.albumTitle).toBeUndefined();
    });

    it('A-20 another one, then deleted tracks around it: the lock screen follows', async () => {
      await start(6);
      playFrom(1);
      phone.advance(500);
      services.trackEditor.correct(ids[3]!, tags);
      expect(phone.active.lockScreen?.title).toBe('Title 001');
      removeTrack(ids[0]!);
      removeTrack(ids[2]!);
      phone.advance(TRACK_MS);
      expect(phone.active.lockScreen?.title).toBe('Juste');
      expectConsistent();
    });
  });

  it('A-21 the sound of the deleted track has stopped before its file is erased', async () => {
    await start(3);
    playFrom(0);
    phone.advance(1000);
    const uri = phone.active.currentUri!;
    const { remove } = library.files;
    const soundWhenErased: (string | undefined)[] = [];
    library.files.remove = (path) => {
      soundWhenErased.push(phone.active.currentUri);
      expect(phone.active.uris).not.toContain(uri);
      remove(path);
    };
    removeTrack(ids[0]!);
    expect(soundWhenErased).toHaveLength(2);
    expect(existsSync(fileURLToPath(uri))).toBe(false);
  });
});
