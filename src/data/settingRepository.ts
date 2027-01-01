import { parseMaxFileBytes } from '../domain/importLimits';
import { parsePlayMode } from '../domain/playOrder';
import type { SettingRepository } from '../domain/ports';
import type { SqlDatabase } from './sqlDatabase';

const KEYS = { maxFileBytes: 'max_file_bytes', shuffle: 'shuffle', repeat: 'repeat' } as const;
type SettingKey = (typeof KEYS)[keyof typeof KEYS];

const SELECT_VALUE = 'SELECT value FROM setting WHERE key = ?';

const SAVE_VALUE = `
  INSERT INTO setting (key, value) VALUES (?, ?)
  ON CONFLICT (key) DO UPDATE SET value = excluded.value`;

export function createSettingRepository(database: SqlDatabase): SettingRepository {
  const read = (key: SettingKey) =>
    database.first<{ value: string }>(SELECT_VALUE, [key])?.value ?? null;
  const save = (key: SettingKey, value: string) => database.run(SAVE_VALUE, [key, value]);

  return {
    maxFileBytes: () => parseMaxFileBytes(read(KEYS.maxFileBytes)),

    saveMaxFileBytes: (maxFileBytes) => save(KEYS.maxFileBytes, String(maxFileBytes)),

    playMode: () => parsePlayMode({ shuffle: read(KEYS.shuffle), repeat: read(KEYS.repeat) }),

    savePlayMode: ({ isShuffled, repeat }) =>
      database.transaction(() => {
        save(KEYS.shuffle, isShuffled ? 'on' : 'off');
        save(KEYS.repeat, repeat);
      }),
  };
}
