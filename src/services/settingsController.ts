import { createStore, type StoreApi } from 'zustand/vanilla';

import type { SettingRepository } from '../domain/ports';

export type SettingsState = { maxFileBytes: number };

export type SettingsController = {
  store: StoreApi<SettingsState>;
  /** For the next imports only: the tracks already there are kept, whatever their size. */
  chooseMaxFileBytes(maxFileBytes: number): void;
};

export function createSettingsController(settings: SettingRepository): SettingsController {
  const store = createStore<SettingsState>(() => ({ maxFileBytes: settings.maxFileBytes() }));
  return {
    store,
    chooseMaxFileBytes(maxFileBytes) {
      settings.saveMaxFileBytes(maxFileBytes);
      store.setState({ maxFileBytes });
    },
  };
}
