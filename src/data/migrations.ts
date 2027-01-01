import { SCHEMA_V1 } from './schema.generated';
import type { SqlDatabase } from './sqlDatabase';

type Migration = { version: number; sql: string };

/** Never edit a published migration: add the next one. */
const MIGRATIONS: readonly Migration[] = [{ version: 1, sql: SCHEMA_V1 }];

const LATEST_VERSION = Math.max(...MIGRATIONS.map(({ version }) => version));

export function prepareDatabase(database: SqlDatabase): void {
  database.execute('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  migrate(database);
}

function migrate(database: SqlDatabase): void {
  const currentVersion = readVersion(database);
  if (currentVersion > LATEST_VERSION) {
    throw new Error(
      `Database version ${currentVersion} is newer than this app, which knows version ${LATEST_VERSION}.`,
    );
  }
  for (const { version, sql } of MIGRATIONS) {
    if (version > currentVersion) {
      database.transaction(() => {
        database.execute(sql);
        database.execute(`PRAGMA user_version = ${version}`);
      });
    }
  }
}

function readVersion(database: SqlDatabase): number {
  return database.first<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
}
