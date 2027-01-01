import { normalizeKey } from '../domain/text';
import type { SqlDatabase, SqlValue } from './sqlDatabase';

type IdRow = { id: number };

/** The only place that creates artists, genres and albums, and the only one that removes them. */

export function findOrCreateArtist(database: SqlDatabase, name: string): number {
  const key = normalizeKey(name);
  database.run('INSERT INTO artist (name, key) VALUES (?, ?) ON CONFLICT DO NOTHING', [name, key]);
  return requireId(database, 'SELECT id FROM artist WHERE key = ?', [key]);
}

export function findOrCreateGenre(database: SqlDatabase, name: string): number {
  const key = normalizeKey(name);
  database.run('INSERT INTO genre (name, key) VALUES (?, ?) ON CONFLICT DO NOTHING', [name, key]);
  return requireId(database, 'SELECT id FROM genre WHERE key = ?', [key]);
}

/** Two artists can have an album with the same title: the artist is part of its identity. */
export function findOrCreateAlbum(
  database: SqlDatabase,
  title: string,
  artistId: number | null,
): number {
  const key = normalizeKey(title);
  database.run(
    'INSERT INTO album (title, key, artist_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
    [title, key, artistId],
  );
  return requireId(database, 'SELECT id FROM album WHERE key = ? AND artist_id IS ?', [
    key,
    artistId,
  ]);
}

/** Albums first: an artist without any track stays as long as it signs the album of others. */
const REMOVE_UNUSED = [
  'DELETE FROM album WHERE NOT EXISTS (SELECT 1 FROM track WHERE album_id = album.id)',
  `DELETE FROM artist WHERE NOT EXISTS (SELECT 1 FROM track WHERE artist_id = artist.id)
                        AND NOT EXISTS (SELECT 1 FROM album WHERE artist_id = artist.id)`,
  'DELETE FROM genre WHERE NOT EXISTS (SELECT 1 FROM track WHERE genre_id = genre.id)',
];

/** Removes what no track uses any more. Must run in the transaction that changes the tracks. */
export function removeUnusedNames(database: SqlDatabase): void {
  REMOVE_UNUSED.forEach((sql) => database.run(sql));
}

/** ?1 is the new spelling, ?2 the track. The key stays the same. */
const RESPELL = {
  artist: `
    UPDATE artist SET name = ?1 WHERE id = (SELECT artist_id FROM track WHERE id = ?2)
      AND NOT EXISTS (SELECT 1 FROM track WHERE artist_id = artist.id AND id <> ?2)
      AND NOT EXISTS (SELECT 1 FROM track JOIN album ON album.id = track.album_id
                      WHERE album.artist_id = artist.id AND track.id <> ?2)`,
  album: `
    UPDATE album SET title = ?1 WHERE id = (SELECT album_id FROM track WHERE id = ?2)
      AND NOT EXISTS (SELECT 1 FROM track WHERE album_id = album.id AND id <> ?2)`,
  genre: `
    UPDATE genre SET name = ?1 WHERE id = (SELECT genre_id FROM track WHERE id = ?2)
      AND NOT EXISTS (SELECT 1 FROM track WHERE genre_id = genre.id AND id <> ?2)`,
};

/**
 * "ada" and "Ada" are the same artist. When this track is the only one to use a name, the name takes
 * the spelling that the user has just typed. Otherwise it stays as it is: other tracks show it too.
 */
export function respellNames(
  database: SqlDatabase,
  trackId: number,
  names: Record<keyof typeof RESPELL, string | null>,
): void {
  for (const table of ['artist', 'album', 'genre'] as const) {
    const name = names[table];
    if (name !== null) database.run(RESPELL[table], [name, trackId]);
  }
}

function requireId(database: SqlDatabase, sql: string, params: readonly SqlValue[]): number {
  const row = database.first<IdRow>(sql, params);
  if (!row) throw new Error(`No row for: ${sql}`);
  return row.id;
}
