import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import type { PickedFile } from '@/domain/importReport';
import { openAppServices } from '@/services/appServices';
import { createServices } from '@/services/createServices';

import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, fixture, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));

const LICENSE = 'http://creativecommons.org/licenses/by-nc-sa/3.0/';

describe('catalogue, settings and credits on screen', () => {
  let library: TestLibrary;

  beforeEach(() => {
    library = createTestLibrary();
    const pickedFiles: PickedFile[] = [];
    jest.mocked(openAppServices).mockResolvedValue(
      createServices({
        ...library,
        picker: { pickAudioFiles: async () => pickedFiles },
        player: createFakeAudioPlayer(),
      }),
    );
  });
  afterEach(() => {
    library.remove();
    jest.restoreAllMocks();
  });

  const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
  const openTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }));
  const pass = (durationMs: number) => act(() => jest.advanceTimersByTimeAsync(durationMs));
  const catalogField = () => screen.getByLabelText('Titre, artiste ou style');

  function addMareeBasse() {
    library.archive.addAlbum({
      id: 'maree',
      metadata: {
        title: 'Marée basse',
        creator: 'Station Ostende',
        year: '2014',
        date: '2014-05-01',
        licenseurl: LICENSE,
        subject: 'jazz',
      },
      files: [
        { name: '1.wav', title: 'Estacade', length: '4:31', content: buildWavFile(8000) },
        { name: '2.wav', title: 'Dunes', length: '228', content: buildWavFile(8004) },
        { name: '3.wav', title: 'Concert', size: '146000000', content: buildWavFile(8008) },
      ],
    });
  }

  async function openApp(path = '/') {
    await renderRouter('src/app', { initialUrl: path });
    await screen.findAllByRole('tab', { name: 'Ma musique' });
  }

  async function searchJazz() {
    await fireEvent.changeText(catalogField(), 'jazz');
    await pass(500);
    return screen.findByRole('button', { name: 'Marée basse, Station Ostende, 2014' });
  }

  it('keeps the place of each tab, and goes back to the music', async () => {
    addMareeBasse();
    await openApp();
    await openTab('Catalogue');
    await searchJazz();
    await openTab('Réglages');
    screen.getByText('Espace libre');
    await openTab('Catalogue');
    expect(catalogField().props.value).toBe('jazz');
    screen.getByText('1 album');

    await act(() => router.back());
    screen.getByText('Ajoute ta première musique');
    expect(router.canGoBack()).toBe(false);
  });

  it('suggests six styles, and searches the chosen one at once', async () => {
    addMareeBasse();
    await openApp('/catalog');
    for (const style of ['Ambient', 'Jazz', 'Électro', 'Rock', 'Hip-hop', 'Classique']) {
      screen.getByRole('button', { name: style });
    }
    await press('Jazz');
    await screen.findByText('Marée basse');
    expect(catalogField().props.value).toBe('jazz');
  });

  it('opens an album and downloads what is missing', async () => {
    addMareeBasse();
    await library.importService.importFiles(
      [library.sourceFile('same as 1.wav', buildWavFile(8000))],
      () => undefined,
    );
    await openApp('/catalog');
    await fireEvent.press(await searchJazz());

    await screen.findByText('Licence CC BY-NC-SA 3.0');
    screen.getByText('4:31, dans ta musique');
    screen.getByText('3:48, 1 Mo');
    screen.getByText('146 Mo, ta limite est de 100 Mo');

    await press('Télécharger l’album, 1 Mo');
    await screen.findByText('3:48, dans ta musique');
    expect(library.tracks.listAll()).toHaveLength(2);
    screen.getByText('Ce qui reste dépasse ta limite.');
    expect(library.files.listPaths('tmp')).toEqual([]);

    await press('Options de Dunes');
    await press('Supprimer');
    await press('Supprimer');
    await press('Télécharger Dunes');
    await screen.findByText('3:48, dans ta musique');
  });

  it('shows a download that goes on while the screen is closed', async () => {
    addMareeBasse();
    let letGo!: () => void;
    const held = new Promise<void>((resolve) => (letGo = resolve));
    library.archive.beforeChunk = (_url, received) => (received > 0 ? held : Promise.resolve());
    await openApp('/catalog');
    await fireEvent.press(await searchJazz());
    await fireEvent.press(await screen.findByRole('button', { name: 'Télécharger Dunes' }));
    await screen.findByText('0 % reçus, 0 Mo sur 1');

    await press('Retour');
    await fireEvent.press(
      screen.getByRole('button', { name: 'Marée basse, Station Ostende, 2014' }),
    );
    await screen.findByRole('button', { name: 'Annuler le téléchargement de Dunes' });
    await press('Annuler le téléchargement de Dunes');
    screen.getByText('3:48, 1 Mo');
    await act(async () => letGo());
    expect(library.tracks.listAll()).toEqual([]);

    library.archive.beforeChunk = async () => {
      throw new Error('cut');
    };
    await press('Télécharger Dunes');
    await screen.findByText('Pas de connexion. Ta musique reste disponible.');
    library.archive.beforeChunk = async () => undefined;
    await press('Réessayer de télécharger Dunes');
    await screen.findByText('3:48, dans ta musique');
  });

  it('gives access to the limit from a track that is too large', async () => {
    addMareeBasse();
    await openApp('/catalog/maree');
    await fireEvent.press(await screen.findByRole('button', { name: 'Limite' }));
    await fireEvent.press(screen.getByRole('radio', { name: '200 mégaoctets' }));
    await press('Fermer');
    screen.getByRole('button', { name: 'Télécharger Concert' });
    expect(library.settings.maxFileBytes()).toBe(200_000_000);
  });

  it('says that there is no network, and leads to the music', async () => {
    library.archive.isOffline = true;
    await openApp('/catalog');
    await press('Rock');
    await screen.findByText('Pas de connexion. Ta musique reste disponible.');
    library.archive.isOffline = false;
    await press('Réessayer');
    await screen.findByText('Rien pour “rock” dans le catalogue');
  });

  it('continues a search of the library in the catalogue, several times', async () => {
    addMareeBasse();
    await library.importService.importFiles([fixture('tagged.mp3')], () => undefined);
    await openApp();
    for (const text of ['jazz', 'basse', 'jazz']) {
      await press('Chercher dans ma musique');
      await fireEvent.changeText(screen.getByLabelText('Titre, artiste ou album'), text);
      await pass(200);
      await press('Chercher dans le catalogue');
      await screen.findByRole('button', { name: 'Marée basse, Station Ostende, 2014' });
      expect(catalogField().props.value).toBe(text);
      await fireEvent.press(screen.getByRole('button', { name: 'Effacer la recherche' }));
      await openTab('Ma musique');
    }
    expect(router.canGoBack()).toBe(false);
  });

  it('leads back to the library from a collection, and to another tab', async () => {
    await library.importService.importFiles([fixture('tagged.mp3')], () => undefined);
    await openApp('/collection/all');
    await openTab('Réglages');
    screen.getByText('Espace libre');
    await openTab('Ma musique');
    await fireEvent.press(await screen.findByRole('button', { name: /^Tous les morceaux, / }));
    await openTab('Ma musique');
    screen.getByLabelText('1 morceau');
  });

  it('measures the space of the phone after each change', async () => {
    library.files.setFreeBytes(21_400_000_000);
    await openApp('/settings');
    screen.getByLabelText('21 gigaoctets');
    screen.getByText('Go sur 128');
    screen.getByText('Version 1.2.3');
    screen.getByText(/Internet Archive voit ton adresse IP et tes recherches/);

    library.files.setFreeBytes(850_000_000);
    await act(() => library.importService.importFiles([fixture('tagged.mp3')], () => undefined));
    library.files.setFreeBytes(20_000_000_000);
    await act(() => library.importService.importFiles([fixture('tagged.mp3')], () => undefined));
    await waitFor(() => screen.getByLabelText('20 gigaoctets'));
    screen.getByText(/^Ta musique prend 1 Mo\./);
  });

  it('explains what to do when the music stops, and opens the settings of Android', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await openApp('/settings');
    await press('La musique se coupe écran éteint ?');
    screen.getByText(/Sans restriction/);
    await press('Ouvrir les réglages Android');
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('credits the tracks of the catalogue, and opens their pages', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    addMareeBasse();
    await openApp('/credits');
    screen.getByText('Aucun morceau du catalogue');
    await act(() => router.push('/catalog/maree'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Télécharger Dunes' }));
    await screen.findByText('3:48, dans ta musique');

    await openTab('Réglages');
    await press('Crédits et licences des morceaux');
    await fireEvent.press(
      await screen.findByRole('link', { name: 'Licence CC BY-NC-SA 3.0 de Dunes' }),
    );
    await fireEvent.press(screen.getByRole('link', { name: 'Page de l’album de Dunes' }));
    expect(openURL.mock.calls).toEqual([
      ['https://creativecommons.org/licenses/by-nc-sa/3.0/'],
      ['https://archive.org/details/maree'],
    ]);

    openURL.mockRejectedValue(new Error('No browser'));
    await fireEvent.press(screen.getByRole('link', { name: 'Page de l’album de Dunes' }));
    await screen.findByText(/^Aucun navigateur ne s’ouvre/);
  });
});
