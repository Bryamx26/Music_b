import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

import type { ReadableHandle } from '@/adapters/fileHandleTokenizer';

export type NodeFileHandle = ReadableHandle & { bytesRead: number; close(): void };

/** Behaves like the `FileHandle` of expo-file-system, on a file of the computer. */
export function openNodeFileHandle(path: string): NodeFileHandle {
  const descriptor = openSync(path, 'r');
  return {
    offset: 0,
    size: fstatSync(descriptor).size,
    bytesRead: 0,
    async readBytes(length) {
      const buffer = new Uint8Array(length);
      const count = readSync(descriptor, buffer, 0, length, this.offset);
      this.offset = (this.offset ?? 0) + count;
      this.bytesRead += count;
      return buffer.slice(0, count);
    },
    close: () => closeSync(descriptor),
  };
}
