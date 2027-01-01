import { DownloadTask, File, Paths } from 'expo-file-system';

import type { FileDownloader, FileRequestFailure, Timer } from '../domain/ports';
import { fail, ok } from '../domain/result';

/** A stopped download writes nothing more after that, even when it says nothing. */
const STOP_LIMIT_MS = 3_000;

/**
 * Downloads with expo-file-system 58.0.18. What `FileSystemDownloadTask.kt` does on Android:
 * - OkHttp gives up after 60 s without any byte. It follows the redirections, but Android refuses the
 *   ones that leave HTTPS: see plugins/withHttpsOnly.ts;
 * - a failure leaves the part that was received on the disk;
 * - a download that is cancelled may never end: the promise of the task must not be waited for;
 * - one that is cancelled before the phone has really started it goes on, until it is released.
 */
export function createExpoFileDownloader(userAgent: string, timer: Timer): FileDownloader {
  return {
    async download({ url, path, maxBytes, onProgress, signal }) {
      if (signal.aborted) return fail({ code: 'NETWORK' });
      const file = new File(Paths.document, path);
      const stopped = new AbortController();
      const stop = () => stopped.abort();
      let isTooLong = false;

      const task = new DownloadTask(url, file, {
        headers: { 'User-Agent': userAgent },
        onProgress({ bytesWritten, totalBytes }) {
          isTooLong = Math.max(bytesWritten, totalBytes) > maxBytes;
          if (isTooLong) stop();
          else onProgress?.(bytesWritten);
        },
      });
      signal.addEventListener('abort', stop);
      const ending = task.downloadAsync().then(
        () => ok(undefined),
        (error: unknown) => fail(readFailure(error)),
      );

      const result = await Promise.race([ending, aborted(stopped.signal)]);
      signal.removeEventListener('abort', stop);
      if (!result) {
        void dropTask(task, file, ending);
        return fail({ code: isTooLong ? 'TOO_LONG' : 'NETWORK' });
      }
      task.release();
      if (!result.ok) remove(file);
      return result;
    },
  };

  async function dropTask(task: DownloadTask, file: File, ending: Promise<unknown>) {
    task.cancel();
    remove(file);
    await Promise.race([ending, timer.wait(STOP_LIMIT_MS, new AbortController().signal)]);
    task.release();
    remove(file);
    await ending;
    remove(file);
  }
}

function aborted(signal: AbortSignal): Promise<null> {
  return new Promise((resolve) => signal.addEventListener('abort', () => resolve(null)));
}

function remove(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // What is left in `tmp/` is erased when the app starts: `reconcileLibrary`.
  }
}

/** The phone only gives a message. */
function readFailure(error: unknown): FileRequestFailure {
  const message = error instanceof Error ? error.message : '';
  const status = /\bHTTP (\d{3})\b/.exec(message)?.[1];
  if (status) return { code: 'HTTP', status: Number(status) };
  return { code: message.includes('ENOSPC') ? 'DISK_FULL' : 'NETWORK' };
}
