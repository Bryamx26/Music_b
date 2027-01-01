import { normalizeKey } from '../domain/text';
import type { SqlDatabase, SqlValue } from './sqlDatabase';

type IdRow = { id: number };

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

function requireId(database: SqlDatabase, sql: string, params: readonly SqlValue[]): number {
  const row = database.first<IdRow>(sql, params);
  if (!row) throw new Error(`No row for: ${sql}`);
  return row.id;
}
