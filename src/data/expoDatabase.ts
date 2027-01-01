import { openDatabaseSync } from 'expo-sqlite';

import type { SqlDatabase, SqlValue } from './sqlDatabase';

const DATABASE_FILE = 'library.db';

export function openExpoDatabase(): SqlDatabase {
  const database = openDatabaseSync(DATABASE_FILE);
  return {
    execute: (sql) => database.execSync(sql),
    run: (sql, params = []) => {
      database.runSync(sql, [...params]);
    },
    all: <Row>(sql: string, params: readonly SqlValue[] = []) =>
      database.getAllSync<Row>(sql, [...params]),
    first: <Row>(sql: string, params: readonly SqlValue[] = []) =>
      database.getFirstSync<Row>(sql, [...params]),
    transaction: (work) => database.withTransactionSync(work),
  };
}
