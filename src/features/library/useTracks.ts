import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import type { Track } from '@/domain/track';
import { useServices } from '@/services/ServicesContext';

/**
 * Tracks of the library, or `null` before the first reading. The database is only read while the
 * screen is visible: an import of 100 files behind another screen costs one reading, not 100.
 */
export function useTracks(): readonly Track[] | null {
  const { library } = useServices();
  const [tracks, setTracks] = useState<readonly Track[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      const readTracks = () => setTracks(library.listAll());
      readTracks();
      return library.subscribe(readTracks);
    }, [library]),
  );
  return tracks;
}
