import type { TrackRepository } from '../domain/ports';
import { buildSearchText } from '../domain/text';
import type { KnownTrack, NewTrack, Track, TrackFilesRow } from '../domain/track';
import { findOrCreateAlbum, findOrCreateArtist, findOrCreateGenre } from './nameTables';
import type { SqlDatabase } from './sqlDatabase';

/** SQLite has no boolean: the column `missing` holds 0 or 1. */
type RowOf<Entity> = Omit<Entity, 'isMissing'> & { missing: number };

const SELECT_TRACKS = `
  SELECT track.id, track.title, artist.name AS artist, album.title AS album,
         track.duration_ms AS durationMs, track.file_path AS filePath,
         track.artwork_path AS artworkPath, track.missing
  FROM track
  LEFT JOIN artist ON artist.id = track.artist_id
  LEFT JOIN album ON album.id = track.album_id
  ORDER BY track.search_text, track.id`;

const SELECT_FILES = `
  SELECT id, file_path AS filePath, artwork_path AS artworkPath, missing FROM track`;

const SELECT_BY_HASH = `
  SELECT id, title, file_path AS filePath, missing FROM track WHERE content_hash = ?`;

const INSERT_TRACK = `
  INSERT INTO track (title, artist_id, album_id, genre_id, track_number, duration_ms, format,
                     size_bytes, file_path, artwork_path, content_hash, source, search_text, added_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'import', ?, ?)`;

const REVIVE_TRACK = `
  UPDATE track SET file_path = ?, artwork_path = ?, missing = 0 WHERE id = ?`;

const SET_MISSING = 'UPDATE track SET missing = ? WHERE id = ?';

export function createTrackRepository(database: SqlDatabase): TrackRepository {
  const listeners = new Set<() => void>();

  function change(work: () => void) {
    database.transaction(work);
    listeners.forEach((listener) => listener());
  }

  return {
    listAll: () => database.all<RowOf<Track>>(SELECT_TRACKS).map(toEntity),

    listFiles: () => database.all<RowOf<TrackFilesRow>>(SELECT_FILES).map(toEntity),

    findByHash(contentHash) {
      const row = database.first<RowOf<KnownTrack>>(SELECT_BY_HASH, [contentHash]);
      return row && toEntity(row);
    },

    insert: (track) => change(() => insertTrack(database, track)),

    revive: (trackId, { filePath, artworkPath }) =>
      change(() => database.run(REVIVE_TRACK, [filePath, artworkPath, trackId])),

    setMissing(trackIds, isMissing) {
      if (trackIds.length === 0) return;
      change(() => trackIds.forEach((id) => database.run(SET_MISSING, [Number(isMissing), id])));
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

function toEntity<Row extends { missing: number }>({ missing, ...row }: Row) {
  return { ...row, isMissing: missing === 1 };
}

function insertTrack(database: SqlDatabase, track: NewTrack): void {
  const artistId = track.artist === null ? null : findOrCreateArtist(database, track.artist);
  const genreId = track.genre === null ? null : findOrCreateGenre(database, track.genre);
  const albumArtistId =
    track.album !== null && track.albumArtist !== null
      ? findOrCreateArtist(database, track.albumArtist)
      : artistId;
  const albumId =
    track.album === null ? null : findOrCreateAlbum(database, track.album, albumArtistId);

  database.run(INSERT_TRACK, [
    track.title,
    artistId,
    albumId,
    genreId,
    track.trackNumber,
    track.durationMs,
    track.format,
    track.sizeBytes,
    track.filePath,
    track.artworkPath,
    track.contentHash,
    buildSearchText(track.title, track.artist, track.album),
    track.addedAt,
  ]);
}
