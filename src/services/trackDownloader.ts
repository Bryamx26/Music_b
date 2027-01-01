import { type CatalogAlbumDetails, type CatalogTrack } from '../domain/catalog';
import type { DownloadProblem } from '../domain/download';
import type {
  AudioMetadata,
  Catalog,
  FileDownloader,
  FileRequestFailure,
  FileStore,
} from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import { createCoverFinder } from './coverFinder';
import type { TrackStorage } from './trackStorage';

/** The phone does not tell how long the server asks to wait. */
const RETRY_AFTER_MS = 30_000;

/** Forbidden, not found, or removed: another try would change nothing. */
const UNAVAILABLE_STATUSES: readonly number[] = [403, 404, 410];

export type DownloadOrder = {
  album: CatalogAlbumDetails;
  track: CatalogTrack;
  signal: AbortSignal;
  onProgress: (receivedBytes: number) => void;
};

export type TrackDownloader = {
  /** Brings one track into the library, complete and checked, or leaves nothing behind. */
  download(order: DownloadOrder): Promise<Result<void, DownloadProblem>>;
};

export type TrackDownloaderDependencies = {
  catalog: Catalog;
  downloader: FileDownloader;
  files: FileStore;
  storage: TrackStorage;
};

export function createTrackDownloader(dependencies: TrackDownloaderDependencies): TrackDownloader {
  const { catalog, downloader, files, storage } = dependencies;
  const covers = createCoverFinder(dependencies);

  async function download(order: DownloadOrder): Promise<Result<void, DownloadProblem>> {
    const tmpPath = files.newTmpPath();
    try {
      const received = await receive(order, tmpPath);
      return received.ok ? await store(order, tmpPath) : received;
    } catch {
      return fail({ code: 'UNEXPECTED' });
    } finally {
      files.remove(tmpPath);
    }
  }

  async function receive(
    { album, track, signal, onProgress }: DownloadOrder,
    path: string,
  ): Promise<Result<void, DownloadProblem>> {
    let hasBytes = false;
    const received = await downloader.download({
      url: catalog.fileUrl(album.id, track.fileName),
      path,
      maxBytes: track.sizeBytes,
      onProgress(receivedBytes) {
        hasBytes = receivedBytes > 0;
        onProgress(receivedBytes);
      },
      signal,
    });
    if (!received.ok) return fail(toDownloadProblem(received.problem, hasBytes));

    const { sizeBytes } = await files.inspect(files.toUri(path));
    const isIntact = sizeBytes === track.sizeBytes && (await files.hash(path)) === track.md5;
    return isIntact ? ok(undefined) : fail({ code: 'INCOMPLETE' });
  }

  async function store(
    { album, track, signal }: DownloadOrder,
    tmpPath: string,
  ): Promise<Result<void, DownloadProblem>> {
    const stored = await storage.store({
      tmpPath,
      fileName: track.fileName,
      maxBytes: track.sizeBytes,
      contentHash: track.md5,
      catalog: {
        origin: { sourceId: track.sourceId, licenseUrl: album.licenseUrl },
        async complete(metadata) {
          const artwork = metadata.artwork ?? (await covers.find(album));
          // The last moment to give up: after that, the track enters the library.
          if (signal.aborted) throw new Error('Cancelled.');
          return { ...completeTags(metadata, album, track), artwork };
        },
      },
    });
    if (stored.ok || stored.problem.code === 'DUPLICATE') return ok(undefined);
    return fail(stored.problem);
  }

  return { download };
}

/** The tags of the file win. The catalogue fills the gaps. */
function completeTags(
  metadata: AudioMetadata,
  album: CatalogAlbumDetails,
  track: CatalogTrack,
): AudioMetadata {
  return {
    ...metadata,
    title: metadata.title ?? track.title,
    artist: metadata.artist ?? track.artist ?? album.artist,
    album: metadata.album ?? track.album ?? album.title,
    albumArtist: metadata.albumArtist ?? album.artist,
    trackNumber: metadata.trackNumber ?? track.trackNumber,
  };
}

function toDownloadProblem(failure: FileRequestFailure, hasBytes: boolean): DownloadProblem {
  switch (failure.code) {
    case 'NETWORK':
      return { code: hasBytes ? 'INTERRUPTED' : 'OFFLINE' };
    case 'TOO_LONG':
      return { code: 'INCOMPLETE' };
    case 'DISK_FULL':
      return { code: 'NO_SPACE' };
    case 'HTTP':
      if (UNAVAILABLE_STATUSES.includes(failure.status)) return { code: 'GONE' };
      if (failure.status === 429) {
        return { code: 'TOO_MANY_REQUESTS', retryAfterMs: RETRY_AFTER_MS };
      }
      return { code: 'NOT_RESPONDING' };
  }
}
