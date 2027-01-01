import { useCallback, useMemo } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import type { CatalogAlbumDetails } from '@/domain/catalog';
import { isPending, tracksToDownload } from '@/domain/download';
import type { LibraryReader } from '@/domain/ports';
import { useLibraryReading } from '@/features/library/useLibraryReading';
import { useServices } from '@/services/ServicesContext';

/** What remains to download of an album. Follows the library, the limit and the downloads. */
export function useAlbumDownload({ tracks }: CatalogAlbumDetails) {
  const { settings, downloads } = useServices();
  const limitBytes = useStore(settings.store, ({ maxFileBytes }) => maxFileBytes);
  const knownTracks = useLibraryReading(
    useCallback((library: LibraryReader) => library.findCatalogTracks(tracks), [tracks]),
  );
  // Only changes when a download starts or ends, and not with each part that is received.
  const pendingIds = useStore(
    downloads.store,
    useShallow((state) =>
      tracks.map(({ sourceId }) => sourceId).filter((id) => isPending(state.downloads[id])),
    ),
  );

  const remainingTracks = useMemo(
    () =>
      tracksToDownload(tracks, {
        isKnown: (sourceId) => knownTracks.has(sourceId),
        isOnItsWay: (sourceId) => pendingIds.includes(sourceId),
        limitBytes,
      }),
    [tracks, knownTracks, pendingIds, limitBytes],
  );
  return { limitBytes, knownTracks, pendingIds, remainingTracks };
}
