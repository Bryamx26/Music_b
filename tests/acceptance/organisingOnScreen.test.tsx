import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import type { PickedFile } from '@/domain/importReport';
import { openAppServices } from '@/services/appServices';
import { createServices, type AppServices } from '@/services/createServices';

import { buildTrack } from '../support/buildTrack';
import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { openAllTracks } from '../support/screens';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';
import { buildWavFile } from '../support/wav';

jest.mock('@/services/appServices', () => ({ openAppServices: jest.fn() }));

const GREEN = '#86C70B';
const MINUTE = 60_000;

/** Expected results come from docs/09-plan.md, "Lot A", and from design.md. */
describe('organising the music on the screens', () => {
  let library: TestLibrary;
  let services: AppServices;
  let pickedFiles: PickedFile[];

  beforeEach(() => {
    library = createTestLibrary();
    pickedFiles = [];
    const picker = { pickAudioFiles: async () => pickedFiles };
    services = createServices({ ...library, picker, player: createFakeAudioPlayer() });
    jest.mocked(openAppServices).mockResolvedValue(services);
  });
  afterEach(() => library.remove());

  const addTrack = (title: string, tags: Parameters<typeof buildTrack>[0] = {}) =>
    library.tracks.insert(
      buildTrack({ title, contentHash: title, artist: null, durationMs: MINUTE, ...tags }),
    );
  const addCategory = (name: string, trackIds: number[] = [], color = GREEN) => {
    const created = services.categoryEditor.create({ name, color }, trackIds);
    return created.ok ? created.value : 0;
  };
  const open = async () => {
    const app = await renderRouter('src/app');
    await screen.findByText('Ma musique');
    return app;
  };
  const button = (name: string | RegExp) => screen.getByRole('button', { name });
  const press = (name: string | RegExp) => fireEvent.press(button(name));
  const box = (name: string) => screen.getByRole('checkbox', { name });
  const typeIn = (label: string, text: string) =>
    fireEvent.changeText(screen.getByLabelText(label), text);
  const searchFor = async (text: string) => {
    await typeIn('Titre, artiste ou album', text);
    await act(() => jest.advanceTimersByTime(200));
  };
  /** The button of Android closes the sheet in front first, or else the screen. */
  const goBack = () => act(() => router.back());
  const isPlaying = () => services.playback.store.getState().isPlaying;

  type Element = ReturnType<typeof button>;
  /** Two touches before the app has drawn anything in between. */
  const doubleTap = (element: Element) => {
    const tap = element.props.onClick as (event: object) => void;
    return act(() => {
      tap({ stopPropagation: () => undefined });
      tap({ stopPropagation: () => undefined });
    });
  };
  /** A second touch once the app has answered, while the screen that leaves still shows. */
  const tapAgain = (element: Element) =>
    act(() =>
      (element.props.onClick as (event: object) => void)({ stopPropagation: () => undefined }),
    );

  describe('browsing', () => {
    it('A-01 the four sections, with a tile per name, its number of tracks', async () => {
      addTrack('Jam', { artist: 'Ada', album: 'Nuit', genre: 'Jazz' });
      addTrack('Brume');
      addCategory('Sport', [1]);
      await open();
      expect(screen.getAllByRole('tab').map(({ props }) => props.accessibilityLabel)).toEqual([
        'Catégories',
        'Genres',
        'Artistes',
        'Albums',
        // The three tabs of the app, at the bottom.
        'Ma musique',
        'Catalogue',
        'Réglages',
      ]);
      const tiles = [
        ['Catégories', ['Tous les morceaux, 2 morceaux', 'Sport, 1 morceau']],
        ['Genres', ['Jazz, 1 morceau', 'Sans genre, 1 morceau']],
        ['Artistes', ['Ada, 1 morceau', 'Inconnu, 1 morceau']],
        ['Albums', ['Nuit, Ada, 1 morceau', 'Sans album, 1 morceau']],
      ] as const;
      for (const [tab, labels] of tiles) {
        await fireEvent.press(screen.getByRole('tab', { name: tab }));
        expect(screen.getByRole('tab', { name: tab })).toBeSelected();
        const shown = screen
          .getAllByRole('button', { name: /morceau/ })
          .map(({ props }) => props.accessibilityLabel as string);
        expect(shown).toEqual(labels);
      }
    });

    it('A-01 the section is kept after every screen that can be opened', async () => {
      const id = addTrack('Jam', { artist: 'Ada', genre: 'Jazz' });
      addTrack('Brume', { artist: 'Ada' });
      await open();
      await fireEvent.press(screen.getByRole('tab', { name: 'Genres' }));
      const expectKept = async () => {
        await screen.findByText('Ma musique');
        expect(screen.getByRole('tab', { name: 'Genres' })).toBeSelected();
      };
      await press('Jazz, 1 morceau');
      await press('Jam, Ada, 1 minute');
      await press('Jam, Ada');
      await press('Réduire le lecteur');
      await press('Retour');
      await expectKept();

      await press('Chercher dans ma musique');
      await goBack();
      await expectKept();

      pickedFiles = [library.sourceFile('Zut.wav', buildWavFile(8000))];
      await press('Importer');
      await screen.findByText('Import terminé');
      await press('Terminer');
      await expectKept();

      // The screen of a genre that disappears gives way to the library.
      await press('Jazz, 1 morceau');
      await act(() => services.trackEditor.remove(id));
      await expectKept();
      expect(screen.queryByRole('button', { name: /Jazz/ })).toBeNull();
    });

    it('A-04 the details of an album, then its two buttons', async () => {
      addTrack('Zut', { album: 'Nuit', artist: 'Ada', trackNumber: 1, durationMs: 62 * MINUTE });
      addTrack('Aube', { album: 'Nuit', artist: 'Ada', trackNumber: 2 });
      addTrack('Autre');
      await open();
      await fireEvent.press(screen.getByRole('tab', { name: 'Albums' }));
      await press('Nuit, Ada, 2 morceaux');
      screen.getByRole('header', { name: 'Nuit' });
      // In the header, and under each of the two tracks.
      expect(screen.getAllByText('Ada')).toHaveLength(3);
      screen.getByText('morceaux, 1 h 03');
      await press('Lire l’album');
      const { playback } = services;
      expect(playback.store.getState().queue.map(({ title }) => title)).toEqual(['Zut', 'Aube']);
      expect(playback.store.getState().mode.isShuffled).toBe(false);
      await press('Lire en aléatoire');
      expect(playback.store.getState().mode.isShuffled).toBe(true);
      expect(playback.store.getState().queue).toHaveLength(2);
    });

    it('A-07 a list of 1,000 tracks is read piece by piece, and the library not at all', async () => {
      const { database } = library;
      database.transaction(() => {
        for (let index = 0; index < 1000; index += 1) {
          database.run(
            `INSERT INTO track (title, duration_ms, format, size_bytes, file_path, content_hash,
                                source, search_text, added_at)
             VALUES (?1, 1000, 'mp3', 1, ?1, ?1, 'import', ?1, 1)`,
            [String(index).padStart(4, '0')],
          );
        }
      });
      const { all } = database;
      const readings: number[] = [];
      database.all = (sql, params) => {
        const rows = all(sql, params);
        readings.push(rows.length);
        return rows as never[];
      };
      await open();
      expect(Math.max(...readings)).toBe(42);
      await openAllTracks();
      expect(Math.max(...readings)).toBe(200);
      expect(readings.reduce((sum, count) => sum + count, 0)).toBeLessThan(600);
    });

    it('A-25 the mini-player shows on every list, and not where nothing plays', async () => {
      const id = addTrack('Jam', { artist: 'Ada' });
      const sport = addCategory('Sport', [id]);
      addCategory('Vide');
      await open();
      for (const isMusicOn of [false, true]) {
        if (isMusicOn) await act(() => services.launcher.play({ type: 'all' }));
        for (const address of [
          '/collection/all',
          '/collection/artist/1',
          '/collection/genre/none',
          `/category/${sport}`,
          `/category/${sport + 1}`,
          `/category/${sport + 1}/add`,
          '/search',
        ] as const) {
          await act(() => router.push(address));
          const miniPlayers = screen.queryAllByHintText('Ouvrir le lecteur');
          expect([address, miniPlayers.length]).toEqual([address, isMusicOn ? 1 : 0]);
          await goBack();
        }
      }
    });
  });

  describe('searching', () => {
    it('A-10 says that nothing is found, quotes the search, and "back" closes it', async () => {
      addTrack('Jam');
      const app = await open();
      await press('Chercher dans ma musique');
      await searchFor('  100% "ete"  ');
      screen.getByText('Rien pour “100% "ete"” dans ta musique');
      expect(app.getPathname()).toBe('/search');
      await goBack();
      expect(app.getPathname()).toBe('/');
      screen.getByText('Ma musique');
    });

    it('A-08 follows what is typed, and the changes of the library meanwhile', async () => {
      const id = addTrack('Été', { artist: 'Zoé' });
      await open();
      await press('Chercher dans ma musique');
      await searchFor('ete');
      button('Été, Zoé, 1 minute');
      await act(() => {
        addTrack('Été 2');
      });
      button('Été 2, Inconnu, 1 minute');
      await act(() => services.trackEditor.remove(id));
      expect(screen.queryByRole('button', { name: 'Été, Zoé, 1 minute' })).toBeNull();
      await searchFor('   ');
      expect(screen.queryByText(/Rien pour/)).toBeNull();
      expect(screen.queryByRole('button', { name: /minute/ })).toBeNull();
      await searchFor('ete');
      await press('Effacer la recherche');
      await act(() => jest.advanceTimersByTime(200));
      screen.getByText(/^Écris un titre/);
    });

    it('A-06 a track played from a search makes a queue of what was found', async () => {
      addTrack('Jam 1');
      addTrack('Jam 2');
      addTrack('Brume');
      await open();
      await press('Chercher dans ma musique');
      await searchFor('jam');
      await press('Jam 2, Inconnu, 1 minute');
      const { queue, index } = services.playback.store.getState();
      expect(queue.map(({ title }) => title)).toEqual(['Jam 1', 'Jam 2']);
      expect(index).toBe(1);
    });
  });

  describe('categories', () => {
    it('A-11 the preview follows the name and the color, and the least used one is suggested', async () => {
      ['#86C70B', '#FF7A45', '#3E5FDC', '#F48FC4', '#F0E04A', '#86C70B'].forEach((color, index) =>
        addCategory(`c${index}`, [], color),
      );
      addTrack('Jam');
      await open();
      await press('Nouvelle catégorie');
      expect(screen.getAllByRole('radio')).toHaveLength(6);
      expect(screen.getByRole('radio', { name: 'Turquoise' })).toBeChecked();
      screen.getByRole('image', { name: 'Nom de la catégorie, Aucun morceau' });
      await typeIn('Nom', 'Sport');
      const preview = screen.getByRole('image', { name: 'Sport, Aucun morceau' });
      expect(preview).toHaveStyle({ backgroundColor: '#35C2B4' });
      await fireEvent.press(screen.getByRole('radio', { name: 'Jaune' }));
      expect(screen.getByRole('image', { name: 'Sport, Aucun morceau' })).toHaveStyle({
        backgroundColor: '#F0E04A',
      });
      expect(screen.getByRole('radio', { name: 'Turquoise' })).not.toBeChecked();
    });

    it.each(['', '   '])('A-12 the name "%s" is refused with the reason', async (name) => {
      addTrack('Jam');
      const app = await open();
      await press('Nouvelle catégorie');
      await typeIn('Nom', name);
      await press('Créer');
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Une catégorie a besoin d’un nom. Écris-en un.',
      );
      expect(app.getPathname()).toBe('/category/new');
    });

    it('A-13 files all that has just been imported, from the report', async () => {
      const sport = addCategory('Sport');
      addTrack('Ancien');
      await open();
      pickedFiles = [
        library.sourceFile('a.wav', buildWavFile(8000)),
        library.sourceFile('b.wav', buildWavFile(8004)),
        library.sourceFile('notes.mp3', Buffer.from('no music')),
      ];
      await press('Importer');
      await screen.findByText('Ranger les 2 morceaux dans');
      expect(box('Sport')).not.toBeChecked();
      await fireEvent.press(box('Sport'));
      expect(box('Sport')).toBeChecked();
      await press('Nouvelle catégorie');
      await typeIn('Nom', 'Voiture');
      screen.getByRole('image', { name: 'Voiture, 2 morceaux' });
      await press('Créer');
      expect(await screen.findByRole('checkbox', { name: 'Voiture' })).toBeChecked();
      await press('Terminer');
      await screen.findByRole('button', { name: 'Sport, 2 morceaux' });
      button('Voiture, 2 morceaux');
      const held = library.library.listTracks({ type: 'category', id: sport });
      expect(held.map(({ title }) => title)).toEqual(['a', 'b']);
    });

    // DEFECT: `listCategories` (src/data/libraryReader.ts:163) compares what the category holds with the
    // number of ids of the report, even those of tracks that are gone. Once one of the imported tracks
    // is deleted, the pill never looks chosen: the tracks are filed, but the screen says the opposite,
    // and a second touch cannot take them out.
    it.failing(
      'A-13 files what was imported, even after one of the tracks was deleted',
      async () => {
        addCategory('Sport');
        addTrack('Ancien');
        await open();
        pickedFiles = [
          library.sourceFile('a.wav', buildWavFile(8000)),
          library.sourceFile('b.wav', buildWavFile(8004)),
        ];
        // The second file takes its time: the user goes and deletes the first one meanwhile.
        const { copyToTmp } = library.files;
        let copySecondFile = () => undefined as void;
        library.files.copyToTmp = async (uri) => {
          if (uri === pickedFiles[1]!.uri) {
            await new Promise<void>((resolve) => (copySecondFile = resolve));
          }
          return copyToTmp(uri);
        };
        await press('Importer');
        await screen.findByText('1 sur 2');
        await goBack();
        await openAllTracks();
        await press('Options de a');
        await press('Supprimer');
        await press('Supprimer');
        await press('Retour');
        await press('Importer');
        await act(() => copySecondFile());
        await screen.findByText('Import terminé');

        await fireEvent.press(box('Sport'));
        expect(library.library.listSection('category')[0]!.trackCount).toBe(1);
        expect(box('Sport')).toBeChecked();
      },
    );

    it('A-14 A-15 empties a category after a confirmation, then it says that it is empty', async () => {
      const ids = [addTrack('a'), addTrack('b')];
      const sport = addCategory('Sport', ids);
      await open();
      await press('Sport, 2 morceaux');
      await press('Modifier');
      await press('Vider la catégorie');
      screen.getByText('Vider « Sport » ?');
      screen.getByText('Ses 2 morceaux en sortent, mais ils restent dans ta musique.');
      await press('Annuler');
      expect(library.library.listTracks({ type: 'category', id: sport })).toHaveLength(2);
      await press('Vider la catégorie');
      await press('Vider');
      await screen.findByText('Cette catégorie est vide');
      expect(library.library.countTracks()).toBe(2);
      await fireEvent.press(screen.getAllByRole('button', { name: 'Ajouter des morceaux' })[1]!);
      screen.getByText('Ajouter à Sport');
    });

    it('A-14 takes one track out of the category, from its options', async () => {
      const ids = [addTrack('a'), addTrack('b')];
      const sport = addCategory('Sport', ids);
      await open();
      await press('Sport, 2 morceaux');
      await press('Options de a');
      await press('Retirer de cette catégorie');
      expect(screen.queryByRole('button', { name: 'Options de a' })).toBeNull();
      expect(library.library.listTracks({ type: 'category', id: sport })).toHaveLength(1);
      expect(library.library.countTracks()).toBe(2);
    });

    it('A-16 renames and recolors the category that plays: the player follows, without a cut', async () => {
      const ids = [addTrack('a'), addTrack('b')];
      const sport = addCategory('Sport', ids);
      await open();
      await press('Sport, 2 morceaux');
      await press('Lire la catégorie');
      await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
      button('Ouvrir la catégorie Sport');
      const before = services.playback.store.getState();
      await act(() => {
        services.categoryEditor.update(sport, { name: 'Course', color: '#F48FC4' });
      });
      await press('Ouvrir la catégorie Course');
      await screen.findByRole('header', { name: 'Course' });
      expect(services.playback.store.getState()).toBe(before);
      await press('Modifier');
      await press('Supprimer la catégorie');
      screen.getByText('La catégorie disparaît. Ses 2 morceaux restent dans ta musique.');
      await press('Supprimer');
      await screen.findByText('Ma musique');
      expect(isPlaying()).toBe(true);
    });
  });

  describe('correcting and deleting', () => {
    it('A-17 the same options in a list, in the search and in the player', async () => {
      addTrack('Jam', { artist: 'Ada' });
      addCategory('Sport');
      await open();
      const expectOptions = async () => {
        box('Sport');
        button('Nouvelle catégorie');
        button('Corriger');
        button('Supprimer');
        await press('Fermer');
      };
      await openAllTracks();
      await press('Options de Jam');
      await expectOptions();
      await press('Jam, Ada, 1 minute');
      await press('Jam, Ada');
      await press('Options du morceau');
      await expectOptions();
    });

    it('A-18 an empty title is refused, and everything typed is kept', async () => {
      addTrack('Jam', { artist: 'Ada', album: 'Nuit' });
      await open();
      await openAllTracks();
      await press('Options de Jam');
      await press('Corriger');
      await typeIn('Titre', '  ');
      await typeIn('Artiste', 'Zoé');
      await typeIn('Album', '');
      await press('Enregistrer');
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Un morceau a besoin d’un titre. Écris-en un.',
      );
      expect(screen.getByLabelText('Artiste')).toHaveDisplayValue('Zoé');
      await typeIn('Titre', 'Jam 2');
      await press('Enregistrer');
      await screen.findByRole('button', { name: 'Jam 2, Zoé, 1 minute' });
      await press('Retour');
      await fireEvent.press(screen.getByRole('tab', { name: 'Albums' }));
      button('Sans album, 1 morceau');
    });

    it('A-22 deleting the only track of the library from the player leads to the empty library', async () => {
      addTrack('Jam');
      const app = await open();
      await openAllTracks();
      await press('Jam, Inconnu, 1 minute');
      await press('Jam, Inconnu');
      await press('Options du morceau');
      await press('Supprimer');
      screen.getByText('Supprimer « Jam » ?');
      await press('Supprimer');
      await screen.findByText('Ajoute ta première musique');
      expect(app.getPathname()).toBe('/');
      expect(screen.queryByHintText('Ouvrir le lecteur')).toBeNull();
    });

    it('A-22 the sheet of the current track stays on this track when the next one starts', async () => {
      addTrack('a');
      addTrack('b');
      await open();
      await act(() => services.launcher.play({ type: 'all' }));
      await fireEvent.press(screen.getByHintText('Ouvrir le lecteur'));
      await press('Options du morceau');
      await press('Supprimer');
      await act(() => services.playback.next());
      screen.getByText('Supprimer « a » ?');
      await press('Supprimer');
      expect(library.tracks.listAll().map(({ title }) => title)).toEqual(['b']);
      expect(screen.getByRole('header', { name: 'b' })).toBeOnTheScreen();
    });

    it('A-21 the options of a track that disappears close by themselves', async () => {
      const id = addTrack('a');
      addTrack('b');
      await open();
      await openAllTracks();
      await press('Options de a');
      await act(() => services.trackEditor.remove(id));
      expect(screen.queryByRole('button', { name: 'Fermer' })).toBeNull();
      await press('Options de b');
      within(screen.getByText('Ranger dans').parent!);
      expect(screen.queryByText('Supprimer « b » ?')).toBeNull();
    });

    it('A-24 a track without its file offers to import it again, or to delete it', async () => {
      const id = addTrack('Jam', { artist: 'Ada' });
      library.tracks.setMissing([id], true);
      await open();
      await openAllTracks();
      expect(button('Tout lire')).toBeDisabled();
      button('Jam, Fichier absent, réimporte-le, 1 minute');
      await press('Options de Jam');
      button('Réimporter');
      button('Supprimer');
      expect(screen.queryByRole('button', { name: 'Corriger' })).toBeNull();
      pickedFiles = [library.sourceFile('a.wav', buildWavFile(8000))];
      await press('Réimporter');
      await screen.findByText('Import terminé');
    });
  });

  describe('double taps', () => {
    it('open each screen once', async () => {
      const id = addTrack('Jam', { artist: 'Ada' });
      addCategory('Sport', [id]);
      const app = await open();
      await act(() => services.launcher.play({ type: 'all' }));
      const expectOneStep = async (name: string | RegExp, address: string, from = '/') => {
        const element = button(name);
        await doubleTap(element);
        expect(app.getPathname()).toBe(address);
        await goBack();
        expect(app.getPathname()).toBe(from);
      };
      await expectOneStep('Chercher dans ma musique', '/search');
      await expectOneStep('Nouvelle catégorie', '/category/new');
      await expectOneStep('Tous les morceaux, 1 morceau', '/collection/all');
      await expectOneStep('Sport, 1 morceau', '/category/1');
      const nowPlaying = screen.getByHintText('Ouvrir le lecteur');
      await doubleTap(nowPlaying);
      await goBack();
      expect(app.getPathname()).toBe('/');

      await press('Sport, 1 morceau');
      await expectOneStep('Modifier', '/category/1/edit', '/category/1');
      await expectOneStep('Ajouter des morceaux', '/category/1/add', '/category/1');
      await expectOneStep('Jam, Ada', '/player', '/category/1');
      await press('Options de Jam');
      await expectOneStep('Corriger', '/track/1', '/category/1');
      // One step back, not two.
      await press('Modifier');
      await doubleTap(button('Retour'));
      expect(app.getPathname()).toBe('/category/1');
    });

    it('create a category once, and never say that its name is taken', async () => {
      addTrack('Jam');
      const app = await open();
      await press('Nouvelle catégorie');
      await typeIn('Nom', 'Sport');
      await doubleTap(button('Créer'));
      expect(library.library.listSection('category')).toHaveLength(1);
      expect(app.getPathname()).toBe('/category/1');
      expect(screen.queryByRole('alert')).toBeNull();
      await goBack();
      expect(app.getPathname()).toBe('/');
    });

    it('create a category from a track once, and come back to its options', async () => {
      addTrack('Jam');
      const app = await open();
      await openAllTracks();
      await press('Options de Jam');
      await doubleTap(button('Nouvelle catégorie'));
      await typeIn('Nom', 'Sport');
      await doubleTap(button('Créer'));
      expect(app.getPathname()).toBe('/collection/all');
      expect(box('Sport')).toBeChecked();
      expect(library.library.listSection('category')).toHaveLength(1);
    });

    it('delete one track, and correct it once', async () => {
      ['a', 'b', 'c'].forEach((title) => addTrack(title));
      const app = await open();
      await openAllTracks();
      await press('Lire en aléatoire');
      await press('Options de a');
      await press('Supprimer');
      await doubleTap(button('Supprimer'));
      expect(library.tracks.listAll().map(({ title }) => title)).toEqual(['b', 'c']);
      await press('Options de b');
      await press('Corriger');
      await typeIn('Titre', 'B');
      await doubleTap(button('Enregistrer'));
      expect(app.getPathname()).toBe('/collection/all');
      button('B, Inconnu, 1 minute');
    });

    it('a double tap on "Supprimer" in the options does not delete without the question', async () => {
      addTrack('a');
      await open();
      await openAllTracks();
      await press('Options de a');
      await doubleTap(button('Supprimer'));
      screen.getByText('Supprimer « a » ?');
      expect(library.library.countTracks()).toBe(1);
    });

    it('add tracks, empty and delete a category once', async () => {
      addTrack('a');
      addTrack('b');
      const sport = addCategory('Sport');
      const app = await open();
      await press('Sport, Aucun morceau');
      await fireEvent.press(screen.getAllByRole('button', { name: 'Ajouter des morceaux' })[0]!);
      await fireEvent.press(box('a, Inconnu, 1 minute'));
      await fireEvent.press(box('b, Inconnu, 1 minute'));
      await doubleTap(button('Ajouter 2 morceaux'));
      expect(app.getPathname()).toBe(`/category/${sport}`);
      expect(library.library.listSection('category')[0]!.trackCount).toBe(2);

      await press('Modifier');
      await press('Vider la catégorie');
      await doubleTap(button('Vider'));
      expect(app.getPathname()).toBe(`/category/${sport}`);
      screen.getByText('Cette catégorie est vide');

      await press('Modifier');
      await press('Supprimer la catégorie');
      await doubleTap(button('Supprimer'));
      expect(app.getPathname()).toBe('/');
      expect(library.library.listSection('category')).toEqual([]);
      expect(library.library.countTracks()).toBe(2);
    });

    it('on a screen that is leaving do nothing more', async () => {
      addTrack('Jam');
      addCategory('Sport');
      const app = await open();
      const tile = button('Sport, Aucun morceau');
      await doubleTap(tile);
      await tapAgain(tile);
      expect(app.getPathname()).toBe('/category/1');
      await goBack();
      expect(app.getPathname()).toBe('/');
      // And the tile works again afterwards.
      await press('Sport, Aucun morceau');
      expect(app.getPathname()).toBe('/category/1');
    });
  });
});
