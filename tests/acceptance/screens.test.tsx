import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

import type { PickedFile } from '@/domain/importReport';
import { openAppServices } from '@/services/appServices';
import { createImportController } from '@/services/importController';
import { createPlaybackController } from '@/services/playbackController';

import { createFakeAudioPlayer, type FakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createPhone, type Phone, type RunningApp } from '../support/phone';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));

const ONE_MINUTE_OF_WAV = 176_400 * 60;

describe('the screens', () => {
  let phone: Phone;
  let sources: RunningApp;
  let library: TestLibrary;
  let player: FakeAudioPlayer;
  let pickAudioFiles: () => Promise<PickedFile[]>;

  beforeEach(() => {
    phone = createPhone();
    sources = phone.openApp();
    library = createTestLibrary();
    player = createFakeAudioPlayer();
    pickAudioFiles = async () => [];
    jest.mocked(openAppServices).mockResolvedValue({
      library: library.tracks,
      imports: createImportController(
        { pickAudioFiles: () => pickAudioFiles() },
        library.importService,
      ),
      playback: createPlaybackController(player, library.files),
    });
  });
  afterEach(() => {
    library.remove();
    sources.kill();
    phone.remove();
  });

  const wav = (name: string, dataByteCount: number) =>
    phone.sourceFile(name, buildWavFile(dataByteCount));
  const pressImport = () =>
    fireEvent.press(screen.getAllByRole('button', { name: 'Importer' })[0]!);

  async function importThroughScreens(...files: PickedFile[]) {
    pickAudioFiles = async () => files;
    await renderRouter('src/app');
    await screen.findByText('Ma musique');
    await pressImport();
    await screen.findByText('Import terminé');
  }

  async function openLibraryWith(...files: PickedFile[]) {
    await library.importService.importFiles(files, () => undefined);
    await renderRouter('src/app');
    await screen.findByText('Ma musique');
  }

  /** Two tracks whose files are about to prove unreadable, in a queue that is playing. */
  async function playJamAndBrume() {
    await openLibraryWith(wav('Jam.wav', 8000), wav('Brume.wav', 8004));
    await fireEvent.press(screen.getByRole('button', { name: 'Brume, Inconnu, 0 seconde' }));
  }

  const idOf = (title: string) =>
    library.tracks.listAll().find((track) => track.title === title)!.id;

  it('S0-02 writes "Inconnu" under a track without artist, in the list and in the player', async () => {
    await openLibraryWith(wav('Inédit.wav', ONE_MINUTE_OF_WAV));
    screen.getByText('Inconnu');

    await fireEvent.press(screen.getByRole('button', { name: 'Inédit, Inconnu, 1 minute' }));
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    await screen.findByLabelText('Position dans le morceau');
    expect(screen.getAllByText('Inconnu').length).toBeGreaterThan(0);
  });

  it('S0-03 tells that the file is already there, and under which title', async () => {
    const file = wav('Jam.wav', 8000);
    await importThroughScreens(file, { ...file, name: 'Jam (1).wav' });

    screen.getByLabelText('1 morceau ajouté');
    screen.getByLabelText('1 fichier écarté');
    expect(screen.getAllByText('Jam (1).wav')).not.toEqual([]);
    screen.getByText('Déjà dans ta musique : Jam');
  });

  it('S0-04 writes the name, the weight and the limit of a file that is too large', async () => {
    await importThroughScreens(phone.wavOfSize('concert.wav', 412_000_000));

    screen.getByLabelText('0 morceau ajouté');
    expect(screen.getAllByText('concert.wav')).not.toEqual([]);
    screen.getByText('412 Mo, ta limite est de 100 Mo');
  });

  it('S0-08 shows the name of an unreadable track, for a screen reader too', async () => {
    await playJamAndBrume();
    await act(() => player.skip(idOf('Jam')));

    expect(screen.getByRole('alert')).toHaveTextContent('« Jam » est illisible, morceau passé');
  });

  // DEFECT: playbackController only remembers the last skipped track, and the player finds the next
  // unreadable file within milliseconds: nobody can read the first name.
  it.failing('S0-08 tells about each of two unreadable tracks that follow each other', async () => {
    await playJamAndBrume();
    await act(() => player.skip(idOf('Jam')));
    await act(() => jest.advanceTimersByTime(50));
    await act(() => player.skip(idOf('Brume')));

    let hasShownFirst = false;
    for (let second = 0; second < 15; second += 1) {
      hasShownFirst ||= screen.queryByText(/Jam.*illisible/) !== null;
      await act(() => jest.advanceTimersByTime(1000));
    }
    expect(hasShownFirst).toBe(true);
  });

  // DEFECT: the message lasts 5 seconds, screen on or off. React Native holds its timers back while
  // the screen is off (JavaTimerManager.onHostPause), then fires them all at once when it comes back:
  // a track skipped in a pocket leaves the queue without a word.
  it.failing('S0-08 still tells it when the screen was off at that moment', async () => {
    const listeners = new Set<(state: AppStateStatus) => void>();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
      if (type === 'change') listeners.add(listener as (state: AppStateStatus) => void);
      return { remove: () => listeners.delete(listener as (state: AppStateStatus) => void) };
    });
    const switchScreen = (state: AppStateStatus) =>
      act(() => {
        AppState.currentState = state;
        listeners.forEach((listener) => listener(state));
      });

    try {
      await playJamAndBrume();
      await switchScreen('background');
      await act(() => player.skip(idOf('Jam')));
      await act(() => jest.advanceTimersByTime(30 * 60_000));
      await switchScreen('active');

      expect(screen.queryByText(/Jam.*illisible/)).not.toBeNull();
    } finally {
      AppState.currentState = 'active';
      jest.restoreAllMocks();
    }
  });

  // DEFECT: while the picker opens, a second tap asks for a second one, which Android refuses
  // (PickingInProgressException). The library then says "Le choix des fichiers ne s’ouvre pas.
  // Réessaie." although it has opened, and still says it after the files have been imported.
  it.failing('UC-02 does not announce a failure after a double tap on "Importer"', async () => {
    let choose: ((files: PickedFile[]) => void) | null = null;
    pickAudioFiles = () =>
      new Promise((resolve, reject) => {
        if (choose) reject(new Error('Different document picking in progress.'));
        else choose = resolve;
      });
    await renderRouter('src/app');
    await screen.findByText('Ma musique');
    // `fireEvent` would wait for the first choice before letting the second tap go.
    const button = screen.getAllByRole('button', { name: 'Importer' })[0]!;
    const tap = button.props.onClick as (event: object) => void;
    await act(() => {
      tap({ stopPropagation: () => undefined });
      tap({ stopPropagation: () => undefined });
    });
    await act(() => choose!([wav('Jam.wav', 8000)]));
    await screen.findByText('Import terminé');
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer' }));
    await screen.findByLabelText('1 morceau');

    expect(screen.queryByText(/ne s’ouvre pas/)).toBeNull();
  });

  it('UC-06 draws a position past the announced end without breaking', async () => {
    await openLibraryWith(wav('Jam.wav', ONE_MINUTE_OF_WAV));
    await fireEvent.press(screen.getByRole('button', { name: 'Jam, Inconnu, 1 minute' }));
    await act(() => player.become({ positionMs: 75_000 }));
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));

    const dial = await screen.findByLabelText('Position dans le morceau');
    expect(dial).toHaveAccessibilityValue({ text: '1 minute 15 secondes sur 1 minute' });
  });

  it('UC-06 comes back to the library when the queue has nothing left to play', async () => {
    await openLibraryWith(wav('Jam.wav', ONE_MINUTE_OF_WAV));
    await fireEvent.press(screen.getByRole('button', { name: 'Jam, Inconnu, 1 minute' }));
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    await screen.findByLabelText('Position dans le morceau');

    await act(() => {
      player.become({ queue: [], index: 0, isPlaying: false });
      player.skip(idOf('Jam'));
    });
    await screen.findByText('Ma musique');
  });
});
