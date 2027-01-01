import type { FileStore } from '../domain/ports';

/** Keeps the promises made to the downloads: the space that they need is not free any more. */
export type SpaceLedger = {
  /** Free space of the phone, less what the downloads still have to receive. */
  availableBytes(): number;
  /** Replaces what this download has asked for. What it has already received takes real space. */
  promise(sourceId: string, missingBytes: number): void;
  release(sourceId: string): void;
};

export function createSpaceLedger(files: FileStore): SpaceLedger {
  const promisedBytes = new Map<string, number>();
  return {
    availableBytes: () =>
      [...promisedBytes.values()].reduce((left, bytes) => left - bytes, files.freeBytes()),
    promise: (sourceId, missingBytes) => promisedBytes.set(sourceId, missingBytes),
    release: (sourceId) => promisedBytes.delete(sourceId),
  };
}
