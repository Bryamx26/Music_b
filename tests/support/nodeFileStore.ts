import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { HEADER_BYTE_COUNT } from '@/domain/audioFormat';
import type { FileStore } from '@/domain/ports';
import { FOLDERS } from '@/domain/storage';

import { openNodeFileHandle } from './nodeFileHandle';

export type NodeFileStore = FileStore & { setFreeBytes(bytes: number): void };

/** The files of the app, in a folder of the computer. */
export function createNodeFileStore(root: string): NodeFileStore {
  const absolute = (path: string) => join(root, path);
  let freeBytes = 50_000_000_000;
  let tmpCount = 0;

  function newTmpPath() {
    tmpCount += 1;
    return `${FOLDERS.tmp}/copy-${tmpCount}`;
  }

  return {
    setFreeBytes(bytes) {
      freeBytes = bytes;
    },
    prepareFolders: () =>
      Object.values(FOLDERS).forEach((folder) => mkdirSync(absolute(folder), { recursive: true })),
    freeBytes: () => freeBytes,
    totalBytes: () => 128_000_000_000,
    newTmpPath,
    async inspect(uri) {
      const handle = openNodeFileHandle(fileURLToPath(uri));
      const header = await handle.readBytes(HEADER_BYTE_COUNT);
      handle.close();
      return { sizeBytes: handle.size, header };
    },
    async copyToTmp(sourceUri) {
      const path = newTmpPath();
      copyFileSync(fileURLToPath(sourceUri), absolute(path));
      return path;
    },
    hash: async (path) =>
      createHash('md5')
        .update(readFileSync(absolute(path)))
        .digest('hex'),
    move: async (fromPath, toPath) => renameSync(absolute(fromPath), absolute(toPath)),
    write: async (path, bytes) => writeFileSync(absolute(path), bytes),
    read: async (path) => readFileSync(absolute(path)),
    remove: (path) => rmSync(absolute(path), { force: true }),
    exists: (path) => existsSync(absolute(path)),
    listPaths: (folder) =>
      existsSync(absolute(folder))
        ? readdirSync(absolute(folder)).map((name) => `${folder}/${name}`)
        : [],
    toUri: (path) => pathToFileURL(absolute(path)).href,
  };
}
