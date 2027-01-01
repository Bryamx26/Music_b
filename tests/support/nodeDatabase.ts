import { DatabaseSync } from 'node:sqlite';

import type { SqlDatabase, SqlValue } from '@/data/sqlDatabase';

/** The SQLite of Node behind the interface used by the app. */
export function openNodeDatabase(path = ':memory:'): SqlDatabase & { close(): void } {
  const database = new DatabaseSync(path);
  return {
    execute: (sql) => database.exec(sql),
    run: (sql, params = []) => {
      database.prepare(sql).run(...params);
    },
    all: <Row>(sql: string, params: readonly SqlValue[] = []) =>
      database.prepare(sql).all(...params) as Row[],
    first: <Row>(sql: string, params: readonly SqlValue[] = []) =>
      (database.prepare(sql).get(...params) as Row | undefined) ?? null,
    transaction(work) {
      database.exec('BEGIN');
      try {
        work();
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    close: () => database.close(),
  };
}
