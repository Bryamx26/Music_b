import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';

import type { Collection, CollectionDetails } from '@/domain/collection';
import type { LibraryReader } from '@/domain/ports';

import { idFromRoute } from './collectionRoute';
import { useLibraryReading } from './useLibraryReading';

/**
 * The collection of a screen. Once it is gone, with its last track for example, the result is `null`
 * and the screen gives way to the library. `null` also stands for an address that leads nowhere.
 */
export function useCollection(collection: Collection | null): CollectionDetails | null {
  const router = useRouter();
  const key = JSON.stringify(collection);
  // The same object as long as it is the same collection.
  const wanted = useMemo(() => JSON.parse(key) as Collection | null, [key]);
  const details = useLibraryReading(
    useCallback((library: LibraryReader) => wanted && library.findCollection(wanted), [wanted]),
  );
  const isGone = details === null;

  useEffect(() => {
    if (isGone) router.dismissTo('/');
  }, [isGone, router]);

  return details;
}

/** The category whose id is in the address of the screen. */
export function useCategoryOfRoute(): { id: number; details: CollectionDetails } | null {
  const id = idFromRoute(useLocalSearchParams<{ id: string }>().id);
  const details = useCollection(id === null ? null : { type: 'category', id });
  return details && id !== null ? { id, details } : null;
}
