import { detectAudioFormat } from '../domain/audioFormat';
import { findContentProblem, fitsInFreeSpace } from '../domain/importLimits';
import type {
  ImportOutcome,
  ImportProgress,
  ImportRejection,
  ImportReport,
  ImportTimings,
  PickedFile,
} from '../domain/importReport';
import type { FileStore, MetadataReader, SettingRepository } from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import {
  createTrackStorage,
  type CheckedCopy,
  type TrackStorageDependencies,
} from './trackStorage';

export type ImportDependencies = TrackStorageDependencies & {
  metadata: MetadataReader;
  settings: SettingRepository;
};

export type ImportService = {
  /** Imports the files one after the other. A failure concerns its own file only. */
  importFiles(
    files: readonly PickedFile[],
    onProgress: (progress: ImportProgress) => void,
  ): Promise<ImportReport>;
};

type ImportResult = Result<{ sizeBytes: number }, ImportRejection>;

export function createImportService(dependencies: ImportDependencies): ImportService {
  const { files, metadata, tracks, settings, clock } = dependencies;
  const storage = createTrackStorage(dependencies);

  async function importFiles(
    pickedFiles: readonly PickedFile[],
    onProgress: (progress: ImportProgress) => void,
  ): Promise<ImportReport> {
    const outcomes: ImportOutcome[] = [];
    for (const file of pickedFiles) {
      onProgress({ doneCount: outcomes.length, totalCount: pickedFiles.length });
      outcomes.push(await importFile(file));
    }
    return { outcomes };
  }

  async function importFile(file: PickedFile): Promise<ImportOutcome> {
    const timings: ImportTimings = { hashMs: null, metadataMs: null };
    const result = await copyAndStore(file, timings).catch(() =>
      fail<ImportRejection>({ code: 'UNEXPECTED' }),
    );
    return {
      fileName: file.name,
      timings,
      ...(result.ok
        ? { status: 'added', sizeBytes: result.value.sizeBytes }
        : { status: 'rejected', rejection: result.problem }),
    };
  }

  async function copyAndStore(file: PickedFile, timings: ImportTimings): Promise<ImportResult> {
    const sourceProblem = await findProblem(files, file.uri, settings.maxFileBytes());
    if (sourceProblem) return fail(sourceProblem);

    const copied = await copyToTmp(files, file.uri);
    if (!copied.ok) return copied;
    try {
      return await storeCopy({ tmpPath: copied.value, fileName: file.name }, timings);
    } finally {
      files.remove(copied.value);
    }
  }

  async function storeCopy(
    copy: Pick<CheckedCopy, 'tmpPath' | 'fileName'>,
    timings: ImportTimings,
  ): Promise<ImportResult> {
    const uri = files.toUri(copy.tmpPath);
    const content = await checkCopy(files, uri, settings.maxFileBytes());
    if (!content.ok) return content;

    const contentHash = await measure('hashMs', timings, () => files.hash(copy.tmpPath));
    const knownTrack = tracks.findByHash(contentHash);
    if (knownTrack && !knownTrack.isMissing) {
      return fail({ code: 'DUPLICATE', existingTitle: knownTrack.title });
    }

    const details = await measure('metadataMs', timings, () => metadata.read(uri));
    if (!details) return fail({ code: 'DAMAGED' });

    await storage.store({ ...copy, ...content.value, contentHash }, details, knownTrack);
    return ok({ sizeBytes: content.value.sizeBytes });
  }

  async function measure<Value>(
    step: keyof ImportTimings,
    timings: ImportTimings,
    work: () => Promise<Value>,
  ): Promise<Value> {
    const startedAt = clock.elapsed();
    const value = await work();
    timings[step] = clock.elapsed() - startedAt;
    return value;
  }

  return { importFiles };
}

async function findProblem(
  files: FileStore,
  uri: string,
  limitBytes: number,
): Promise<ImportRejection | null> {
  const inspection = await files.inspect(uri);
  const problem = findContentProblem(inspection, limitBytes);
  if (problem) return problem;
  return fitsInFreeSpace(inspection.sizeBytes ?? 0, files.freeBytes())
    ? null
    : { code: 'NO_SPACE' };
}

async function copyToTmp(files: FileStore, uri: string): Promise<Result<string, ImportRejection>> {
  try {
    return ok(await files.copyToTmp(uri));
  } catch {
    return fail({ code: 'COPY_FAILED' });
  }
}

/** The source may have hidden its size or its content: only the copy can be trusted. */
async function checkCopy(
  files: FileStore,
  uri: string,
  limitBytes: number,
): Promise<Result<Pick<CheckedCopy, 'format' | 'sizeBytes'>, ImportRejection>> {
  const inspection = await files.inspect(uri);
  const problem = findContentProblem(inspection, limitBytes);
  if (problem) return fail(problem);

  const { sizeBytes, header } = inspection;
  const format = header && detectAudioFormat(header);
  if (!format || !sizeBytes) return fail({ code: 'COPY_FAILED' });
  return fitsInFreeSpace(0, files.freeBytes())
    ? ok({ format, sizeBytes })
    : fail({ code: 'NO_SPACE' });
}
