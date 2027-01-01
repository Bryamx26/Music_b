import type { Credit } from '../domain/catalog';
import type { Category, CategoryChoice } from '../domain/category';
import {
  HEADER_TICK_COUNT,
  TILE_TICK_COUNT,
  type Collection,
  type CollectionDetails,
  type CollectionSummary,
  type Section,
} from '../domain/collection';
import type { LibraryReader } from '../domain/ports';
import type { Track, TrackTags } from '../domain/track';
import type { SqlDatabase } from './sqlDatabase';
import {
  ALBUM_ORDER,
  TITLE_ORDER,
  TRACK_COLUMNS,
  TRACK_JOINS,
  WHOLE_LIST,
  filterOf,
  readTracks,
  toEntity,
  type RowOf,
} from './trackLists';

type CollectionNames = Pick<CollectionSummary, 'name' | 'artist' | 'color'>;

type SummaryRow = CollectionNames & {
  id: number | null;
  trackCount: number;
  /** A JSON array of numbers. */
  durations: string;
};

const NO_NAMES: CollectionNames = { name: null, artist: null, color: null };

/**
 * Numbers the tracks of each owner (a category, a genre…) in the order of its list, then keeps the
 * length of the first ones, in a single pass over the library.
 */
const summariesBy = (ownerColumn: string, trackOrder: string, tracks = 'track') => `
  WITH numbered AS (
    SELECT ${ownerColumn} AS owner_id, track.duration_ms,
           row_number() OVER (PARTITION BY ${ownerColumn} ORDER BY ${trackOrder}) AS position
    FROM ${tracks}
  ),
  summary AS (
    SELECT owner_id, count(*) AS track_count,
           json_group_array(duration_ms ORDER BY position)
             FILTER (WHERE position <= ${TILE_TICK_COUNT}) AS durations
    FROM numbered GROUP BY owner_id
  )`;

const SUMMARY_COLUMNS = 'summary.track_count AS trackCount, summary.durations';

const SELECT_SECTION: Record<Section, string> = {
  category: `
    ${summariesBy('category_id', TITLE_ORDER, 'track_category JOIN track ON track.id = track_id')}
    SELECT category.id, category.name, NULL AS artist, category.color,
           ifnull(summary.track_count, 0) AS trackCount,
           ifnull(summary.durations, '[]') AS durations
    FROM category LEFT JOIN summary ON summary.owner_id = category.id
    ORDER BY category.created_at, category.id`,
  genre: `
    ${summariesBy('track.genre_id', TITLE_ORDER)}
    SELECT genre.id, genre.name, NULL AS artist, NULL AS color, ${SUMMARY_COLUMNS}
    FROM summary LEFT JOIN genre ON genre.id = summary.owner_id
    ORDER BY genre.key NULLS LAST`,
  artist: `
    ${summariesBy('track.artist_id', TITLE_ORDER)}
    SELECT artist.id, artist.name, NULL AS artist, NULL AS color, ${SUMMARY_COLUMNS}
    FROM summary LEFT JOIN artist ON artist.id = summary.owner_id
    ORDER BY artist.key NULLS LAST`,
  album: `
    ${summariesBy('track.album_id', ALBUM_ORDER)}
    SELECT album.id, album.title AS name, artist.name AS artist, NULL AS color, ${SUMMARY_COLUMNS}
    FROM summary
    LEFT JOIN album ON album.id = summary.owner_id
    LEFT JOIN artist ON artist.id = album.artist_id
    ORDER BY album.key NULLS LAST, artist.key`,
};

const SELECT_NAMES: Record<Section, string> = {
  category: 'SELECT name, NULL AS artist, color FROM category WHERE id = ?',
  genre: 'SELECT name, NULL AS artist, NULL AS color FROM genre WHERE id = ?',
  artist: 'SELECT name, NULL AS artist, NULL AS color FROM artist WHERE id = ?',
  album: `
    SELECT album.title AS name, artist.name AS artist, NULL AS color
    FROM album LEFT JOIN artist ON artist.id = album.artist_id
    WHERE album.id = ?`,
};

const SELECT_TRACK = `
  SELECT ${TRACK_COLUMNS}, genre.name AS genre
  FROM track ${TRACK_JOINS} LEFT JOIN genre ON genre.id = track.genre_id
  WHERE track.id = ?`;

