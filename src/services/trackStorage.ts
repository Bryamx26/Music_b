import { detectAudioFormat, isCodecSupported } from '../domain/audioFormat';
import type { CatalogOrigin } from '../domain/catalog';
import { findContentProblem, fitsInFreeSpace } from '../domain/importLimits';
import type { ImportRejection } from '../domain/importReport';
import type {
  Artwork,
  AudioMetadata,
  Clock,
  FileStore,
  MetadataReader,
  TrackRepository,
} from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import { artworkPath, musicPath } from '../domain/storage';
import { titleFromFileName } from '../domain/text';
import type { KnownTrack, TrackContent, TrackFiles } from '../domain/track';
import { createSpaceLedger, type SpaceLedger } from './spaceLedger';
import { createTurns } from './turns';

const UNREADABLE_TITLE = '?';

/** A complete file in `tmp/`, whether it was copied from the phone or downloaded. */
export type Arrival = {
  tmpPath: string;
  /** Gives its title to a track without tags: never used as a path. */
  fileName: string;
  maxBytes: number;
  /** MD5 of the file, when it is already known. */
  contentHash?: string;
  /** For a track of the catalogue only. */
  catalog?: {
    origin: CatalogOrigin;
    /** Adds what the file does not say about itself. */
    complete(metadata: AudioMetadata): Promise<AudioMetadata>;
  };
};

export type StoredTrack = { trackId: number; sizeBytes: number };

export type TrackStorage = {
  /**
   * Checks the file, moves it into the library, then writes its row. When it fails, nothing is left
   * except the file in `tmp/`, which belongs to the caller. A track that has lost its own file keeps
   * its row, and gets this one.
   */
  store(arrival: Arrival): Promise<Result<StoredTrack, ImportRejection>>;
};

export type TrackStorageDependencies = {
  files: FileStore;
  tracks: TrackRepository;
  metadata: MetadataReader;
  clock: Clock;
  /** Shared with the downloads. Without it, all the free space of the phone can be used. */
  space?: SpaceLedger;
};

/** The only way into the library. Everything that stores tracks must share the same one. */
export function createTrackStorage(dependencies: TrackStorageDependencies): TrackStorage {
  const { files, tracks, metadata, clock, space = createSpaceLedger(files) } = dependencies;
  const takeTurn = createTurns();

  async function store(arrival: Arrival): Promise<Result<StoredTrack, ImportRejection>> {
    const uri = files.toUri(arrival.tmpPath);
    const checked = await checkContent(uri, arrival.maxBytes);
    if (!checked.ok) return checked;

    const contentHash = arrival.contentHash ?? (await files.hash(arrival.tmpPath));
    const content: TrackContent = { ...checked.value, contentHash };
    const origin = arrival.catalog?.origin;
    const duplicate = findDuplicate(contentHash, origin);
    if (duplicate) return duplicate;

    const details = await metadata.read(uri);
    if (!details) return fail({ code: 'DAMAGED' });
    if (!isCodecSupported(details.codec)) return fail({ code: 'UNSUPPORTED_CODEC' });

    const completeDetails = arrival.catalog ? await arrival.catalog.complete(details) : details;
    return takeTurn(() => storeChecked(arrival, content, completeDetails));
  }

  /** The source may have hidden its size or its content: only the file in `tmp/` can be trusted. */
  async function checkContent(
    uri: string,
    maxBytes: number,
  ): Promise<Result<Omit<TrackContent, 'contentHash'>, ImportRejection>> {
    const inspection = await files.inspect(uri);
    const problem = findContentProblem(inspection, maxBytes);
    if (problem) return fail(problem);

    const { sizeBytes, header } = inspection;
    const format = header && detectAudioFormat(header);
    if (!format || !sizeBytes) return fail({ code: 'COPY_FAILED' });
    return fitsInFreeSpace(0, space.availableBytes())
      ? ok({ format, sizeBytes })
      : fail({ code: 'NO_SPACE' });
  }

  function findDuplicate(
    contentHash: string,
    origin?: CatalogOrigin,
  ): Result<never, ImportRejection> | null {
    const known = findKnownTrack(contentHash, origin);
    return known && !known.isMissing && files.exists(known.filePath)
      ? fail({ code: 'DUPLICATE', existingTitle: known.title })
      : null;
  }

  /** The catalogue may have changed the content of its file since the first download. */
  function findKnownTrack(contentHash: string, origin?: CatalogOrigin): KnownTrack | null {
    return (
      tracks.findByHash(contentHash) ?? (origin ? tracks.findBySourceId(origin.sourceId) : null)
    );
  }

  /** One at a time: an import and a download can bring the same track at the same moment. */
  async function storeChecked(
    arrival: Arrival,
    content: TrackContent,
    details: AudioMetadata,
  ): Promise<Result<StoredTrack, ImportRejection>> {
    const { contentHash, format, sizeBytes } = content;
    const origin = arrival.catalog?.origin;
    const duplicate = findDuplicate(contentHash, origin);
    if (duplicate) return duplicate;

    const { artwork } = details;
    const trackFiles: TrackFiles = {
      filePath: musicPath(contentHash, format),
      artworkPath: artwork && artworkPath(contentHash, artwork.extension),
    };
    try {
      await writeFiles(arrival.tmpPath, artwork, trackFiles);
      // Only looked for now: the user may have deleted it during the copy.
      const lostTrack = findKnownTrack(contentHash, origin);
      if (lostTrack) tracks.revive(lostTrack.id, { ...trackFiles, ...content });
      const trackId = lostTrack?.id ?? insertTrack(arrival, { ...trackFiles, ...content }, details);
      return ok({ trackId, sizeBytes });
    } catch (error) {
      // The paths come from the content: with a row, they belong to a track of the library.
      if (!tracks.findByHash(contentHash)) removeFiles(trackFiles);
      throw error;
    }
  }

  async function writeFiles(tmpPath: string, artwork: Artwork | null, target: TrackFiles) {
    if (artwork && target.artworkPath) await files.write(target.artworkPath, artwork.bytes);
    await files.move(tmpPath, target.filePath);
  }

  function removeFiles(trackFiles: TrackFiles) {
    files.remove(trackFiles.filePath);
    if (trackFiles.artworkPath) files.remove(trackFiles.artworkPath);
  }

  function insertTrack(
    { fileName, catalog }: Arrival,
    stored: TrackFiles & TrackContent,
    details: AudioMetadata,
  ): number {
    const { artwork: _artwork, title, codec: _codec, ...tags } = details;
    return tracks.insert({
      ...tags,
      ...stored,
      title: title ?? titleFromFileName(fileName) ?? UNREADABLE_TITLE,
      addedAt: clock.now(),
      catalogOrigin: catalog?.origin,
    });
  }

  return { store };
}
