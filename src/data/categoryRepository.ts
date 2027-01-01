import type { Category } from '../domain/category';
import type { CategoryRepository } from '../domain/ports';
import { normalizeKey } from '../domain/text';
import { createChangeNotifier } from './changeNotifier';
import type { SqlDatabase } from './sqlDatabase';

const SELECT_BY_KEY = 'SELECT id, name, color FROM category WHERE key = ?';

const INSERT = 'INSERT INTO category (name, key, color, created_at) VALUES (?, ?, ?, ?)';

const UPDATE = 'UPDATE category SET name = ?, key = ?, color = ? WHERE id = ?';

/** Ids that no longer exist are left out. */
const ADD_TRACKS = `
  INSERT INTO track_category (category_id, track_id, added_at)
  SELECT category.id, track.id, ? FROM category JOIN track
  WHERE category.id = ? AND track.id IN (SELECT value FROM json_each(?))
  ON CONFLICT DO NOTHING`;

const REMOVE_TRACKS = `
  DELETE FROM track_category
  WHERE category_id = ? AND track_id IN (SELECT value FROM json_each(?))`;

export function createCategoryRepository(database: SqlDatabase): CategoryRepository {
  const { change, subscribe } = createChangeNotifier(database);

  const findByName = (name: string) =>
    database.first<Category>(SELECT_BY_KEY, [normalizeKey(name)]);

  return {
    findByName,

    insert: ({ name, color }, createdAt) =>
      change(() => {
        database.run(INSERT, [name, normalizeKey(name), color, createdAt]);
        return findByName(name)!.id;
      }),

    update: (categoryId, { name, color }) =>
      change(() => database.run(UPDATE, [name, normalizeKey(name), color, categoryId])),

    remove: (categoryId) =>
      change(() => database.run('DELETE FROM category WHERE id = ?', [categoryId])),

    addTracks: (categoryId, trackIds, addedAt) =>
      change(() => database.run(ADD_TRACKS, [addedAt, categoryId, JSON.stringify(trackIds)])),

    removeTracks: (categoryId, trackIds) =>
      change(() => database.run(REMOVE_TRACKS, [categoryId, JSON.stringify(trackIds)])),

    removeAllTracks: (categoryId) =>
      change(() => database.run('DELETE FROM track_category WHERE category_id = ?', [categoryId])),

    subscribe,
  };
}
