import type { Page, TrackList } from '../domain/collection';
import { searchWords } from '../domain/text';
import type { Track } from '../domain/track';
import type { SqlDatabase, SqlValue } from './sqlDatabase';

/** SQLite has no boolean: the column `missing` holds 0 or 1. */
export type RowOf<Entity> = Omit<Entity, 'isMissing'> & { missing: number };

export const TITLE_ORDER = 'track.search_text, track.id';
/** The number of a track means nothing once it has lost its album. */
export const ALBUM_ORDER = `
  iif(track.album_id IS NULL, NULL, track.track_number) NULLS LAST, ${TITLE_ORDER}`;

export const TRACK_COLUMNS = `
  track.id, track.title, artist.name AS artist, album.title AS album,
  track.duration_ms AS durationMs, track.file_path AS filePath,
  track.artwork_path AS artworkPath, track.missing`;

export const TRACK_JOINS = `
  LEFT JOIN artist ON artist.id = track.artist_id
  LEFT JOIN album ON album.id = track.album_id`;

const IN_CATEGORY = 'track.id IN (SELECT track_id FROM track_category WHERE category_id = ?)';
const NOT_IN_CATEGORY = IN_CATEGORY.replace(' IN ', ' NOT IN ');
const HOLDS_WORD = `track.search_text LIKE ? ESCAPE '\\'`;

const WHOLE_LIST: Page = { offset: 0, limit: -1 };

/** Which tracks a list holds: a condition on the table `track`, and its parameters. */
export type TrackFilter = { condition: string; params: SqlValue[] };

export function readTracks(
  database: SqlDatabase,
  list: TrackList,
  { offset, limit }: Page = WHOLE_LIST,
): Track[] {
  const { condition, params } = filterOf(list);
  const order = list.type === 'album' ? ALBUM_ORDER : TITLE_ORDER;
  const sql = `
    SELECT ${TRACK_COLUMNS} FROM track ${TRACK_JOINS}
    WHERE ${condition} ORDER BY ${order} LIMIT ? OFFSET ?`;
  return database.all<RowOf<Track>>(sql, [...params, limit, offset]).map(toEntity);
}

export function filterOf(list: TrackList): TrackFilter {
  switch (list.type) {
    case 'all':
      return { condition: 'true', params: [] };
    case 'category':
      return { condition: IN_CATEGORY, params: [list.id] };
    case 'genre':
      return { condition: 'track.genre_id IS ?', params: [list.id] };
    case 'artist':
      return { condition: 'track.artist_id IS ?', params: [list.id] };
    case 'album':
      return { condition: 'track.album_id IS ?', params: [list.id] };
    case 'search':
      return holdingWords(list.text);
    case 'outside':
      return both(
        { condition: NOT_IN_CATEGORY, params: [list.categoryId] },
        holdingWords(list.text),
      );
  }
}

export function toEntity<Row extends { missing: number }>({ missing, ...row }: Row) {
  return { ...row, isMissing: missing === 1 };
}

/** Without any word, every track. */
function holdingWords(text: string): TrackFilter {
  return searchWords(text)
    .map((word) => ({ condition: HOLDS_WORD, params: [`%${escapeLike(word)}%`] }))
    .reduce<TrackFilter>(both, { condition: 'true', params: [] });
}

/** "%" and "_" stand for other characters in LIKE, unless they are escaped. */
function escapeLike(word: string): string {
  return word.replace(/[\\%_]/g, '\\$&');
}

function both(first: TrackFilter, second: TrackFilter): TrackFilter {
  return {
    condition: `${first.condition} AND ${second.condition}`,
    params: [...first.params, ...second.params],
  };
}
