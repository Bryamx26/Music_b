import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useStore } from 'zustand';

import type { ImportState } from '@/services/importController';
import { useServices } from '@/services/ServicesContext';

export function useImportState(): ImportState {
  return useStore(useServices().imports.store);
}

/** Opens the file picker, then the screen that follows the import. Or the one already running. */
export function useStartImport() {
  const { imports } = useServices();
  const router = useRouter();
  const [hasPickerFailed, setHasPickerFailed] = useState(false);

  async function startImport() {
    if (imports.store.getState().status === 'running') {
      router.push('/import');
      return;
    }
    setHasPickerFailed(false);
    const started = await imports.pickAndImport();
    if (!started.ok) setHasPickerFailed(true);
    else if (started.value > 0) router.push('/import');
  }

  return { startImport, hasPickerFailed };
}
