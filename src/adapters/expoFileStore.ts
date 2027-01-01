import { Directory, File, FileMode, Paths, type FileHandle } from 'expo-file-system';

import { HEADER_BYTE_COUNT } from '../domain/audioFormat';
import type { FileInspection } from '../domain/importLimits';
import type { FileStore } from '../domain/ports';
import { FOLDERS } from '../domain/storage';

export function createExpoFileStore(): FileStore {
  const rootUri = Paths.document.uri.replace(/\/*$/, '/');
  let tmpCount = 0;

  function newTmpPath(): string {
    tmpCount += 1;
    return `${FOLDERS.tmp}/${Date.now()}-${tmpCount}`;
  }

  return {
    prepareFolders() {
      for (const folder of Object.values(FOLDERS)) {
        folderAt(folder).create({ intermediates: true, idempotent: true });
      }
    },

    freeBytes: () => Paths.availableDiskSpace,

    totalBytes: () => Paths.totalDiskSpace,

    newTmpPath,

    inspect,

    async copyToTmp(sourceUri) {
      const path = newTmpPath();
      try {
        await new File(sourceUri).copy(fileAt(path));
        return path;
      } catch (error) {
        remove(path);
        throw error;
      }
    },

    hash: (path) => fileAt(path).digest('MD5'),

    move: (fromPath, toPath) => fileAt(fromPath).move(fileAt(toPath), { overwrite: true }),

    write: (path, bytes) => fileAt(path).write(bytes),

    read: (path) => fileAt(path).bytes(),

    remove,

    exists: (path) => fileAt(path).exists,

    listPaths: (folder) =>
      folderAt(folder)
        .list()
        .map(({ name }) => `${folder}/${name}`),

    // Called for each track of a queue: building a native `File` each time would be slow.
    toUri: (path) => rootUri + path,
  };
}

function folderAt(folder: string): Directory {
  return new Directory(Paths.document, folder);
}

function fileAt(path: string): File {
  return new File(Paths.document, path);
}

function remove(path: string): void {
  const file = fileAt(path);
  if (file.exists) file.delete();
}

async function inspect(uri: string): Promise<FileInspection> {
  const file = new File(uri);
  const handle = openForReading(file);
  if (!handle) return { sizeBytes: knownSize(file.size), header: null };
  try {
    return {
      sizeBytes: knownSize(handle.size) ?? knownSize(file.size),
      header: await readHeader(handle),
    };
  } finally {
    handle.close();
  }
}

/** Some apps, such as online drives, only stream their files: no random access, no size. */
function openForReading(file: File): FileHandle | null {
  try {
    return file.open(FileMode.ReadOnly);
  } catch {
    return null;
  }
}

async function readHeader(handle: FileHandle): Promise<Uint8Array | null> {
  try {
    return await handle.readBytes(HEADER_BYTE_COUNT);
  } catch {
    return null;
  }
}

/** Android reports 0 when the source does not know its size. */
function knownSize(sizeBytes: number | null): number | null {
  return sizeBytes || null;
}
