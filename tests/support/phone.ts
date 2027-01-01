import { mkdirSync, mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { createCategoryRepository } from '@/data/categoryRepository';
import { createLibraryReader } from '@/data/libraryReader';
import { prepareDatabase } from '@/data/migrations';
import { createSettingRepository } from '@/data/settingRepository';
import { createTrackRepository } from '@/data/trackRepository';
import type { PickedFile } from '@/domain/importReport';
import type { FileStore } from '@/domain/ports';
import { createImportService } from '@/services/importService';
import { reconcileLibrary } from '@/services/reconciliationService';

import { createFakeNetwork } from './fakeArchive';
import { openNodeDatabase } from './nodeDatabase';
import { createNodeFileStore } from './nodeFileStore';
import { nodeMetadataReader } from './testLibrary';
import { buildWavHeader } from './wav';

const WAV_HEADER_BYTES = 44;

export type RunningApp = ReturnType<Phone['openApp']>;
export type Phone = ReturnType<typeof createPhone>;

/**
 * A phone whose app can be killed and opened again: the database and the files stay on the disk
 * between two runs, and nothing is cleaned when the app dies.
 */
export function createPhone() {
  const root = mkdtempSync(join(tmpdir(), 'phone-'));
  const downloads = join(root, 'downloads');
  mkdirSync(downloads);
  let fileCount = 0;

  /** The name comes from the picker, the path does not: some names are not valid paths. */
  function pickedFile(name: string, write: (path: string) => void): PickedFile {
    fileCount += 1;
    const path = join(downloads, String(fileCount));
    write(path);
    return { name, uri: pathToFileURL(path).href };
  }

  return {
    sourceFile: (name: string, content: Uint8Array) =>
      pickedFile(name, (path) => writeFileSync(path, content)),

    /** A WAV file of exactly this size, without writing its silence. */
    wavOfSize: (name: string, sizeBytes: number) =>
      pickedFile(name, (path) => {
        writeFileSync(path, buildWavHeader(sizeBytes - WAV_HEADER_BYTES));
        truncateSync(path, sizeBytes);
      }),

    /** The same steps, in the same order, as src/services/appServices.ts. */
    openApp(change: (files: FileStore) => Partial<FileStore> = () => ({})) {
      const database = openNodeDatabase(join(root, 'library.db'));
      prepareDatabase(database);
      const nodeFiles = createNodeFileStore(join(root, 'app'));
      const files = { ...nodeFiles, ...change(nodeFiles) };
      const tracks = createTrackRepository(database);
      reconcileLibrary({ files, tracks });
      const clock = { now: () => 1_800_000_000_000 };
      const { archive, ...network } = createFakeNetwork(files, clock);
      const dependencies = {
        ...network,
        files,
        library: createLibraryReader(database),
        tracks,
        categories: createCategoryRepository(database),
        settings: createSettingRepository(database),
        metadata: nodeMetadataReader,
        clock,
      };
      const importService = createImportService(dependencies);
      return {
        ...dependencies,
        database,
        archive,
        importFiles: (...picked: PickedFile[]) =>
          importService.importFiles(picked, () => undefined),
        kill: () => database.close(),
      };
    },

    remove: () => rmSync(root, { recursive: true }),
  };
}

/** A step that the process never comes back from, because Android has killed it. */
export function never<Value>(): Promise<Value> {
  return new Promise(() => undefined);
}
