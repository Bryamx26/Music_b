import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { prepareDatabase } from '@/data/migrations';
import { SCHEMA_V1 } from '@/data/schema.generated';

import { openNodeDatabase } from '../support/nodeDatabase';

describe('database preparation', () => {
  it('embeds schema.sql as it is (otherwise: npm run schema:embed)', () => {
    expect(SCHEMA_V1).toBe(readFileSync(join(__dirname, '../../src/data/schema.sql'), 'utf8'));
  });

  it('creates version 1 once, with foreign keys on', () => {
    const database = openNodeDatabase();
    prepareDatabase(database);
    database.run("INSERT INTO artist (name, key) VALUES ('Ada', 'ada')");
    prepareDatabase(database);

    expect(database.first('PRAGMA user_version')).toEqual({ user_version: 1 });
    expect(database.first('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
    expect(database.all('SELECT name FROM artist')).toEqual([{ name: 'Ada' }]);
  });

  it('refuses a database written by a newer app', () => {
    const database = openNodeDatabase();
    database.execute('PRAGMA user_version = 99');

    expect(() => prepareDatabase(database)).toThrow(/newer than this app/);
  });
});
