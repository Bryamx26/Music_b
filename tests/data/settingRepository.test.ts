import { prepareDatabase } from '@/data/migrations';
import { createSettingRepository } from '@/data/settingRepository';
import { DEFAULT_PLAY_MODE } from '@/domain/playOrder';

import { openNodeDatabase } from '../support/nodeDatabase';

describe('setting repository', () => {
  const setUp = () => {
    const database = openNodeDatabase();
    prepareDatabase(database);
    return { database, settings: createSettingRepository(database) };
  };

  it('starts with 100 MB, and without shuffle or repeat', () => {
    const { settings } = setUp();
    expect(settings.maxFileBytes()).toBe(100_000_000);
    expect(settings.playMode()).toEqual({ isShuffled: false, repeat: 'off' });
  });

  it('gives back what was saved last, to another repository too', () => {
    const { database, settings } = setUp();
    settings.saveMaxFileBytes(500_000_000);
    settings.saveMaxFileBytes(50_000_000);
    settings.savePlayMode({ isShuffled: true, repeat: 'all' });
    settings.savePlayMode({ isShuffled: true, repeat: 'one' });

    const reopened = createSettingRepository(database);
    expect(reopened.maxFileBytes()).toBe(50_000_000);
    expect(reopened.playMode()).toEqual({ isShuffled: true, repeat: 'one' });
  });

  it('falls back to the default mode when the stored one is unknown', () => {
    const { database, settings } = setUp();
    settings.savePlayMode({ isShuffled: true, repeat: 'all' });
    database.run("UPDATE setting SET value = 'sideways' WHERE key IN ('shuffle', 'repeat')");

    expect(settings.playMode()).toEqual(DEFAULT_PLAY_MODE);
  });
});
