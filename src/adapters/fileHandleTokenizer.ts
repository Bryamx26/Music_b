import { AbstractRandomAccessTokenizer, EndOfStreamError } from 'strtok3';
import type { INormalizedReadChunkOptions, IRandomAccessFileInfo } from 'strtok3';

/** The part of an expo-file-system `FileHandle` that reading needs. */
export type ReadableHandle = {
  offset: number | null;
  size: number | null;
  readBytes(length: number): Promise<Uint8Array>;
};

/** Lets music-metadata read any part of a file without loading the rest in memory. */
export class FileHandleTokenizer extends AbstractRandomAccessTokenizer {
  readonly fileInfo: IRandomAccessFileInfo;

  constructor(
    private readonly handle: ReadableHandle,
    private readonly deadline: Deadline,
  ) {
    super();
    this.fileInfo = { size: handle.size ?? 0 };
  }

  protected async readAt(
    target: Uint8Array,
    { position, length, mayBeLess }: INormalizedReadChunkOptions,
  ): Promise<number> {
    this.deadline.check();
    this.handle.offset = position;
    const bytes = await this.handle.readBytes(length);
    if (bytes.length < length && !mayBeLess) throw new EndOfStreamError();
    target.set(bytes);
    return bytes.length;
  }
}

/** Stops a parser lost in a damaged or malicious file: every read goes through here. */
export class Deadline {
  private readonly endsAt: number;

  constructor(limitMs: number) {
    this.endsAt = Date.now() + limitMs;
  }

  check(): void {
    if (Date.now() > this.endsAt) throw new Error('Reading the file takes too long.');
  }
}
