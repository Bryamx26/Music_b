import type {
  AudioPlayer,
  Catalog,
  CategoryRepository,
  FileDownloader,
  FilePicker,
  LibraryReader,
  Timer,
  TrackRepository,
  Unsubscribe,
} from '../domain/ports';
import { createCatalogAlbumLoader, type CatalogAlbumLoader } from './catalogAlbumLoader';
import { createCatalogSearch, type CatalogSearch } from './catalogSearch';
import { createCategoryEditor, type CategoryEditor } from './categoryEditor';
import { createDownloadQueue, type DownloadQueue } from './downloadQueue';
import { createImportController, type ImportController } from './importController';
import { createImportService, type ImportDependencies } from './importService';
import { createListLauncher, type ListLauncher } from './listLauncher';
import { createPlaybackController, type PlaybackController } from './playbackController';
import { createSettingsController, type SettingsController } from './settingsController';
import { createSpaceLedger } from './spaceLedger';
import { createTrackDownloader } from './trackDownloader';
import { createTrackEditor, type TrackEditor } from './trackEditor';
import { createTrackStorage } from './trackStorage';

/** Tells when what has been read is out of date. */
export type LibraryChanges = {
  /** Number of changes of the tracks and of the categories since the app has started. */
  version(): number;
  /** Called after each change. */
  subscribe(listener: () => void): Unsubscribe;
};

/** Albums on the network. What they hold is downloaded with `downloads`. */
export type CatalogBrowser = Pick<Catalog, 'cover' | 'pageUrl'> & {
  createSearch(): CatalogSearch;
  createAlbumLoader(albumId: string): CatalogAlbumLoader;
};

export type PhoneSpace = { freeBytes: number; totalBytes: number; musicBytes: number };

/** Everything the screens can use. */
export type AppServices = {
  library: LibraryReader & LibraryChanges;
  launcher: ListLauncher;
  trackEditor: TrackEditor;
  categoryEditor: CategoryEditor;
  imports: ImportController;
  playback: PlaybackController;
  settings: SettingsController;
  catalog: CatalogBrowser;
  downloads: DownloadQueue;
  measureSpace(): PhoneSpace;
  appVersion: string;
};

export type ServiceDependencies = ImportDependencies & {
  library: LibraryReader;
  categories: CategoryRepository;
  catalog: Catalog;
  downloader: FileDownloader;
  timer: Timer;
  appVersion: string;
  picker: FilePicker;
  player: AudioPlayer;
};

export function createServices(dependencies: ServiceDependencies): AppServices {
  const { library, tracks, categories, files, settings, player } = dependencies;
  const { catalog, appVersion } = dependencies;
  const playback = createPlaybackController(player, files, settings);
  return {
    library: { ...library, ...watchChanges(tracks, categories) },
    launcher: createListLauncher(library, playback),
    trackEditor: createTrackEditor({ ...dependencies, playback }),
    categoryEditor: createCategoryEditor({ ...dependencies, playback }),
    ...createArrivals(dependencies),
    playback,
    settings: createSettingsController(settings),
    catalog: {
      cover: catalog.cover,
      pageUrl: catalog.pageUrl,
      createSearch: () => createCatalogSearch(dependencies),
      createAlbumLoader: (albumId) => createCatalogAlbumLoader(dependencies, albumId),
    },
    measureSpace: () => ({
      freeBytes: files.freeBytes(),
      totalBytes: files.totalBytes(),
      musicBytes: library.musicBytes(),
    }),
    appVersion,
  };
}

/** Imports and downloads share the way into the library, and the free space of the phone. */
function createArrivals(
  dependencies: ServiceDependencies,
): Pick<AppServices, 'imports' | 'downloads'> {
  const shared = { ...dependencies, space: createSpaceLedger(dependencies.files) };
  const storage = createTrackStorage(shared);
  const trackDownloader = createTrackDownloader({ ...shared, storage });
  return {
    imports: createImportController(dependencies.picker, createImportService(shared, storage)),
    downloads: createDownloadQueue({ ...shared, trackDownloader }),
  };
}

function watchChanges(...repositories: Pick<TrackRepository, 'subscribe'>[]): LibraryChanges {
  const listeners = new Set<() => void>();
  let version = 0;
  const recordChange = () => {
    version += 1;
    listeners.forEach((listener) => listener());
  };
  repositories.forEach(({ subscribe }) => subscribe(recordChange));
  return {
    version: () => version,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
