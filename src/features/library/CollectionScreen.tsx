import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CollectionDetails } from '@/domain/collection';
import { Backdrop } from '@/ui/Backdrop';
import { EmptyState, type EmptyStateProps } from '@/ui/EmptyState';
import { backdrops, colors } from '@/ui/theme';

import { CollectionHeader } from './CollectionHeader';
import { PlayableTracks } from './PlayableTracks';

type CollectionScreenProps = {
  /** `null` for a collection that is gone: the screen is about to close. */
  details: CollectionDetails | null;
  /** Buttons at the top of the screen. */
  actions?: ReactNode;
  /** Omitted when the collection disappears with its last track. */
  empty?: EmptyStateProps;
};

/** Every set of tracks of the library: a category, a genre, an artist, an album, or all of them. */
export function CollectionScreen({ details, actions, empty }: CollectionScreenProps) {
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.collection} />
      {details && (
        <PlayableTracks
          list={details.collection}
          header={<CollectionHeader details={details}>{actions}</CollectionHeader>}
          empty={
            empty && (
              <View style={styles.empty}>
                <EmptyState {...empty} />
              </View>
            )
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  empty: { paddingVertical: 48 },
});
