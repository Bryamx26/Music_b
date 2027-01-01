import { File, FileMode } from 'expo-file-system';
import { getCover, parseFromTokenizer, type IAudioMetadata } from 'music-metadata';
import { ReadAheadTokenizer } from 'strtok3';

import type { Artwork, AudioMetadata, MetadataReader } from '../domain/ports';
import type { ArtworkExtension } from '../domain/storage';
import { cleanTag } from '../domain/text';
import { Deadline, FileHandleTokenizer, type ReadableHandle } from './fileHandleTokenizer';

const READING_LIMIT_MS = 20_000;

/** Parsers ask for a few bytes at a time: reading ahead avoids a native call for each of them. */
const READ_AHEAD_OPTIONS = { windowSize: 64 * 1024 };

const PARSE_OPTIONS = {
  /** When the file does not announce its duration, estimates it from samples instead of reading it all. */
  duration: true,
  estimateDuration: true,
  /** Keeps "AC/DC" whole. */
  id3v23Separator: '',
};

const ARTWORK_EXTENSIONS: Record<string, ArtworkExtension | undefined> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export const musicMetadataReader: MetadataReader = {
  async read(uri) {
    const handle = new File(uri).open(FileMode.ReadOnly);
    try {
      return await readMetadata(handle);
    } catch {
      return null;
    } finally {
      handle.close();
    }
  },
};

export async function readMetadata(handle: ReadableHandle): Promise<AudioMetadata | null> {
  const source = new FileHandleTokenizer(handle, new Deadline(READING_LIMIT_MS));
  const metadata = await parseFromTokenizer(
    new ReadAheadTokenizer(source, READ_AHEAD_OPTIONS),
    PARSE_OPTIONS,
  );
  const durationMs = Math.round((metadata.format.duration ?? 0) * 1000);
  return durationMs > 0 ? toAudioMetadata(metadata, durationMs) : null;
}

function toAudioMetadata(metadata: IAudioMetadata, durationMs: number): AudioMetadata {
  const { common } = metadata;
  return {
    title: cleanTag(common.title),
    artist: cleanTag(common.getArtist()),
    album: cleanTag(common.album),
    albumArtist: cleanTag(common.albumArtist),
    genre: cleanTag(common.genres?.[0]),
    trackNumber: toTrackNumber(common.trackNumber),
    durationMs,
    artwork: findArtwork(metadata),
  };
}

function toTrackNumber(value: number | undefined): number | null {
  return value !== undefined && Number.isSafeInteger(value) && value > 0 ? value : null;
}

function findArtwork(metadata: IAudioMetadata): Artwork | null {
  const cover = getCover(metadata);
  const extension = cover && ARTWORK_EXTENSIONS[cover.format.toLowerCase()];
  return extension ? { bytes: cover.data, extension } : null;
}
