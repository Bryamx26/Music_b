import { APP_VERSION, USER_AGENT } from '../adapters/appIdentity';
import { createArchiveCatalog } from '../adapters/archiveCatalog';
import { documentFilePicker } from '../adapters/documentFilePicker';
import { createExpoAudioPlayer } from '../adapters/expoAudioPlayer';
import { createExpoFileDownloader } from '../adapters/expoFileDownloader';
import { createExpoFileStore } from '../adapters/expoFileStore';
import { createExpoHttpClient } from '../adapters/expoHttpClient';
import { musicMetadataReader } from '../adapters/musicMetadataReader';
import { systemClock } from '../adapters/systemClock';
import { systemTimer } from '../adapters/systemTimer';
import { createCategoryRepository } from '../data/categoryRepository';
import { openExpoDatabase } from '../data/expoDatabase';
import { createLibraryReader } from '../data/libraryReader';
import { prepareDatabase } from '../data/migrations';
import { createSettingRepository } from '../data/settingRepository';
import { createTrackRepository } from '../data/trackRepository';
import { createServices, type AppServices } from './createServices';
import { reconcileLibrary } from './reconciliationService';

export type { AppServices } from './createServices';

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
  const files = createExpoFileStore();
  reconcileLibrary({ files, tracks });

  return createServices({
    library: createLibraryReader(database),
    tracks,
    categories: createCategoryRepository(database),
    settings: createSettingRepository(database),
    files,
    metadata: musicMetadataReader,
    clock: systemClock,
    timer: systemTimer,
    picker: documentFilePicker,
    player: await createExpoAudioPlayer(),
    catalog: createArchiveCatalog({
      http: createExpoHttpClient(USER_AGENT),
      timer: systemTimer,
      clock: systemClock,
      userAgent: USER_AGENT,
    }),
    downloader: createExpoFileDownloader(USER_AGENT, systemTimer),
    appVersion: APP_VERSION,
  });
}
