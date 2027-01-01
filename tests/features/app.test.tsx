import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import type { PickedFile } from '@/domain/importReport';
import { openAppServices } from '@/services/appServices';
import { createImportController } from '@/services/importController';
import { createPlaybackController } from '@/services/playbackController';
import { createSettingsController } from '@/services/settingsController';
import { reconcileLibrary } from '@/services/reconciliationService';

import { controlAppState } from '../support/appState';
import { createFakeAudioPlayer, type FakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, fixture, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));

const ONE_MINUTE_OF_WAV = 176_400 * 60;

/** `fireEvent` refuses an element that decides from the event itself whether it takes the touch. */
function send(element: ReturnType<typeof screen.getByText>, handler: string, nativeEvent: object) {
  const handle = element.props[handler] as (event: object) => void;
  return act(() => handle({ nativeEvent }));
}

describe('app', () => {
  let library: TestLibrary;
  let player: FakeAudioPlayer;
  let pickedFiles: PickedFile[];

  beforeEach(() => {
    library = createTestLibrary();
    player = createFakeAudioPlayer();
    jest.mocked(openAppServices).mockResolvedValue({
      library: library.tracks,
      imports: createImportController(
        { pickAudioFiles: async () => pickedFiles },
        library.importService,
      ),
      playback: createPlaybackController(player, library.files, library.settings),
      settings: createSettingsController(library.settings),
    });
  });
  afterEach(() => library.remove());

  const idOfUntaggedTrack = () => library.tracks.listAll().find(({ artist }) => !artist)!.id;
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

  /** Two tracks: "Été" by Ada, and an untagged file of one minute. */
  async function openLibraryWithTwoTracks() {
    await library.importService.importFiles(
      [fixture('tagged.mp3'), library.sourceFile('Inédit.wav', buildWavFile(ONE_MINUTE_OF_WAV))],
      () => undefined,
    );
    await renderRouter('src/app');
    await screen.findByLabelText('2 morceaux');
  }

  async function openPlayerOnUntaggedTrack() {
    await openLibraryWithTwoTracks();
    await press('Inédit, Inconnu, 1 minute');
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    return screen.findByLabelText('Position dans le morceau');
  }

  it('imports files into an empty library, then reports the result', async () => {
    pickedFiles = [fixture('tagged.mp3'), library.sourceFile('notes.mp3', Buffer.from('nothing'))];
    await renderRouter('src/app');
    await screen.findByText('Ajoute ta première musique');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Importer' })[0]!);

    await screen.findByText('Import terminé');
    screen.getByLabelText('1 morceau ajouté');
    screen.getByLabelText('1 fichier écarté');
    screen.getByText('Format non pris en charge. Choisis un MP3, M4A, FLAC ou WAV.');

    await press('Terminer');
    await screen.findByRole('button', { name: 'Été, Ada, 2 secondes' });
  });

  it('plays the list from the chosen track', async () => {
    await openLibraryWithTwoTracks();
    await press('Été, Ada, 2 secondes');

    await press('Morceau suivant');
    screen.getByLabelText('Position dans le morceau : 0 seconde sur 1 minute');
    expect(screen.getByRole('button', { name: 'Morceau suivant' })).toBeDisabled();
    await press('Mettre en pause');
    screen.getByRole('button', { name: 'Lire' });
  });

  it('shuffles and repeats from the player', async () => {
    await openPlayerOnUntaggedTrack();
    const shuffle = screen.getByRole('switch', { name: 'Lecture aléatoire' });
    expect(shuffle).not.toBeChecked();
    await fireEvent.press(shuffle);
    expect(shuffle).toBeChecked();

    await press('Répétition : désactivée');
    await press('Répétition : toute la liste');
    screen.getByRole('button', { name: 'Répétition : ce morceau' });
    expect(library.settings.playMode()).toEqual({ isShuffled: true, repeat: 'one' });
  });

  it('lets the limit be changed from the report of a file that was too large', async () => {
    const inspect = library.files.inspect;
    library.files.inspect = async (uri) => ({ ...(await inspect(uri)), sizeBytes: 150_000_000 });
    pickedFiles = [library.sourceFile('concert.wav', buildWavFile(8000))];
    await renderRouter('src/app');
    await screen.findByText('Ajoute ta première musique');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Importer' })[0]!);

    await screen.findByText('150 Mo, ta limite est de 100 Mo');
    expect(screen.getByRole('radio', { name: '100 mégaoctets' })).toBeChecked();
    expect(screen.queryByText(/réimporter/)).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: '200 mégaoctets' }));
    expect(screen.getByRole('radio', { name: '200 mégaoctets' })).toBeChecked();
    screen.getByText('Tu peux réimporter un fichier de 200 Mo au plus.');
    expect(library.settings.maxFileBytes()).toBe(200_000_000);
  });

  it('does not talk about the limit when a file was left aside for another reason', async () => {
    pickedFiles = [library.sourceFile('notes.mp3', Buffer.from('nothing'))];
    await renderRouter('src/app');
    await screen.findByText('Ajoute ta première musique');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Importer' })[0]!);

    await screen.findByText('Import terminé');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('moves by steps of 5 seconds for a screen reader', async () => {
    const dial = await openPlayerOnUntaggedTrack();
    const step = (actionName: string) => send(dial, 'onAccessibilityAction', { actionName });
    await act(() => player.become({ positionMs: 30_000 }));

    await step('increment');
    expect(dial).toHaveAccessibilityValue({ text: '35 secondes sur 1 minute' });
    await step('decrement');
    await step('decrement');
    expect(dial).toHaveAccessibilityValue({ text: '25 secondes sur 1 minute' });
  });

  it('moves when a finger turns around the dial, once it is lifted', async () => {
    const dial = await openPlayerOnUntaggedTrack();
    const { width } = dial.props.style as { width: number };
    const at = (x: number, y: number) => ({ locationX: x * width, locationY: y * width });

    await send(dial, 'onResponderGrant', at(0.5, 0));
    await send(dial, 'onResponderMove', at(1, 0.5));
    expect(dial).toHaveAccessibilityValue({ text: '0 seconde sur 1 minute' });
    await send(dial, 'onResponderRelease', at(1, 0.5));
    expect(dial).toHaveAccessibilityValue({ text: '15 secondes sur 1 minute' });
  });

  it('says for a moment that a track was skipped', async () => {
    await openLibraryWithTwoTracks();
    await press('Inédit, Inconnu, 1 minute');
    await act(() => player.skip(idOfUntaggedTrack()));
    screen.getByText('« Inédit » est illisible, morceau passé');

    await act(() => jest.advanceTimersByTime(5000));
    expect(screen.queryByText(/est illisible/)).toBeNull();
  });

  it('leaves the whole reading time after the phone has been locked', async () => {
    const appState = controlAppState();
    await openLibraryWithTwoTracks();
    await press('Inédit, Inconnu, 1 minute');
    const message = () => screen.queryByText('« Inédit » est illisible, morceau passé');
    try {
      await act(() => player.skip(idOfUntaggedTrack()));
      await act(() => jest.advanceTimersByTime(3000));
      await appState.switchTo('background');
      await act(() => jest.advanceTimersByTime(60_000));

      await appState.switchTo('active');
      await act(() => jest.advanceTimersByTime(4900));
      expect(message()).not.toBeNull();
      await act(() => jest.advanceTimersByTime(100));
      expect(message()).toBeNull();
    } finally {
      await appState.switchTo('active');
      jest.restoreAllMocks();
    }
  });

  it('announces once a track chosen twice, and forgets it once announced', async () => {
    await openLibraryWithTwoTracks();
    await press('Inédit, Inconnu, 1 minute');
    const [firstId, secondId] = library.tracks.listAll().map(({ id }) => id);
    await act(() => player.skip(firstId!));
    await act(() => player.skip(firstId!));
    screen.getByText(/est illisible, morceau passé/);

    await act(() => jest.advanceTimersByTime(5000));
    await act(() => player.skip(secondId!));
    screen.getByText(/est illisible, morceau passé/);
  });

  it('offers to import a lost file again', async () => {
    await library.importService.importFiles([fixture('tagged.mp3')], () => undefined);
    library.files.listPaths('music').forEach((path) => library.files.remove(path));
    reconcileLibrary(library);
    pickedFiles = [fixture('tagged.mp3')];
    await renderRouter('src/app');

    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Été, Fichier absent, réimporte-le, 2 secondes',
      }),
    );
    await screen.findByLabelText('1 morceau ajouté');
  });

  it('opens on a second try when the first one fails', async () => {
    jest.mocked(openAppServices).mockRejectedValueOnce(new Error('disk error'));
    await renderRouter('src/app');
    await screen.findByText('Ta musique ne s’ouvre pas');

    await press('Relancer');
    await screen.findByText('Ma musique');
  });
});
