import type { AudioFormat } from './audioFormat';

/** A track of the library. Paths are relative to the document folder of the app. */
export type Track = {
  id: number;
  title: string;
  artist: string | null;
  album: string | null;
  durationMs: number;
  filePath: string;
  artworkPath: string | null;
  isMissing: boolean;
};

export type TrackDetails = {
  title: string;
  artist: string | null;
  album: string | null;
  /** Keeps a compilation together: its tracks have different artists. */
  albumArtist: string | null;
  genre: string | null;
  trackNumber: number | null;
  durationMs: number;
};

/** What the user can correct. */
export type TrackTags = Pick<TrackDetails, 'title' | 'artist' | 'album' | 'genre'>;

export type TrackFiles = {
  filePath: string;
  artworkPath: string | null;
};

export type NewTrack = TrackDetails &
  TrackFiles & {
    format: AudioFormat;
    sizeBytes: number;
    contentHash: string;
    addedAt: number;
  };

/** What identifies a track whose content is already known. */
export type KnownTrack = Pick<Track, 'id' | 'title' | 'filePath' | 'isMissing'>;

export type TrackFilesRow = TrackFiles & Pick<Track, 'id' | 'isMissing'>;
