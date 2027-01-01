import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { TrackList } from '@/domain/collection';
import type { Track } from '@/domain/track';
import { ListBar } from '@/features/player/ListBar';

import { useTrackPages } from './useTrackPages';

/** In screens: a fast scroll must not reach the end of what has been read. */
const READING_DISTANCE = 3;

type PagedTracksProps = {
  list: TrackList;
  header?: ReactElement;
  /** Takes the place of the rows of an empty list. */
  empty?: ReactElement;
  renderTrack: (track: Track) => ReactElement;
  /** What the rows depend on, besides their track. */
  extraData?: unknown;
  /** Main button of the screen, under the mini-player. It takes the place of the tabs. */
  action?: ReactElement;
};

/** Every list of tracks of the app, above the mini-player. */
export function PagedTracks(props: PagedTracksProps) {
  const { list, header, empty, renderTrack, extraData, action } = props;
  const insets = useSafeAreaInsets();
  const { tracks, loadMore } = useTrackPages(list);
  const [barHeight, setBarHeight] = useState(0);
  const flashList = useRef<FlashListRef<Track>>(null);

  // Another list starts from its top.
  const listKey = JSON.stringify(list);
  useEffect(() => {
    flashList.current?.scrollToOffset({ offset: 0, animated: false });
  }, [listKey]);

  return (
    <View style={styles.container}>
      <FlashList
        ref={flashList}
        data={tracks}
        extraData={extraData}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => renderTrack(item)}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        onEndReached={loadMore}
        onEndReachedThreshold={READING_DISTANCE}
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: Math.max(barHeight, insets.bottom) + 16 }}
      />
      <ListBar tab={action ? undefined : 'library'} action={action} onHeightChange={setBarHeight} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
