import type { TrackRepository } from '../domain/ports';
import { buildSearchText } from '../domain/text';
import type { KnownTrack, NewTrack, TrackFiles, TrackFilesRow, TrackTags } from '../domain/track';
import { createChangeNotifier } from './changeNotifier';
import {
  findOrCreateAlbum,
  findOrCreateArtist,
  findOrCreateGenre,
  removeUnusedNames,
  respellNames,
} from './nameTables';
import type { SqlDatabase } from './sqlDatabase';
import { readTracks, toEntity, type RowOf } from './trackLists';

const SELECT_FILES = `
  SELECT id, file_path AS filePath, artwork_path AS artworkPath, missing FROM track`;

const SELECT_KNOWN = 'SELECT id, title, file_path AS filePath, missing FROM track';
const SELECT_BY_HASH = `${SELECT_KNOWN} WHERE content_hash = ?`;
const SELECT_BY_SOURCE = `${SELECT_KNOWN} WHERE source = 'archive' AND source_id = ?`;

const INSERT_TRACK = `
  INSERT INTO track (title, artist_id, album_id, genre_id, track_number, duration_ms, format,
                     size_bytes, file_path, artwork_path, content_hash, search_text, added_at,
                     source, source_id, license_url)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const REVIVE_TRACK = `
  UPDATE track SET file_path = ?, artwork_path = ?, format = ifnull(?, format),
                   size_bytes = ifnull(?, size_bytes), content_hash = ifnull(?, content_hash),
                   missing = 0
  WHERE id = ?`;

const SET_MISSING = 'UPDATE track SET missing = ? WHERE id = ?';

const SELECT_SIGNATURE = `
  SELECT track.artist_id AS artistId, track.album_id AS albumId, album.artist_id AS signerId
  FROM track LEFT JOIN album ON album.id = track.album_id WHERE track.id = ?`;

const CORRECT_TRACK = `
  UPDATE track SET title = ?, artist_id = ?, album_id = ?, genre_id = ?, search_text = ?
  WHERE id = ?`;

const SELECT_FILES_OF_TRACK = `
  SELECT file_path AS filePath, artwork_path AS artworkPath FROM track WHERE id = ?`;

export function createTrackRepository(database: SqlDatabase): TrackRepository {
  const { change, subscribe } = createChangeNotifier(database);

  function findKnown(sql: string, value: string): KnownTrack | null {
    const row = database.first<RowOf<KnownTrack>>(sql, [value]);
    return row && toEntity(row);
  }

  return {
    listAll: () => readTracks(database, { type: 'all' }),

    listFiles: () => database.all<RowOf<TrackFilesRow>>(SELECT_FILES).map(toEntity),

    findByHash: (contentHash) => findKnown(SELECT_BY_HASH, contentHash),

    findBySourceId: (sourceId) => findKnown(SELECT_BY_SOURCE, sourceId),

    insert: (track) =>
      change(() => {
        insertTrack(database, track);
        return findKnown(SELECT_BY_HASH, track.contentHash)!.id;
      }),

    correct: (trackId, tags) => change(() => correctTrack(database, trackId, tags)),

    remove: (trackId) =>
      change(() => {
        const files = database.first<TrackFiles>(SELECT_FILES_OF_TRACK, [trackId]);
        database.run('DELETE FROM track WHERE id = ?', [trackId]);
        removeUnusedNames(database);
        return files;
      }),

    revive: (trackId, { filePath, artworkPath, format, sizeBytes, contentHash }) =>
      change(() =>
        database.run(REVIVE_TRACK, [
          filePath,
          artworkPath,
          format ?? null,
          sizeBytes ?? null,
          contentHash ?? null,
          trackId,
        ]),
      ),

    setMissing(trackIds, isMissing) {
      if (trackIds.length === 0) return;
      change(() => trackIds.forEach((id) => database.run(SET_MISSING, [Number(isMissing), id])));
    },

    subscribe,
  };
}

function insertTrack(database: SqlDatabase, track: NewTrack): void {
  const artistId = track.artist === null ? null : findOrCreateArtist(database, track.artist);
  const genreId = track.genre === null ? null : findOrCreateGenre(database, track.genre);
  const signerId =
    track.album !== null && track.albumArtist !== null
      ? findOrCreateArtist(database, track.albumArtist)
      : artistId;
  const albumId = track.album === null ? null : findOrCreateAlbum(database, track.album, signerId);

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
    track.catalogOrigin ? 'archive' : 'import',
    track.catalogOrigin?.sourceId ?? null,
    track.catalogOrigin?.licenseUrl ?? null,
  ]);
}

function correctTrack(database: SqlDatabase, trackId: number, tags: TrackTags): void {
  const { title, artist, album, genre } = tags;
  const artistId = artist === null ? null : findOrCreateArtist(database, artist);
  const genreId = genre === null ? null : findOrCreateGenre(database, genre);
  const albumId =
    album === null
      ? null
      : findOrCreateAlbum(database, album, findSigner(database, trackId, artistId));

  const searchText = buildSearchText(title, artist, album);
  database.run(CORRECT_TRACK, [title, artistId, albumId, genreId, searchText, trackId]);
  removeUnusedNames(database);
  respellNames(database, trackId, tags);
}

/**
 * Who signs the album of a corrected track. An album signed by the artist of the track follows this
 * artist: the track leaves for the album of the same title by the new one. But a compilation, signed
 * by somebody else, keeps its tracks together.
 */
function findSigner(
  database: SqlDatabase,
  trackId: number,
  newArtistId: number | null,
): number | null {
  const signature = database.first<{
    artistId: number | null;
    albumId: number | null;
    signerId: number | null;
  }>(SELECT_SIGNATURE, [trackId]);
  const isCompilation =
    signature !== null && signature.albumId !== null && signature.signerId !== signature.artistId;
  return isCompilation ? signature.signerId : newArtistId;
}
