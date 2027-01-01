import { useLocalSearchParams } from 'expo-router';

import { CollectionScreen } from './CollectionScreen';
import { collectionFromRoute } from './collectionRoute';
import { useCollection } from './useCollection';

/** A genre, an artist or an album. None of them exists without any track. */
export function NamedCollectionScreen() {
  const { type = '', id = '' } = useLocalSearchParams<{ type: string; id: string }>();
  const details = useCollection(collectionFromRoute(type, id));
  return <CollectionScreen details={details} />;
}
