import { parseMaxFileBytes } from '../domain/importLimits';
import type { SettingRepository } from '../domain/ports';
import type { SqlDatabase } from './sqlDatabase';

const MAX_FILE_BYTES_KEY = 'max_file_bytes';

export function createSettingRepository(database: SqlDatabase): SettingRepository {
  return {
    maxFileBytes() {
      const row = database.first<{ value: string }>('SELECT value FROM setting WHERE key = ?', [
        MAX_FILE_BYTES_KEY,
      ]);
      return parseMaxFileBytes(row?.value ?? null);
    },
  };
}
