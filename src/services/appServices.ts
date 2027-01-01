import { documentFilePicker } from '../adapters/documentFilePicker';
import { createExpoAudioPlayer } from '../adapters/expoAudioPlayer';
import { createExpoFileStore } from '../adapters/expoFileStore';
import { musicMetadataReader } from '../adapters/musicMetadataReader';
import { systemClock } from '../adapters/systemClock';
import { openExpoDatabase } from '../data/expoDatabase';
import { prepareDatabase } from '../data/migrations';
import { createSettingRepository } from '../data/settingRepository';
import { createTrackRepository } from '../data/trackRepository';
import type { TrackRepository } from '../domain/ports';
import { createImportController, type ImportController } from './importController';
import { createImportService } from './importService';
import { createPlaybackController, type PlaybackController } from './playbackController';
import { reconcileLibrary } from './reconciliationService';
import { createSettingsController, type SettingsController } from './settingsController';

/** Everything the screens can use. */
export type AppServices = {
  library: Pick<TrackRepository, 'listAll' | 'subscribe'>;
  imports: ImportController;
  playback: PlaybackController;
  settings: SettingsController;
};

let openedServices: Promise<AppServices> | null = null;

/** Opens the library. Later calls get the same services: two players would fight for the sound. */
export function openAppServices(): Promise<AppServices> {
  openedServices ??= assembleServices().catch((error: unknown) => {
    openedServices = null;
    throw error;
  });
  return openedServices;
}

/** The only place that chooses the real adapters. */
async function assembleServices(): Promise<AppServices> {
  const database = openExpoDatabase();
  prepareDatabase(database);
  const tracks = createTrackRepository(database);
  const settings = createSettingRepository(database);
  const files = createExpoFileStore();
  reconcileLibrary({ files, tracks });

  const importService = createImportService({
    files,
    tracks,
    settings,
    metadata: musicMetadataReader,
    clock: systemClock,
  });
  return {
    library: tracks,
    imports: createImportController(documentFilePicker, importService),
    playback: createPlaybackController(await createExpoAudioPlayer(), files, settings),
    settings: createSettingsController(settings),
  };
}
