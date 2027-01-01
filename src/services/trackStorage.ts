import type { AudioFormat } from '../domain/audioFormat';
import type { Artwork, AudioMetadata, Clock, FileStore, TrackRepository } from '../domain/ports';
import { artworkPath, musicPath } from '../domain/storage';
import { cleanTag, removeExtension } from '../domain/text';
import type { KnownTrack, TrackFiles } from '../domain/track';

/** A complete copy in `tmp/`, whose content has been checked. */
export type CheckedCopy = {
  tmpPath: string;
  fileName: string;
  format: AudioFormat;
  sizeBytes: number;
  contentHash: string;
};

export type TrackStorage = {
  /** Moves the copy into the library, then writes its row. Leaves nothing behind when it fails. */
  store(copy: CheckedCopy, metadata: AudioMetadata, missingTrack: KnownTrack | null): Promise<void>;
};

export type TrackStorageDependencies = {
  files: FileStore;
  tracks: TrackRepository;
  clock: Clock;
};

export function createTrackStorage(dependencies: TrackStorageDependencies): TrackStorage {
  const { files, tracks, clock } = dependencies;

  async function store(
    copy: CheckedCopy,
    metadata: AudioMetadata,
    missingTrack: KnownTrack | null,
  ): Promise<void> {
    const { artwork } = metadata;
    const trackFiles: TrackFiles = {
      filePath: musicPath(copy.contentHash, copy.format),
      artworkPath: artwork && artworkPath(copy.contentHash, artwork.extension),
    };
    try {
      await writeFiles(copy, artwork, trackFiles);
      if (missingTrack) tracks.revive(missingTrack.id, trackFiles);
      else insertTrack(copy, metadata, trackFiles);
    } catch (error) {
      removeFiles(trackFiles);
      throw error;
    }
  }

  async function writeFiles(copy: CheckedCopy, artwork: Artwork | null, target: TrackFiles) {
    if (artwork && target.artworkPath) await files.write(target.artworkPath, artwork.bytes);
    await files.move(copy.tmpPath, target.filePath);
  }

  function removeFiles(trackFiles: TrackFiles) {
    files.remove(trackFiles.filePath);
    if (trackFiles.artworkPath) files.remove(trackFiles.artworkPath);
  }

  function insertTrack(copy: CheckedCopy, metadata: AudioMetadata, trackFiles: TrackFiles): void {
    const { artwork, title, ...tags } = metadata;
    tracks.insert({
      ...tags,
      ...trackFiles,
      title: title ?? titleFromFileName(copy.fileName),
      format: copy.format,
      sizeBytes: copy.sizeBytes,
      contentHash: copy.contentHash,
      addedAt: clock.now(),
    });
  }

  return { store };
}

function titleFromFileName(fileName: string): string {
  return cleanTag(removeExtension(fileName)) ?? cleanTag(fileName) ?? '?';
}
