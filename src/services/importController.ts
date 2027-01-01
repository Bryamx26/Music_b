import { createStore, type StoreApi } from 'zustand/vanilla';

import type { ImportProgress, ImportReport, PickedFile } from '../domain/importReport';
import type { FilePicker } from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import type { ImportService } from './importService';

export type ImportState =
  | { status: 'idle' }
  | { status: 'running'; progress: ImportProgress }
  | { status: 'done'; report: ImportReport };

export type ImportController = {
  store: StoreApi<ImportState>;
  /**
   * Lets the user choose files, then imports them in the background. Returns how many were chosen:
   * none when the picker is already open or an import is running, as there is only one at a time.
   */
  pickAndImport(): Promise<Result<number, 'PICKER_FAILED'>>;
};

export function createImportController(
  picker: FilePicker,
  importService: ImportService,
): ImportController {
  const store = createStore<ImportState>(() => ({ status: 'idle' }));
  let isPickerOpen = false;

  const showProgress = (progress: ImportProgress) =>
    store.setState({ status: 'running', progress }, true);

  async function pick(): Promise<Result<PickedFile[], 'PICKER_FAILED'>> {
    isPickerOpen = true;
    try {
      return ok(await picker.pickAudioFiles());
    } catch {
      return fail('PICKER_FAILED');
    } finally {
      isPickerOpen = false;
    }
  }

  async function run(files: readonly PickedFile[]): Promise<void> {
    showProgress({ doneCount: 0, totalCount: files.length });
    const report = await importService.importFiles(files, showProgress);
    store.setState({ status: 'done', report }, true);
  }

  return {
    store,
    async pickAndImport() {
      if (isPickerOpen || store.getState().status === 'running') return ok(0);
      const picked = await pick();
      if (!picked.ok) return picked;
      if (picked.value.length > 0) void run(picked.value);
      return ok(picked.value.length);
    },
  };
}
