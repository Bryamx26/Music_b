import { useRouter } from 'expo-router';
import { memo } from 'react';

import type { CollectionSummary } from '@/domain/collection';
import { STRINGS, collectionName } from '@/strings';
import { Tile } from '@/ui/Tile';
import { tileColorsOf } from '@/ui/tileColors';

import { routeOf } from './collectionRoute';

/** Opens a category, a genre, an artist, an album, or all the tracks. */
export const CollectionTile = memo(function CollectionTile({
  summary,
}: {
  summary: CollectionSummary;
}) {
  const router = useRouter();
  const { collection, artist, trackCount, durationsMs } = summary;
  const { noTrack, trackCountLabel } = STRINGS.library;
  return (
    <Tile
      name={collectionName(summary)}
      detail={artist}
      count={trackCount}
      countLabel={trackCount > 0 ? trackCountLabel(trackCount) : noTrack}
      durationsMs={durationsMs}
      colors={tileColorsOf(summary)}
      onPress={() => router.push(routeOf(collection))}
    />
  );
});
