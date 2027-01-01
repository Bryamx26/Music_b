import type { AudioFormat } from './audioFormat';

/** An album that a search has found. */
export type CatalogAlbum = {
  /** Letters, digits, ".", "_" and "-" only. */
  id: string;
  title: string;
  artist: string | null;
  year: number | null;
  /** On creativecommons.org: an album without such a license is never shown. */
  licenseUrl: string;
};

export type CatalogPage = {
  /** Number of albums found, of which a page only holds a part. */
  total: number;
  albums: CatalogAlbum[];
  isLast: boolean;
};

/** The file of the catalogue chosen for a track, and what the catalogue says about it. */
export type CatalogTrack = {
  /** The album and the file: unique in the whole catalogue. */
  sourceId: string;
  /** Only for display, or for an address once encoded: never used as a path. */
  fileName: string;
  title: string;
  artist: string | null;
  album: string | null;
  trackNumber: number | null;
  durationMs: number | null;
  format: AudioFormat;
  sizeBytes: number;
  md5: string;
};

export type CatalogAlbumDetails = CatalogAlbum & {
  tracks: readonly CatalogTrack[];
  /** A picture left with the album by its authors, if any. */
  coverFileName: string | null;
};

export type CatalogProblem =
  /** No answer at all: most often, the phone has no network. */
  | { code: 'OFFLINE' }
  | { code: 'NOT_RESPONDING' }
  | { code: 'TOO_MANY_REQUESTS'; retryAfterMs: number }
  /** Removed, private, or without any track that can be downloaded. */
  | { code: 'GONE' };

/** Where a track of the library comes from. */
export type CatalogOrigin = Pick<CatalogTrack, 'sourceId'> & Pick<CatalogAlbum, 'licenseUrl'>;

/** A track of the library that comes from the catalogue. */
export type Credit = CatalogOrigin & {
  trackId: number;
  title: string;
  artist: string | null;
};

/** A picture of the network, and the headers that its request needs. */
export type RemoteImage = { uri: string; headers: Record<string, string> };

/** What the catalogue understands for each style that it suggests: its albums are in English. */
export const CATALOG_STYLES = [
  'ambient',
  'jazz',
  'electronic',
  'rock',
  'hip-hop',
  'classical',
] as const;
export type CatalogStyle = (typeof CATALOG_STYLES)[number];

const SHORTEST_SEARCH = 2;

/** A cover larger than that costs more than it brings. */
export const MAX_COVER_BYTES = 5_000_000;

/** What is really searched, or `null` when the text is too short. */
export function toSearchedText(typedText: string): string | null {
  const text = typedText.replace(/\s+/g, ' ').trim();
  return [...text].length >= SHORTEST_SEARCH ? text : null;
}

/** The same album can come twice: the catalogue moves between two pages. */
export function withNewAlbums(
  albums: readonly CatalogAlbum[],
  nextAlbums: readonly CatalogAlbum[],
): CatalogAlbum[] {
  const byId = new Map(albums.map((album) => [album.id, album]));
  for (const album of nextAlbums) {
    if (!byId.has(album.id)) byId.set(album.id, album);
  }
  return [...byId.values()];
}

export function sourceIdOf(albumId: string, fileName: string): string {
  return `${albumId}/${fileName}`;
}

export function albumIdOf({ sourceId }: Pick<CatalogTrack, 'sourceId'>): string {
  return sourceId.split('/')[0] ?? '';
}
