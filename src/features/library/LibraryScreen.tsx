import { FlashList } from '@shopify/flash-list';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CollectionSummary, Section } from '@/domain/collection';
import type { LibraryReader } from '@/domain/ports';
import { PickerFailure } from '@/features/import/PickerFailure';
import { useStartImport } from '@/features/import/useImport';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { ListBar } from '@/features/player/ListBar';
import { NowPlaying } from '@/features/player/NowPlaying';
import { useCurrentTrack } from '@/features/player/usePlayback';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { Button, IconButton } from '@/ui/Button';
import { DotNumber } from '@/ui/DotNumber';
import { EmptyState } from '@/ui/EmptyState';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

import { CollectionTile } from './CollectionTile';
import { NewCategoryTile } from './NewCategoryTile';
import { SectionTabs } from './SectionTabs';
import { useLibraryReading } from './useLibraryReading';

const COLUMN_COUNT = 2;
/** Under this width, the title and its two buttons only fit in a row with a tighter button. */
const NARROW_WIDTH = 380;
const NEW_CATEGORY = 'new category';
type GridItem = CollectionSummary | typeof NEW_CATEGORY;

/** "Ma musique": what plays, then the library as tiles. It never reads the tracks one by one. */
export function LibraryScreen() {
  const insets = useSafeAreaInsets();
  const [section, setSection] = useState<Section>('category');
  const trackCount = useLibraryReading(countTracks);
  const items = useLibraryReading(
    useCallback((library: LibraryReader) => readGrid(library, section), [section]),
  );
  const { startImport, hasPickerFailed } = useStartImport();
  const [barHeight, setBarHeight] = useState(0);
  const { isScrolledOut, onScroll, onLayout } = useScrolledOut();
  const isEmpty = trackCount === 0;

  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.library} />
      <FlashList
        data={isEmpty ? [] : items}
        numColumns={COLUMN_COUNT}
        keyExtractor={keyOf}
        renderItem={({ item, index }) => (
          <View style={index % COLUMN_COUNT === 0 ? styles.leftCell : styles.rightCell}>
            {item === NEW_CATEGORY ? <NewCategoryTile /> : <CollectionTile summary={item} />}
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.top} onLayout={onLayout}>
              <LibraryTitle canSearch={!isEmpty} onImport={startImport} />
              {hasPickerFailed && <PickerFailure />}
              <LibrarySummary trackCount={trackCount} onImport={startImport} />
            </View>
            {!isEmpty && <SectionTabs section={section} onChange={setSection} />}
          </View>
        }
        maintainVisibleContentPosition={{ disabled: true }}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(barHeight, insets.bottom) + 16,
        }}
      />
      <ListBar tab="library" isPlayerShown={isScrolledOut} onHeightChange={setBarHeight} />
    </View>
  );
}

const countTracks = (library: LibraryReader) => library.countTracks();

function readGrid(library: LibraryReader, section: Section): readonly GridItem[] {
  const tiles = library.listSection(section);
  if (section !== 'category') return tiles;
  const allTracks = library.findCollection({ type: 'all' });
  return [...(allTracks ? [allTracks] : []), ...tiles, NEW_CATEGORY];
}

function keyOf(item: GridItem): string {
  return item === NEW_CATEGORY ? item : JSON.stringify(item.collection);
}

/** Tells when the current track, at the top of the page, has left the screen. */
function useScrolledOut() {
  const [topHeight, setTopHeight] = useState(0);
  const [isScrolledOut, setIsScrolledOut] = useState(false);
  return {
    isScrolledOut,
    onLayout: ({ nativeEvent }: LayoutChangeEvent) => setTopHeight(nativeEvent.layout.height),
    onScroll: ({ nativeEvent }: { nativeEvent: { contentOffset: { y: number } } }) =>
      setIsScrolledOut(nativeEvent.contentOffset.y > topHeight),
  };
}

function LibraryTitle({ canSearch, onImport }: { canSearch: boolean; onImport: () => void }) {
  const { open } = useScreenMoves();
  const { width } = useWindowDimensions();
  return (
    <View style={styles.titleBar}>
      <Text accessibilityRole="header" style={styles.title}>
        {STRINGS.library.title}
      </Text>
      <View style={styles.actions}>
        {canSearch && (
          <IconButton
            icon="search"
            iconSize={20}
            label={STRINGS.search.open}
            variant="outlined"
            onPress={() => open('/search')}
          />
        )}
        <Button
          label={STRINGS.library.import}
          icon="plus"
          onPress={onImport}
          style={width < NARROW_WIDTH ? styles.narrowButton : undefined}
        />
      </View>
    </View>
  );
}

type LibrarySummaryProps = { trackCount: number; onImport: () => void };

/** Main number of the page: the time of the current track, or how many there are. */
function LibrarySummary({ trackCount, onImport }: LibrarySummaryProps) {
  const { switchTo } = useScreenMoves();
  const { width } = useWindowDimensions();
  const track = useCurrentTrack();

  if (track) return <NowPlaying track={track} width={width - 2 * spacing.screen} />;
  if (trackCount > 0) return <TrackCount count={trackCount} />;
  return (
    <EmptyState
      title={STRINGS.library.emptyTitle}
      body={STRINGS.library.emptyBody}
      action={{ label: STRINGS.library.import, icon: 'plus', onPress: onImport }}
      otherAction={{ label: STRINGS.library.openCatalog, onPress: () => switchTo('/catalog') }}
    />
  );
}

function TrackCount({ count }: { count: number }) {
  const label = STRINGS.library.trackCountLabel(count);
  return (
    <View style={styles.count}>
      <DotNumber value={String(count)} size={104} label={`${count} ${label}`} />
      <Text style={styles.countLabel} importantForAccessibility="no">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  header: { paddingBottom: 12, gap: 24 },
  top: { gap: 26 },
  titleBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 4,
    rowGap: 8,
    paddingHorizontal: spacing.screen,
  },
  narrowButton: { paddingLeft: 14, gap: 8 },
  title: { ...textStyles.screenTitle, color: colors.white },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  countLabel: { ...textStyles.body, color: colors.gray },
  leftCell: {
    flexGrow: 1,
    paddingLeft: spacing.screen,
    paddingRight: spacing.tileGap / 2,
    paddingBottom: spacing.tileGap,
  },
  rightCell: {
    flexGrow: 1,
    paddingLeft: spacing.tileGap / 2,
    paddingRight: spacing.screen,
    paddingBottom: spacing.tileGap,
  },
});
