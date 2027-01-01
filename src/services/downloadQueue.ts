import { createStore, type StoreApi } from 'zustand/vanilla';

import type { CatalogAlbumDetails, CatalogTrack } from '../domain/catalog';
import {
  MAX_RUNNING_DOWNLOADS,
  isPending,
  type DownloadProblem,
  type DownloadState,
  type Downloads,
} from '../domain/download';
import { fitsInFreeSpace } from '../domain/importLimits';
import type { Clock, LibraryReader, SettingRepository, Timer } from '../domain/ports';
import type { Result } from '../domain/result';
import type { SpaceLedger } from './spaceLedger';
import type { TrackDownloader } from './trackDownloader';

/** Same rate as the dials of the player. */
const PROGRESS_INTERVAL_MS = 250;

/** What goes better with a new try, and how long to wait before each of them. */
const RETRY_PAUSES_MS: Partial<Record<DownloadProblem['code'], readonly number[]>> = {
  INCOMPLETE: [0],
  NOT_RESPONDING: [1_000, 3_000],
};
/** After that, the user decides. */
const MAX_LONG_PAUSES = 2;

export type DownloadsState = { downloads: Downloads };

export type DownloadQueue = {
  store: StoreApi<DownloadsState>;
  /**
   * Downloads these tracks of an album, two at a time, after those already asked for. Leaves out the
   * ones that are in the library, on their way, or too large. Those that have failed get a new chance.
   */
  add(album: CatalogAlbumDetails, tracks: readonly CatalogTrack[]): void;
  /** Erases what has been received. */
  cancel(sourceIds: readonly string[]): void;
};

export type DownloadQueueDependencies = {
  trackDownloader: TrackDownloader;
  library: LibraryReader;
  settings: SettingRepository;
  space: SpaceLedger;
  clock: Clock;
  timer: Timer;
};

type Job = {
  album: CatalogAlbumDetails;
  track: CatalogTrack;
  cancellation: AbortController;
};

/** Lives as long as the app: the downloads go on whatever the screen. */
export function createDownloadQueue(dependencies: DownloadQueueDependencies): DownloadQueue {
  const { trackDownloader, library, settings, space, clock, timer } = dependencies;
  const store = createStore<DownloadsState>(() => ({ downloads: {} }));
  const jobs = new Map<string, Job>();
  let waitingJobs: Job[] = [];
  let runningCount = 0;

  function show({ sourceId }: CatalogTrack, state: DownloadState | null) {
    const { [sourceId]: _previous, ...others } = store.getState().downloads;
    store.setState({ downloads: state ? { ...others, [sourceId]: state } : others });
  }

  function add(album: CatalogAlbumDetails, tracks: readonly CatalogTrack[]) {
    for (const track of tracks) {
      const { sourceId, sizeBytes } = track;
      if (isPending(store.getState().downloads[sourceId]) || isUseless(track)) continue;
      if (!fitsInFreeSpace(sizeBytes, space.availableBytes())) {
        show(track, { status: 'failed', problem: { code: 'NO_SPACE' } });
        continue;
      }
      const job = { album, track, cancellation: new AbortController() };
      jobs.set(sourceId, job);
      waitingJobs.push(job);
      space.promise(sourceId, sizeBytes);
      show(track, { status: 'queued' });
    }
    startNextJobs();
  }

  /** Already there, or too large. Neither is a failure: the screen shows both by itself. */
  function isUseless(track: CatalogTrack): boolean {
    return track.sizeBytes > settings.maxFileBytes() || library.findCatalogTracks([track]).size > 0;
  }

  function startNextJobs() {
    while (runningCount < MAX_RUNNING_DOWNLOADS) {
      const job = waitingJobs.shift();
      if (!job) return;
      runningCount += 1;
      void run(job).finally(() => {
        runningCount -= 1;
        startNextJobs();
      });
    }
  }

  async function run(job: Job): Promise<void> {
    const { track, cancellation } = job;
    // Things may have changed since the track was added.
    if (isUseless(track)) return finish(job, null);
    if (!fitsInFreeSpace(0, space.availableBytes() + waitingBytes())) {
      return finish(job, { status: 'failed', problem: { code: 'NO_SPACE' } });
    }
    const result = await downloadWithRetries(job);
    if (cancellation.signal.aborted) return;
    finish(job, result.ok ? null : { status: 'failed', problem: result.problem });
  }

  /** Those that wait leave their place to the one that starts. */
  function waitingBytes(): number {
    return waitingJobs.reduce((total, { track }) => total + track.sizeBytes, 0);
  }

  function finish({ track }: Job, state: DownloadState | null) {
    jobs.delete(track.sourceId);
    space.release(track.sourceId);
    show(track, state);
  }

  async function downloadWithRetries(job: Job): Promise<Result<void, DownloadProblem>> {
    const { signal } = job.cancellation;
    let longPauseCount = 0;
    let failureCount = 0;
    for (;;) {
      const result = await downloadOnce(job);
      if (result.ok || signal.aborted) return result;

      const { problem } = result;
      if (problem.code === 'TOO_MANY_REQUESTS' && longPauseCount < MAX_LONG_PAUSES) {
        longPauseCount += 1;
        show(job.track, { status: 'paused', retryAfterMs: problem.retryAfterMs });
        await timer.wait(problem.retryAfterMs, signal);
      } else {
        const pauseMs = RETRY_PAUSES_MS[problem.code]?.[failureCount];
        if (pauseMs === undefined) return result;
        failureCount += 1;
        if (pauseMs > 0) await timer.wait(pauseMs, signal);
      }
      if (signal.aborted) return result;
    }
  }

  function downloadOnce({ album, track, cancellation: { signal } }: Job) {
    const { sourceId, sizeBytes } = track;
    let shownAt = -Infinity;

    const showProgress = (receivedBytes: number) => {
      if (signal.aborted) return;
      space.promise(sourceId, Math.max(0, sizeBytes - receivedBytes));
      const isOver = receivedBytes >= sizeBytes;
      if (!isOver && clock.now() - shownAt < PROGRESS_INTERVAL_MS) return;
      shownAt = clock.now();
      show(track, { status: 'running', receivedBytes });
    };

    showProgress(0);
    return trackDownloader.download({ album, track, signal, onProgress: showProgress });
  }

  function cancel(sourceIds: readonly string[]) {
    for (const sourceId of sourceIds) {
      const job = jobs.get(sourceId);
      if (!job) continue;
      waitingJobs = waitingJobs.filter((waiting) => waiting !== job);
      job.cancellation.abort();
      finish(job, null);
    }
  }

  return { store, add, cancel };
}
