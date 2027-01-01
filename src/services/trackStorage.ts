import type { AudioFormat } from '../domain/audioFormat';
import type { Artwork, AudioMetadata, Clock, FileStore, TrackRepository } from '../domain/ports';
import { artworkPath, musicPath } from '../domain/storage';
import { titleFromFileName } from '../domain/text';
import type { TrackFiles } from '../domain/track';

const UNREADABLE_TITLE = '?';

/** A complete copy in `tmp/`, whose content has been checked. */
export type CheckedCopy = {
  tmpPath: string;
  fileName: string;
  format: AudioFormat;
  sizeBytes: number;
  contentHash: string;
};

export type TrackStorage = {
  /**
   * Moves the copy into the library, then writes its row. Leaves nothing behind when it fails.
   * A track that has lost its file keeps its row, and gets this copy. Returns the id of the track.
   */
  store(copy: CheckedCopy, metadata: AudioMetadata): Promise<number>;
};

export type TrackStorageDependencies = {
  files: FileStore;
  tracks: TrackRepository;
  clock: Clock;
};

export function createTrackStorage(dependencies: TrackStorageDependencies): TrackStorage {
  const { files, tracks, clock } = dependencies;

  async function store(copy: CheckedCopy, metadata: AudioMetadata): Promise<number> {
    const { artwork } = metadata;
    const trackFiles: TrackFiles = {
      filePath: musicPath(copy.contentHash, copy.format),
      artworkPath: artwork && artworkPath(copy.contentHash, artwork.extension),
    };
    try {
      await writeFiles(copy, artwork, trackFiles);
      // Only looked for now: the user may have deleted it during the copy.
      const lostTrack = tracks.findByHash(copy.contentHash);
      if (!lostTrack) return insertTrack(copy, metadata, trackFiles);
      tracks.revive(lostTrack.id, trackFiles);
      return lostTrack.id;
    } catch (error) {
      // The paths come from the content: with a row, they belong to a track of the library.
      if (!tracks.findByHash(copy.contentHash)) removeFiles(trackFiles);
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

  function insertTrack(copy: CheckedCopy, metadata: AudioMetadata, trackFiles: TrackFiles): number {
    const { artwork, title, codec: _codec, ...tags } = metadata;
    return tracks.insert({
      ...tags,
      ...trackFiles,
      title: title ?? titleFromFileName(copy.fileName) ?? UNREADABLE_TITLE,
      format: copy.format,
      sizeBytes: copy.sizeBytes,
      contentHash: copy.contentHash,
      addedAt: clock.now(),
    });
  }

  return { store };
}
