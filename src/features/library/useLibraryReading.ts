import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import type { LibraryReader } from '@/domain/ports';
import { useServices } from '@/services/ServicesContext';

/**
 * Reads the library, and again after each change. `read` must only change when it reads something
 * else: see `useCallback`.
 */
export function useLibraryReading<Value>(read: (library: LibraryReader) => Value): Value {
  const { library } = useServices();
  const version = useLibraryVersion();
  // `version` is not read, but makes the last reading out of date.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(library), [read, library, version]);
}

/**
 * Grows with each change of the library. A screen that is hidden only learns about them when it
 * shows again: an import of 100 files behind another screen costs one reading, not 100.
 */
export function useLibraryVersion(): number {
  const { library } = useServices();
  const [version, setVersion] = useState(library.version);

  useFocusEffect(
    useCallback(() => {
      const followLibrary = () => setVersion(library.version());
      followLibrary();
      return library.subscribe(followLibrary);
    }, [library]),
  );
  return version;
}
