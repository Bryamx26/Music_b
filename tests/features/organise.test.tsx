import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { openAppServices } from '@/services/appServices';
import { createServices, type AppServices } from '@/services/createServices';

import { buildTrack } from '../support/buildTrack';
import { createFakeAudioPlayer, type FakeAudioPlayer } from '../support/fakeAudioPlayer';
import { openAllTracks } from '../support/screens';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));

const GREEN = '#86C70B';

describe('organising the library', () => {
  let library: TestLibrary;
  let services: AppServices;
  let player: FakeAudioPlayer;

  beforeEach(() => {
    library = createTestLibrary();
    player = createFakeAudioPlayer();
    const picker = { pickAudioFiles: async () => [] };
    services = createServices({ ...library, picker, player });
    jest.mocked(openAppServices).mockResolvedValue(services);
    addTrack('Brume', { artist: 'Ada', genre: 'Jazz' });
    addTrack('Jam', { artist: 'Ada' });
    addTrack('Zazou', { artist: 'Canal 9' });
  });
  afterEach(() => library.remove());

  const addTrack = (title: string, tags: Parameters<typeof buildTrack>[0]) =>
    library.tracks.insert(
      buildTrack({ title, contentHash: title, artist: null, durationMs: 60_000, ...tags }),
    );
  const addCategory = (name: string, ...trackIds: number[]) =>
    services.categoryEditor.create({ name, color: GREEN }, trackIds);
  const button = (name: string | RegExp) => screen.getByRole('button', { name });
  const press = (name: string | RegExp) => fireEvent.press(button(name));
  const typeIn = (label: string, text: string) =>
    fireEvent.changeText(screen.getByLabelText(label), text);
  const open = async () => {
    await renderRouter('src/app');
    await screen.findByText('Ma musique');
  };

  it('keeps the chosen section when it comes back from a tile', async () => {
    await open();
    await fireEvent.press(screen.getByRole('tab', { name: 'Artistes' }));
    await press('Ada, 2 morceaux');
    await screen.findByRole('header', { name: 'Ada' });
    screen.getByLabelText('2 morceaux, 2 minutes');
    await press('Retour');

    expect(screen.getByRole('tab', { name: 'Artistes' })).toBeSelected();
    button('Canal 9, 1 morceau');
  });

  it('looks for a track once the user has stopped typing', async () => {
    await open();
    await press('Chercher dans ma musique');
    await typeIn('Titre, artiste ou album', 'canal zaz');
    await act(() => jest.advanceTimersByTime(200));
    button('Zazou, Canal 9, 1 minute');

    await typeIn('Titre, artiste ou album', 'xyz');
    await act(() => jest.advanceTimersByTime(200));
    screen.getByText('Rien pour “xyz” dans ta musique');
  });

  it('files a track in a new category from its options, and keeps the sheet open', async () => {
    await open();
    await openAllTracks();
    await press('Options de Jam');
    await press('Nouvelle catégorie');
    await typeIn('Nom', 'Sport');
    await press('Créer');

    expect(await screen.findByRole('checkbox', { name: 'Sport' })).toBeChecked();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Sport' }));
    expect(screen.getByRole('checkbox', { name: 'Sport' })).not.toBeChecked();
  });

  it('keeps what was typed when the name of a category is refused', async () => {
    addCategory('Été');
    await open();
    await press('Nouvelle catégorie');
    // Green is taken: the next color of the palette is suggested.
    expect(screen.getByRole('radio', { name: 'Orange' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: 'Rose' }));
    await typeIn('Nom', 'ete');
    await press('Créer');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tu as déjà une catégorie de ce nom. Choisis-en un autre.',
    );
    expect(screen.getByLabelText('Nom')).toHaveDisplayValue('ete');
    expect(screen.getByRole('radio', { name: 'Rose' })).toBeChecked();
    await typeIn('Nom', 'Hiver');
    expect(screen.queryByRole('alert')).toBeNull();
    await press('Créer');
    await screen.findByText('Cette catégorie est vide');
  });

  it('adds several tracks to a category, across two searches', async () => {
    addCategory('Sport');
    await open();
    await press('Sport, Aucun morceau');
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ajouter des morceaux' })[0]!);
    expect(button('Choisis des morceaux')).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Brume, Ada, 1 minute' }));
    await typeIn('Titre, artiste ou album', 'zaz');
    await act(() => jest.advanceTimersByTime(200));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Zazou, Canal 9, 1 minute' }));
    await press('Ajouter 2 morceaux');

    await screen.findByLabelText('2 morceaux, 2 minutes');
    button('Brume, Ada, 1 minute');
  });

  it('asks before it deletes a track, and "back" cancels', async () => {
    await open();
    await openAllTracks();
    await press('Options de Jam');
    await press('Supprimer');
    screen.getByText('Supprimer « Jam » ?');
    await fireEvent(screen.getByText('Supprimer « Jam » ?'), 'requestClose');
    button('Jam, Ada, 1 minute');

    await press('Options de Jam');
    await press('Supprimer');
    await press('Supprimer');
    expect(screen.queryByRole('button', { name: 'Jam, Ada, 1 minute' })).toBeNull();
    screen.getByLabelText('2 morceaux, 2 minutes');
  });

  it('closes the page of an artist who loses his last track', async () => {
    await open();
    await fireEvent.press(screen.getByRole('tab', { name: 'Artistes' }));
    await press('Canal 9, 1 morceau');
    await press('Options de Zazou');
    await press('Corriger');
    await typeIn('Artiste', 'ADA');
    await press('Enregistrer');

    await screen.findByRole('button', { name: 'Ada, 3 morceaux' });
    expect(screen.queryByRole('button', { name: /Canal 9/ })).toBeNull();
  });

  it('shows the category in the player, until it is deleted', async () => {
    const sport = addCategory('Sport', 1, 2);
    await open();
    await press('Sport, 2 morceaux');
    await press('Lire la catégorie');
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    button('Ouvrir la catégorie Sport');

    await act(() => {
      if (sport.ok) services.categoryEditor.remove(sport.value);
    });
    expect(screen.queryByRole('button', { name: 'Ouvrir la catégorie Sport' })).toBeNull();
    button('Mettre en pause');
  });

  it('brings the mini-player back when the current track has left the screen', async () => {
    await open();
    await act(() => services.launcher.play({ type: 'all' }));
    const shownTimes = () => screen.getAllByHintText('Ouvrir le lecteur').length;
    expect(shownTimes()).toBe(1);
    const scrollTo = (y: number) =>
      fireEvent.scroll(screen.container.queryAll(({ type }) => type === 'RCTScrollView')[0]!, {
        nativeEvent: { contentOffset: { x: 0, y } },
      });
    await scrollTo(900);
    expect(shownTimes()).toBe(2);
    await scrollTo(0);
    expect(shownTimes()).toBe(1);
  });

  it('closes the player when the only track of the queue is deleted', async () => {
    await open();
    await act(() => services.launcher.play({ type: 'search', text: 'zazou' }));
    await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
    await press('Options du morceau');
    await press('Supprimer');
    await press('Supprimer');

    await screen.findByText('Ma musique');
    expect(screen.queryByHintText('Ouvrir le lecteur')).toBeNull();
  });
});
