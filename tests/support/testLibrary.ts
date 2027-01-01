import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { readMetadata } from '@/adapters/musicMetadataReader';
import { createCategoryRepository } from '@/data/categoryRepository';
import { createLibraryReader } from '@/data/libraryReader';
import { prepareDatabase } from '@/data/migrations';
import { createSettingRepository } from '@/data/settingRepository';
import { createTrackRepository } from '@/data/trackRepository';
import type { PickedFile } from '@/domain/importReport';
import type { MetadataReader } from '@/domain/ports';
import type { ServiceDependencies } from '@/services/createServices';
import { createImportService } from '@/services/importService';

import { createFakeNetwork } from './fakeArchive';
import { openNodeDatabase } from './nodeDatabase';
import { openNodeFileHandle } from './nodeFileHandle';
import { createNodeFileStore } from './nodeFileStore';

const FIXTURES = join(__dirname, '../fixtures');

export const nodeMetadataReader: MetadataReader = {
  async read(uri) {
    const handle = openNodeFileHandle(fileURLToPath(uri));
    try {
      return await readMetadata(handle);
    } catch {
      return null;
    } finally {
      handle.close();
    }
  },
};

export type TestLibrary = ReturnType<typeof createTestLibrary>;

/** A whole library on the computer: real SQLite, real files, real reading of the metadata. */
export function createTestLibrary() {
  const root = mkdtempSync(join(tmpdir(), 'library-'));
  const sources = join(root, 'sources');
  mkdirSync(sources);

  const database = openNodeDatabase();
  prepareDatabase(database);
  const files = createNodeFileStore(join(root, 'app'));
  files.prepareFolders();
  const clock = { now: () => 1_800_000_000_000 };
  const { archive, ...network } = createFakeNetwork(files, clock);
  const dependencies = {
    ...network,
    files,
    library: createLibraryReader(database),
    tracks: createTrackRepository(database),
    categories: createCategoryRepository(database),
    settings: createSettingRepository(database),
    metadata: nodeMetadataReader,
    clock,
  } satisfies Omit<ServiceDependencies, 'picker' | 'player'>;

  return {
    ...dependencies,
    database,
    archive,
    importService: createImportService(dependencies),
    /** A file of the phone, as given by the Android picker. */
    sourceFile(name: string, content: Uint8Array): PickedFile {
      const path = join(sources, encodeURIComponent(name));
      writeFileSync(path, content);
      return { name, uri: pathToFileURL(path).href };
    },
    remove() {
      database.close();
      rmSync(root, { recursive: true });
    },
  };
}

export function fixture(name: string): PickedFile {
  return { name, uri: pathToFileURL(join(FIXTURES, name)).href };
}
