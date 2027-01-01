import type { FileStore, TrackRepository } from '../domain/ports';
import { FOLDERS, planReconciliation } from '../domain/storage';

export type ReconciliationDependencies = { files: FileStore; tracks: TrackRepository };

/**
 * Repairs what a sudden stop or a restored backup can leave behind: half-copied files, files
 * without a row, rows without a file. Must not run during an import.
 */
export function reconcileLibrary({ files, tracks }: ReconciliationDependencies): void {
  files.prepareFolders();
  files.listPaths(FOLDERS.tmp).forEach(files.remove);

  const storedPaths = [FOLDERS.music, FOLDERS.artwork].flatMap(files.listPaths);
  const plan = planReconciliation(tracks.listFiles(), storedPaths);
  plan.orphanPaths.forEach(files.remove);
  tracks.setMissing(plan.lostTrackIds, true);
  tracks.setMissing(plan.recoveredTrackIds, false);
}
