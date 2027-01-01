import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { createSettingRepository } from '@/data/settingRepository';
import type { PickedFile } from '@/domain/importReport';
import { openAppServices } from '@/services/appServices';
import { createImportController } from '@/services/importController';
import { createImportService } from '@/services/importService';
import { createPlaybackController } from '@/services/playbackController';
import { createSettingsController } from '@/services/settingsController';

import { createFakeAudioPlayer, type FakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createPhone, type Phone, type RunningApp } from '../support/phone';
import { nodeMetadataReader } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));

const MEGABYTE = 1_000_000;
const ONE_MINUTE_OF_WAV = 176_400 * 60;

/** Expected results come from docs/09-plan.md, "Tranche 1", criteria 1, 10, 11, 14 and 18. */
describe('the settings, on the screens, and after the app is opened again', () => {
  let phone: Phone;
  let app: RunningApp;
  let player: FakeAudioPlayer;
  let pickedFiles: PickedFile[];

  /** Everything that lives in memory is new. The database and the files are those of the phone. */
  function openApp() {
    app = phone.openApp();
    player = createFakeAudioPlayer();
    const settings = createSettingRepository(app.database);
    const importService = createImportService({
      files: app.files,
      tracks: app.tracks,
      settings,
      metadata: nodeMetadataReader,
      clock: { now: () => 1_800_000_000_000 },
    });
    jest.mocked(openAppServices).mockResolvedValue({
      library: app.tracks,
      imports: createImportController({ pickAudioFiles: async () => pickedFiles }, importService),
      playback: createPlaybackController(player, app.files, settings),
      settings: createSettingsController(settings),
    });
    return renderRouter('src/app');
  }
  async function openAppAgain() {
    await screen.unmount();
    app.kill();
    await openApp();
    await screen.findByText('Ma musique');
  }

  beforeEach(() => {
    phone = createPhone();
    pickedFiles = [];
  });
  afterEach(() => {
    app.kill();
    phone.remove();
  });

  const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
  const importFiles = async (...files: PickedFile[]) => {
    pickedFiles = files;
    await fireEvent.press(screen.getAllByRole('button', { name: 'Importer' })[0]!);
    await screen.findByText('Import terminé', {}, { timeout: 20_000 });
  };
  const limits = () =>
    screen.getAllByRole('radio').map(({ props }) => props.accessibilityLabel as string);

  it('S1-01 the report offers the four limits, and the choice lets the file in after a restart', async () => {
    const concert = phone.wavOfSize('concert.wav', 150 * MEGABYTE);
    await openApp();
    await screen.findByText('Ma musique');
    await importFiles(concert);

    screen.getByText('150 Mo, ta limite est de 100 Mo');
    expect(limits()).toEqual([50, 100, 200, 500].map((count) => `${count} mégaoctets`));
    expect(screen.getByRole('radio', { name: '100 mégaoctets' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: '200 mégaoctets' }));
    expect(screen.getByRole('radio', { name: '100 mégaoctets' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: '200 mégaoctets' })).toBeChecked();

    await openAppAgain();
    await importFiles(concert);
    screen.getByLabelText('1 morceau ajouté');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('S1-18 shuffle and repeat are kept, and no track is loaded, when the app opens again', async () => {
    await openApp();
    await screen.findByText('Ma musique');
    await importFiles(phone.sourceFile('Jam.wav', buildWavFile(ONE_MINUTE_OF_WAV)));
    await press('Terminer');
    await fireEvent.press(await screen.findByRole('button', { name: 'Jam, Inconnu, 1 minute' }));
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    await fireEvent.press(await screen.findByRole('switch', { name: 'Lecture aléatoire' }));
    await press('Répétition : désactivée');
    await press('Répétition : toute la liste');

    await openAppAgain();
    expect(screen.queryByRole('button', { name: 'Lire' })).toBeNull();
    expect(screen.queryByHintText('Ouvrir le lecteur')).toBeNull();
    expect(player.setMode).toHaveBeenLastCalledWith({ isShuffled: true, repeat: 'one' });

    await press('Jam, Inconnu, 1 minute');
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    expect(await screen.findByRole('switch', { name: 'Lecture aléatoire' })).toBeChecked();
    screen.getByRole('button', { name: 'Répétition : ce morceau' });
  });

  it('S1-10 tapping "Importer" again and again imports once, without an error', async () => {
    await openApp();
    await screen.findByText('Ma musique');
    pickedFiles = Array.from({ length: 5 }, (_, index) =>
      phone.sourceFile(`${index}.wav`, buildWavFile(8000 + index * 4)),
    );
    const tap = screen.getAllByRole('button', { name: 'Importer' })[0]!.props.onClick as (
      event: object,
    ) => void;
    await act(() => {
      for (let count = 0; count < 6; count += 1) tap({ stopPropagation: () => undefined });
    });
    await screen.findByLabelText('5 morceaux ajoutés', {}, { timeout: 20_000 });
    screen.getByLabelText('0 fichier écarté');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
