import { detectAudioFormat } from './audioFormat';

export const DEFAULT_MAX_FILE_BYTES = 100_000_000;

/** What the user can choose from. */
export const MAX_FILE_BYTES_CHOICES = [50_000_000, 100_000_000, 200_000_000, 500_000_000] as const;

/** A phone that is completely full becomes unstable. */
export const FREE_SPACE_RESERVE_BYTES = 1_000_000_000;

/** What can be learnt from a file without copying it. `null` means the source does not say. */
export type FileInspection = {
  sizeBytes: number | null;
  header: Uint8Array | null;
};

export type ContentProblem =
  { code: 'UNSUPPORTED_FORMAT' } | { code: 'TOO_LARGE'; sizeBytes: number; limitBytes: number };

/** Checks only what is known: a file streamed by an online drive may hide its size or its start. */
export function findContentProblem(
  { sizeBytes, header }: FileInspection,
  limitBytes: number,
): ContentProblem | null {
  if (header && !detectAudioFormat(header)) return { code: 'UNSUPPORTED_FORMAT' };
  if (sizeBytes !== null && sizeBytes > limitBytes) {
    return { code: 'TOO_LARGE', sizeBytes, limitBytes };
  }
  return null;
}

export function fitsInFreeSpace(sizeBytes: number, freeBytes: number): boolean {
  return freeBytes - sizeBytes >= FREE_SPACE_RESERVE_BYTES;
}

export function parseMaxFileBytes(setting: string | null): number {
  const bytes = Number(setting);
  return Number.isSafeInteger(bytes) && bytes > 0 ? bytes : DEFAULT_MAX_FILE_BYTES;
}
