import { detectAudioFormat, isCodecSupported } from '../domain/audioFormat';
import { findContentProblem, fitsInFreeSpace } from '../domain/importLimits';
import type {
  ImportOutcome,
  ImportProgress,
  ImportRejection,
  ImportReport,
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
  const { files, metadata, tracks, settings } = dependencies;
  const storage = createTrackStorage(dependencies);

  async function importFiles(
    pickedFiles: readonly PickedFile[],
    onProgress: (progress: ImportProgress) => void,
  ): Promise<ImportReport> {
    const outcomes: ImportOutcome[] = [];
    for (const { name, uri } of pickedFiles) {
      onProgress({ doneCount: outcomes.length, totalCount: pickedFiles.length });
      outcomes.push(toOutcome(name, await importFile(name, uri)));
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
    const sourceProblem = await findProblem(files, uri, settings.maxFileBytes());
    if (sourceProblem) return fail(sourceProblem);

    const copied = await copyToTmp(files, uri);
    if (!copied.ok) return copied;
    try {
      return await storeCopy({ tmpPath: copied.value, fileName });
    } finally {
      files.remove(copied.value);
    }
  }

  async function storeCopy(copy: Pick<CheckedCopy, 'tmpPath' | 'fileName'>): Promise<ImportResult> {
    const uri = files.toUri(copy.tmpPath);
    const content = await checkCopy(files, uri, settings.maxFileBytes());
    if (!content.ok) return content;

    const contentHash = await files.hash(copy.tmpPath);
    const knownTrack = tracks.findByHash(contentHash);
    if (knownTrack && !knownTrack.isMissing) {
      return fail({ code: 'DUPLICATE', existingTitle: knownTrack.title });
    }

    const details = await metadata.read(uri);
    if (!details) return fail({ code: 'DAMAGED' });
    if (!isCodecSupported(details.codec)) return fail({ code: 'UNSUPPORTED_CODEC' });

    await storage.store({ ...copy, ...content.value, contentHash }, details, knownTrack);
    return ok({ sizeBytes: content.value.sizeBytes });
  }

  return { importFiles };
}

function toOutcome(fileName: string, result: ImportResult): ImportOutcome {
  return result.ok
    ? { fileName, status: 'added', sizeBytes: result.value.sizeBytes }
    : { fileName, status: 'rejected', rejection: result.problem };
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
