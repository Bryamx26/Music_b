import type { NewTrack } from '@/domain/track';

/** A track ready to be stored. Two of them need different hashes. */
export function buildTrack(overrides: Partial<NewTrack> = {}): NewTrack {
  const hash = overrides.contentHash ?? 'hash';
  return {
    title: 'Béton chaud',
    artist: 'Ada Verlinde',
    album: null,
    albumArtist: null,
    genre: null,
    trackNumber: null,
    durationMs: 252_000,
    format: 'mp3',
    sizeBytes: 1000,
    filePath: `music/${hash}.mp3`,
    artworkPath: null,
    contentHash: hash,
    addedAt: 1,
    ...overrides,
  };
}
