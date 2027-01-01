import type { AudioFormat } from './audioFormat';
import type { TrackFilesRow } from './track';

/** Folders of the app, inside its private document folder. */
export const FOLDERS = { tmp: 'tmp', music: 'music', artwork: 'artwork' } as const;
export type Folder = (typeof FOLDERS)[keyof typeof FOLDERS];

export type ArtworkExtension = 'jpg' | 'png' | 'webp';

/** Names come from the content hash, so a received file name can never choose a path. */
export function musicPath(contentHash: string, format: AudioFormat): string {
  return `${FOLDERS.music}/${contentHash}.${format}`;
}

export function artworkPath(contentHash: string, extension: ArtworkExtension): string {
  return `${FOLDERS.artwork}/${contentHash}.${extension}`;
}

export type ReconciliationPlan = {
  orphanPaths: string[];
  lostTrackIds: number[];
  recoveredTrackIds: number[];
};

/** Compares the files on disk with the rows of the database. A row is never deleted. */
export function planReconciliation(
  rows: readonly TrackFilesRow[],
  storedPaths: readonly string[],
): ReconciliationPlan {
  const stored = new Set(storedPaths);
  const referenced = new Set(rows.flatMap(({ filePath, artworkPath }) => [filePath, artworkPath]));
  const idsWhere = (matches: (row: TrackFilesRow) => boolean) =>
    rows.filter(matches).map(({ id }) => id);

  return {
    orphanPaths: storedPaths.filter((path) => !referenced.has(path)),
    lostTrackIds: idsWhere((row) => !row.isMissing && !stored.has(row.filePath)),
    recoveredTrackIds: idsWhere((row) => row.isMissing && stored.has(row.filePath)),
  };
}
