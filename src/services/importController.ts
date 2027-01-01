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
  /** Lets the user choose files, then imports them in the background. Returns how many were chosen. */
  pickAndImport(): Promise<Result<number, 'PICKER_FAILED'>>;
};

export function createImportController(
  picker: FilePicker,
  importService: ImportService,
): ImportController {
  const store = createStore<ImportState>(() => ({ status: 'idle' }));

  async function pick(): Promise<Result<PickedFile[], 'PICKER_FAILED'>> {
    try {
      return ok(await picker.pickAudioFiles());
    } catch {
      return fail('PICKER_FAILED');
    }
  }

  async function run(files: readonly PickedFile[]): Promise<void> {
    const report = await importService.importFiles(files, (progress) =>
      store.setState({ status: 'running', progress }, true),
    );
    store.setState({ status: 'done', report }, true);
  }

  return {
    store,
    async pickAndImport() {
      const picked = await pick();
      if (!picked.ok) return picked;
      if (picked.value.length > 0) void run(picked.value);
      return ok(picked.value.length);
    },
  };
}