const SELECT_CATEGORIES = `
  SELECT category.id, category.name, category.color, count(track_category.track_id) AS heldCount
  FROM category
  LEFT JOIN track_category ON track_category.category_id = category.id
    AND track_category.track_id IN (SELECT value FROM json_each(?))
  GROUP BY category.id
  ORDER BY category.created_at, category.id`;

/** One pass over the wanted files: each of them is looked for with the two unique indexes. */
const SELECT_CATALOG_TRACKS = `
  SELECT wanted.value ->> 'sourceId' AS sourceId, track.id AS trackId
  FROM json_each(?) AS wanted
  JOIN track ON track.content_hash = wanted.value ->> 'md5'
    OR (track.source = 'archive' AND track.source_id = wanted.value ->> 'sourceId')
  WHERE track.missing = 0`;

const SELECT_CREDITS = `
  SELECT track.id AS trackId, track.title, artist.name AS artist, track.source_id AS sourceId,
         track.license_url AS licenseUrl
  FROM track LEFT JOIN artist ON artist.id = track.artist_id
  WHERE track.source = 'archive' ORDER BY ${TITLE_ORDER} LIMIT ? OFFSET ?`;

export function createLibraryReader(database: SqlDatabase): LibraryReader {
  /** `null` when the category, the genre, the artist or the album is gone. */
  function findNames(collection: Collection): CollectionNames | null {
    if (collection.type === 'all' || collection.id === null) return NO_NAMES;
    return database.first<CollectionNames>(SELECT_NAMES[collection.type], [collection.id]);
  }

  function measure(collection: Collection) {
    const { condition, params } = filterOf(collection);
    const totals = database.first<
      Pick<CollectionDetails, 'trackCount' | 'totalDurationMs' | 'playableCount'>
    >(
      `SELECT count(*) AS trackCount, total(duration_ms) AS totalDurationMs,
              count(*) FILTER (WHERE missing = 0) AS playableCount
       FROM track WHERE ${condition}`,
      params,
    );
    const firstTracks = database.all<{ durationMs: number }>(
      `SELECT duration_ms AS durationMs FROM track WHERE ${condition}
       ORDER BY ${collection.type === 'album' ? ALBUM_ORDER : TITLE_ORDER} LIMIT ?`,
      [...params, HEADER_TICK_COUNT],
    );
    return { ...totals!, durationsMs: firstTracks.map(({ durationMs }) => durationMs) };
  }

  return {
    countTracks: () =>
      database.first<{ count: number }>('SELECT count(*) AS count FROM track')!.count,

    listSection: (section) =>
      database.all<SummaryRow>(SELECT_SECTION[section]).map(({ id, durations, ...summary }) => ({
        ...summary,
        collection: { type: section, id } as Collection,
        durationsMs: JSON.parse(durations) as number[],
      })),

    findCollection(collection) {
      const names = findNames(collection);
      if (!names) return null;
      const measures = measure(collection);
      const canBeEmpty = collection.type === 'all' || collection.type === 'category';
      return measures.trackCount > 0 || canBeEmpty ? { collection, ...names, ...measures } : null;
    },

    listTracks: (list, page) => readTracks(database, list, page),

    findTrack(trackId) {
      const row = database.first<RowOf<Track & TrackTags>>(SELECT_TRACK, [trackId]);
      return row && toEntity(row);
    },

    findCategory: (categoryId) =>
      database.first<Category>('SELECT id, name, color FROM category WHERE id = ?', [categoryId]),

    listCategories: (trackIds) =>
      database
        .all<Category & { heldCount: number }>(SELECT_CATEGORIES, [JSON.stringify(trackIds)])
        .map(({ heldCount, ...category }): CategoryChoice => ({
          ...category,
          isHoldingAll: trackIds.length > 0 && heldCount === trackIds.length,
        })),

    findCatalogTracks(files) {
      const wanted = files.map(({ sourceId, md5 }) => ({ sourceId, md5 }));
      const rows = database.all<{ sourceId: string; trackId: number }>(SELECT_CATALOG_TRACKS, [
        JSON.stringify(wanted),
      ]);
      return new Map(rows.map(({ sourceId, trackId }) => [sourceId, trackId]));
    },

    listCredits: ({ offset, limit } = WHOLE_LIST) =>
      database.all<Credit>(SELECT_CREDITS, [limit, offset]),

    musicBytes: () =>
      database.first<{ bytes: number }>(
        'SELECT total(size_bytes) AS bytes FROM track WHERE missing = 0',
      )!.bytes,
  };
}
