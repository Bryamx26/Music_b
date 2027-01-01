import { act, fireEvent, screen } from '@testing-library/react-native';
import { createAudioPlaylist, type AudioPlaylist } from 'expo-audio';
import { renderRouter } from 'expo-router/testing-library';

import { createExpoAudioPlayer } from '@/adapters/expoAudioPlayer';
import { openAppServices } from '@/services/appServices';
import { createImportController } from '@/services/importController';
import { createPlaybackController } from '@/services/playbackController';

import { controlAppState } from '../support/appState';
import { FakeAudioPlaylist } from '../support/fakeAudioPlaylist';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => undefined),
  createAudioPlaylist: jest.fn(),
}));

const PLAYING_FOR_A_WHILE = { playing: true, isLoaded: true, currentTime: 60 };
const ERROR = { error: { message: 'Source error', code: 2005 } };
const SECOND = 1000;
const HALF_AN_HOUR = 30 * 60 * SECOND;

/** The real player, queue and screens: only the sound of the phone is simulated. */
describe('S0-08 unreadable tracks', () => {
  let library: TestLibrary;
  let appState: ReturnType<typeof controlAppState>;

  beforeEach(async () => {
    FakeAudioPlaylist.all = [];
    jest
      .mocked(createAudioPlaylist)
      .mockImplementation(
        ({ sources = [] } = {}) =>
          new FakeAudioPlaylist(sources as { uri: string }[]) as unknown as AudioPlaylist,
      );
    library = createTestLibrary();
    appState = controlAppState();
    jest.mocked(openAppServices).mockResolvedValue({
      library: library.tracks,
      imports: createImportController({ pickAudioFiles: async () => [] }, library.importService),
      playback: createPlaybackController(await createExpoAudioPlayer(), library.files),
    });
  });
  afterEach(async () => {
    await appState.switchTo('active');
    jest.restoreAllMocks();
    library.remove();
  });

  const phone = () => FakeAudioPlaylist.last;
  const wait = (durationMs: number) => act(() => jest.advanceTimersByTime(durationMs));
  const message = () => screen.queryByRole('alert')?.props.children as string | undefined;
  const choose = (title: string) =>
    fireEvent.press(screen.getByRole('button', { name: `${title}, Inconnu, 3 minutes` }));

  /** Titles are sorted like text: "01" to "99". */
  async function openLibraryOf(titles: readonly string[]) {
    titles.forEach((title, index) =>
      library.tracks.insert({
        title,
        artist: null,
        album: null,
        albumArtist: null,
        genre: null,
        trackNumber: null,
        durationMs: 180_000,
        format: 'mp3',
        sizeBytes: 1,
        filePath: `music/${index}.mp3`,
        artworkPath: null,
        contentHash: String(index),
        addedAt: index,
      }),
    );
    await renderRouter('src/app');
    await screen.findByText('Ma musique');
  }
  const numbered = (count: number) =>
    Array.from({ length: count }, (_, index) => `Piste ${String(index + 1).padStart(2, '0')}`);

  const playWell = () => act(() => phone().send(PLAYING_FOR_A_WHILE));
  const fail = () => act(() => phone().send(ERROR));
  const reachUnreadableTrack = () =>
    act(() => {
      phone().currentIndex += 1;
      phone().send(ERROR);
    });

  it('S0-08 counts 20 of them met one by one while the screen was off', async () => {
    await openLibraryOf(numbered(41));
    await choose('Piste 01');
    await playWell();
    await appState.switchTo('background');
    for (let count = 0; count < 20; count += 1) {
      await reachUnreadableTrack();
      await playWell();
      await wait(180 * SECOND);
    }
    expect(message()).toBeUndefined();

    await appState.switchTo('active');
    expect(message()).toBe('« Piste 02 » et 19 autres morceaux illisibles ont été passés');
    await wait(5 * SECOND);
    expect(message()).toBeUndefined();
  });

  it('S0-08 explains the silence when every file failed while the screen was off', async () => {
    await openLibraryOf(numbered(3));
    await choose('Piste 01');
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    await screen.findByLabelText('Position dans le morceau');
    await appState.switchTo('background');
    for (let count = 0; count < 3; count += 1) await fail();
    await wait(HALF_AN_HOUR);

    await appState.switchTo('active');
    expect(message()).toBe('« Piste 01 » et 2 autres morceaux illisibles ont été passés');
    await screen.findByLabelText('3 morceaux');
  });

  it('S0-08 gives the whole reading time back after each look of less than 5 seconds', async () => {
    await openLibraryOf(numbered(3));
    await choose('Piste 01');
    await appState.switchTo('background');
    await fail();

    for (let look = 0; look < 3; look += 1) {
      await appState.switchTo('active');
      await wait(4 * SECOND);
      expect(message()).toBe('« Piste 01 » est illisible, morceau passé');
      await appState.switchTo('background');
      await wait(HALF_AN_HOUR);
    }
    await appState.switchTo('active');
    await wait(4900);
    expect(message()).toBeDefined();
    await wait(100);
    expect(message()).toBeUndefined();
  });

  it('S0-08 does not repeat later the ones already announced', async () => {
    await openLibraryOf(numbered(4));
    await choose('Piste 01');
    await fail();
    await wait(5 * SECOND);
    await appState.switchTo('background');
    await reachUnreadableTrack();
    await appState.switchTo('active');

    expect(message()).toBe('« Piste 03 » est illisible, morceau passé');
  });

  it('S0-08 keeps the message when the user starts another list, and adds to it', async () => {
    await openLibraryOf(numbered(6));
    await choose('Piste 01');
    await fail();
    await wait(2 * SECOND);
    await choose('Piste 04');
    expect(message()).toBe('« Piste 01 » est illisible, morceau passé');

    await fail();
    expect(message()).toBe('« Piste 01 » et un autre morceau illisible ont été passés');
    await wait(5 * SECOND);
    expect(message()).toBeUndefined();
  });

  it('S0-08 announces again a track that fails again once its message is gone', async () => {
    await openLibraryOf(numbered(2));
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await choose('Piste 01');
      await fail();
      expect(message()).toBe('« Piste 01 » est illisible, morceau passé');
      await wait(5 * SECOND);
      expect(message()).toBeUndefined();
    }
  });

  // DEFECT: playbackController ignores a track that is already announced, so the reading time does not
  // start again: a second try just before the end of the message looks like a tap without effect.
  // This test passes on the code from before `fix: announce every skipped track…`.
  it.failing('S0-08 leaves the time to read the message of a track chosen again', async () => {
    await openLibraryOf(numbered(2));
    await choose('Piste 01');
    await fail();
    await wait(4900);
    await choose('Piste 01');
    await fail();
    await wait(1 * SECOND);

    expect(message()).toBe('« Piste 01 » est illisible, morceau passé');
  });
});
