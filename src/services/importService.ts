import { findContentProblem, fitsInFreeSpace } from '../domain/importLimits';
import type {
  ImportOutcome,
  ImportProgress,
  ImportRejection,
  ImportReport,
  PickedFile,
} from '../domain/importReport';
import type { FileStore, SettingRepository } from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import { createSpaceLedger } from './spaceLedger';
import {
  createTrackStorage,
  type StoredTrack,
  type TrackStorage,
  type TrackStorageDependencies,
} from './trackStorage';
import { createTurns } from './turns';

export type ImportDependencies = TrackStorageDependencies & {
  settings: SettingRepository;
};

export type ImportService = {
  /**
   * Imports the files one after the other, once the imports already asked for are over. A failure
   * concerns its own file only, except a phone that is full: the files that remain are left aside.
   */
  importFiles(
    files: readonly PickedFile[],
    onProgress: (progress: ImportProgress) => void,
  ): Promise<ImportReport>;
};

type ImportResult = Result<StoredTrack, ImportRejection>;

export function createImportService(
  dependencies: ImportDependencies,
  storage: TrackStorage = createTrackStorage(dependencies),
): ImportService {
  const { files, settings, space = createSpaceLedger(files) } = dependencies;
  /** Two imports at once could both miss that they hold the same file. */
  const takeTurn = createTurns();

  async function importOneByOne(
    pickedFiles: readonly PickedFile[],
    onProgress: (progress: ImportProgress) => void,
  ): Promise<ImportReport> {
    const outcomes: ImportOutcome[] = [];
    let isPhoneFull = false;
    for (const { name, uri } of pickedFiles) {
      onProgress({ doneCount: outcomes.length, totalCount: pickedFiles.length });
      const result: ImportResult = isPhoneFull
        ? fail({ code: 'NO_SPACE' })
        : await importFile(name, uri);
      isPhoneFull = !result.ok && result.problem.code === 'NO_SPACE';
      outcomes.push(toOutcome(name, result));
    }
    return { outcomes };
  }

  async function importFile(fileName: string, uri: string): Promise<ImportResult> {
    try {
      return await copyAndStore(fileName, uri);
    } catch {
      return fail({ code: 'UNEXPECTED' });
    }
  }

  async function copyAndStore(fileName: string, uri: string): Promise<ImportResult> {
    const inspection = await files.inspect(uri);
    const sourceProblem = findContentProblem(inspection, settings.maxFileBytes());
    if (sourceProblem) return fail(sourceProblem);
    if (!fitsInFreeSpace(inspection.sizeBytes ?? 0, space.availableBytes())) {
      return fail({ code: 'NO_SPACE' });
    }

    const copied = await copyToTmp(files, uri);
    if (!copied.ok) return copied;
    try {
      const tmpPath = copied.value;
      return await storage.store({ tmpPath, fileName, maxBytes: settings.maxFileBytes() });
    } finally {
      files.remove(copied.value);
    }
  }

  return {
    importFiles: (pickedFiles, onProgress) =>
      takeTurn(() => importOneByOne(pickedFiles, onProgress)),
  };
}

function toOutcome(fileName: string, result: ImportResult): ImportOutcome {
  return result.ok
    ? { fileName, status: 'added', ...result.value }
    : { fileName, status: 'rejected', rejection: result.problem };
}

async function copyToTmp(files: FileStore, uri: string): Promise<Result<string, ImportRejection>> {
  try {
    return ok(await files.copyToTmp(uri));
  } catch {
    return fail({ code: 'COPY_FAILED' });
  }
}
