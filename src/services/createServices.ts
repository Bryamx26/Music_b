import type {
  AudioPlayer,
  CategoryRepository,
  FilePicker,
  LibraryReader,
  TrackRepository,
  Unsubscribe,
} from '../domain/ports';
import { createCategoryEditor, type CategoryEditor } from './categoryEditor';
import { createImportController, type ImportController } from './importController';
import { createImportService, type ImportDependencies } from './importService';
import { createListLauncher, type ListLauncher } from './listLauncher';
import { createPlaybackController, type PlaybackController } from './playbackController';
import { createSettingsController, type SettingsController } from './settingsController';
import { createTrackEditor, type TrackEditor } from './trackEditor';

/** Tells when what has been read is out of date. */
export type LibraryChanges = {
  /** Number of changes of the tracks and of the categories since the app has started. */
  version(): number;
  /** Called after each change. */
  subscribe(listener: () => void): Unsubscribe;
};

/** Everything the screens can use. */
export type AppServices = {
  library: LibraryReader & LibraryChanges;
  launcher: ListLauncher;
  trackEditor: TrackEditor;
  categoryEditor: CategoryEditor;
  imports: ImportController;
  playback: PlaybackController;
  settings: SettingsController;
};

export type ServiceDependencies = ImportDependencies & {
  library: LibraryReader;
  categories: CategoryRepository;
  picker: FilePicker;
  player: AudioPlayer;
};

export function createServices(dependencies: ServiceDependencies): AppServices {
  const { library, tracks, categories, files, settings, picker, player } = dependencies;
  const playback = createPlaybackController(player, files, settings);
  return {
    library: { ...library, ...watchChanges(tracks, categories) },
    launcher: createListLauncher(library, playback),
    trackEditor: createTrackEditor({ ...dependencies, playback }),
    categoryEditor: createCategoryEditor({ ...dependencies, playback }),
    imports: createImportController(picker, createImportService(dependencies)),
    playback,
    settings: createSettingsController(settings),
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
