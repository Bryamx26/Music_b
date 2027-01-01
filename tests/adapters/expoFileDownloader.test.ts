import { createExpoFileDownloader } from '@/adapters/expoFileDownloader';
import { systemTimer } from '@/adapters/systemTimer';

/** Files on the disk of the phone, by address. */
const mockDisk = new Map<string, number>();
/** The downloads, in the order in which they start. */
const mockTasks: MockTask[] = [];

type MockOptions = {
  headers: Record<string, string>;
  onProgress(progress: { bytesWritten: number; totalBytes: number }): void;
};

/**
 * Follows FileSystemDownloadTask.kt: what is received goes on the disk at once, a failure leaves it
 * there, and nothing happens by itself when it is cancelled.
 */
class MockTask {
  isCancelled = false;
  isReleased = false;
  finish!: () => void;
  fail!: (message: string) => void;

  constructor(
    readonly url: string,
    readonly file: { uri: string },
    readonly options: MockOptions,
  ) {
    mockTasks.push(this);
  }
  downloadAsync() {
    return new Promise<void>((resolve, reject) => {
      this.finish = resolve;
      this.fail = (message) => reject(new Error(message));
    });
  }
  receive(bytesWritten: number, totalBytes: number) {
    mockDisk.set(this.file.uri, bytesWritten);
    if (!this.isCancelled) this.options.onProgress({ bytesWritten, totalBytes });
  }
  cancel() {
    this.isCancelled = true;
  }
  release() {
    this.isReleased = true;
  }
}

jest.mock('expo-file-system', () => ({
  Paths: { document: 'documents' },
  DownloadTask: jest.fn((...args: ConstructorParameters<typeof MockTask>) => new MockTask(...args)),
  File: jest.fn((folder: string, path: string) => {
    const uri = `${folder}/${path}`;
    return {
      uri,
      get exists() {
        return mockDisk.has(uri);
      },
      delete: () => mockDisk.delete(uri),
    };
  }),
}));

describe('download to a file', () => {
  const downloader = createExpoFileDownloader('test/1.0', systemTimer);

  beforeEach(() => {
    jest.useFakeTimers();
    mockDisk.clear();
    mockTasks.length = 0;
  });
  afterEach(() => jest.useRealTimers());

  function start(maxBytes = 100) {
    const cancellation = new AbortController();
    const onProgress = jest.fn();
    const ending = downloader.download({
      url: 'https://archive.org/download/a/b.mp3',
      path: 'tmp/1',
      maxBytes,
      onProgress,
      signal: cancellation.signal,
    });
    return { ending, onProgress, cancellation, task: mockTasks.at(-1)! };
  }

  it('keeps a complete file, and introduces the app', async () => {
    const { ending, onProgress, task } = start();
    task.receive(40, 100);
    task.receive(100, 100);
    task.finish();

    expect(await ending).toEqual({ ok: true, value: undefined });
    expect(onProgress.mock.calls).toEqual([[40], [100]]);
    expect(task.options.headers).toEqual({ 'User-Agent': 'test/1.0' });
    expect(mockDisk.size).toBe(1);
    expect(task.isReleased).toBe(true);
  });

  it.each([
    ['Unable to download a file: HTTP 404', { code: 'HTTP', status: 404 }],
    ['Unable to download a file: unexpected end of stream', { code: 'NETWORK' }],
    [
      'Unable to download a file: write failed: ENOSPC (No space left on device)',
      { code: 'DISK_FULL' },
    ],
    [
      'CLEARTEXT communication to ia800500.us.archive.org not permitted by network security policy',
      { code: 'NETWORK' },
    ],
  ])('erases what it has received after "%s"', async (message, problem) => {
    const { ending, task } = start();
    task.receive(40, 100);
    task.fail(message);

    expect(await ending).toEqual({ ok: false, problem });
    expect(mockDisk.size).toBe(0);
  });

  it.each([
    ['announces', 40, 101],
    ['sends', 101, -1],
  ])('stops a server that %s more than expected', async (_, bytesWritten, totalBytes) => {
    const { ending, task, onProgress } = start(100);
    task.receive(bytesWritten, totalBytes);

    expect(await ending).toEqual({ ok: false, problem: { code: 'TOO_LONG' } });
    expect(task.isCancelled).toBe(true);
    expect(onProgress).not.toHaveBeenCalled();
    expect(mockDisk.size).toBe(0);
  });

  it('ends at once when it is cancelled, even if the phone never answers', async () => {
    const { ending, task, cancellation } = start();
    task.receive(40, 100);
    cancellation.abort();

    expect(await ending).toMatchObject({ ok: false });
    expect(task.isCancelled).toBe(true);
    expect(mockDisk.size).toBe(0);

    // The phone had just created the file again.
    mockDisk.set(task.file.uri, 0);
    await jest.advanceTimersByTimeAsync(3_000);
    expect(mockDisk.size).toBe(0);
    expect(task.isReleased).toBe(true);
  });

  it('erases a file that arrives after it was cancelled', async () => {
    const { ending, task, cancellation } = start();
    cancellation.abort();
    await ending;
    await jest.advanceTimersByTimeAsync(3_000);

    task.receive(100, 100);
    task.finish();
    await jest.advanceTimersByTimeAsync(0);
    expect(mockDisk.size).toBe(0);
  });
});
