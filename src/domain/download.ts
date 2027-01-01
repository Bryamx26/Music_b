import type { CatalogProblem, CatalogTrack } from './catalog';
import type { ImportRejection } from './importReport';

export type DownloadProblem =
  | CatalogProblem
  | ImportRejection
  /** Cut on the way. */
  | { code: 'INTERRUPTED' }
  /** Its size or its MD5 is not the announced one. */
  | { code: 'INCOMPLETE' };

/** A download that is over has no state any more: its track is in the library. */
export type DownloadState =
  | { status: 'queued' }
  | { status: 'running'; receivedBytes: number }
  /** The catalogue has asked for some patience. Goes on by itself. */
  | { status: 'paused'; retryAfterMs: number }
  | { status: 'failed'; problem: DownloadProblem };

/** By `sourceId`. */
export type Downloads = Readonly<Record<string, DownloadState>>;

export const MAX_RUNNING_DOWNLOADS = 2;

export function isPending(state: DownloadState | undefined): boolean {
  return state !== undefined && state.status !== 'failed';
}

/** The same file would meet the same fate. */
const FINAL_PROBLEMS: readonly DownloadProblem['code'][] = [
  'DAMAGED',
  'UNSUPPORTED_CODEC',
  'UNSUPPORTED_FORMAT',
];

export function canBeRetried({ code }: DownloadProblem): boolean {
  return !FINAL_PROBLEMS.includes(code);
}

/** What is known about the tracks of an album, besides the catalogue. */
export type DownloadConditions = {
  isKnown: (sourceId: string) => boolean;
  isOnItsWay: (sourceId: string) => boolean;
  limitBytes: number;
};

/** The tracks that "download the album" concerns: neither there already, nor too large, nor on their way. */
export function tracksToDownload(
  tracks: readonly CatalogTrack[],
  { isKnown, isOnItsWay, limitBytes }: DownloadConditions,
): CatalogTrack[] {
  return tracks.filter(
    ({ sourceId, sizeBytes }) =>
      !isKnown(sourceId) && !isOnItsWay(sourceId) && sizeBytes <= limitBytes,
  );
}

export function totalBytes(tracks: readonly Pick<CatalogTrack, 'sizeBytes'>[]): number {
  return tracks.reduce((total, { sizeBytes }) => total + sizeBytes, 0);
}
