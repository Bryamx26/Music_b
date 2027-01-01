import type { CatalogAlbumDetails, CatalogTrack } from '@/domain/catalog';

export function buildCatalogTrack(overrides: Partial<CatalogTrack> = {}): CatalogTrack {
  const sourceId = overrides.sourceId ?? 'album/01.mp3';
  return {
    sourceId,
    fileName: sourceId.slice(sourceId.indexOf('/') + 1),
    title: 'Estacade',
    artist: null,
    album: null,
    trackNumber: null,
    durationMs: 228_000,
    format: 'mp3',
    sizeBytes: 9_000_000,
    md5: sourceId,
    ...overrides,
  };
}

export function buildCatalogAlbum(
  overrides: Partial<CatalogAlbumDetails> = {},
): CatalogAlbumDetails {
  return {
    id: 'album',
    title: 'Marée basse',
    artist: 'Station Ostende',
    year: 2014,
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/3.0/',
    coverFileName: null,
    tracks: [buildCatalogTrack()],
    ...overrides,
  };
}
