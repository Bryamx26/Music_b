import { FlashList } from '@shopify/flash-list';
import { useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CATALOG_STYLES, type CatalogAlbum } from '@/domain/catalog';
import { ListBar } from '@/features/player/ListBar';
import type { CatalogSearch, NextPage, SearchResults } from '@/services/catalogSearch';
import { STRINGS, describeCatalogProblem } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { Button } from '@/ui/Button';
import { Delayed } from '@/ui/Delayed';
import { EmptyState } from '@/ui/EmptyState';
import { Pill } from '@/ui/Pill';
import { SearchField } from '@/ui/SearchField';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';
import { useIsTextLarge } from '@/ui/useIsTextLarge';

import { AlbumTile, WaitingTile } from './AlbumTile';
import { CatalogFailure } from './CatalogFailure';
import { useCatalogSearch } from './useCatalogSearch';

/** In screens: the next page is asked for before the end shows. */
const READING_DISTANCE = 1;
const WAITING_TILES = ['1', '2', '3', '4'];

/** Free music on the network. The phone only keeps what the user downloads. */
export function CatalogScreen() {
  const insets = useSafeAreaInsets();
  const { search, text, results } = useCatalogSearch();
  const [barHeight, setBarHeight] = useState(0);
  const isFound = results.status === 'found';
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.catalog} />
      <FlashList
        data={isFound ? results.albums : NO_ALBUMS}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <AlbumTile album={item} />}
        ListHeaderComponent={
          <CatalogHeader
            text={text}
            albumCount={isFound ? results.total : 0}
            onChangeText={search.type}
          />
        }
        ListEmptyComponent={<BeforeAlbums search={search} text={text} results={results} />}
        ListFooterComponent={
          isFound ? <NextAlbums nextPage={results.nextPage} onRetry={search.loadMore} /> : null
        }
        onEndReached={() => {
          // A page that has failed waits for the user.
          if (isFound && results.nextPage.status === 'ready') search.loadMore();
        }}
        onEndReachedThreshold={READING_DISTANCE}
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: Math.max(barHeight, insets.bottom) + 16,
        }}
      />
      <ListBar tab="catalog" onHeightChange={setBarHeight} />
    </View>
  );
}

const NO_ALBUMS: readonly CatalogAlbum[] = [];

type CatalogHeaderProps = {
  text: string;
  albumCount: number;
  onChangeText: (text: string) => void;
};

function CatalogHeader({ text, albumCount, onChangeText }: CatalogHeaderProps) {
  const { title, subtitle, field } = STRINGS.catalog;
  const isTextLarge = useIsTextLarge();
  const note = albumCount > 0 ? STRINGS.catalog.albumCount(albumCount) : undefined;
  return (
    <View style={styles.header}>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <SearchField
        label={field}
        clearLabel={STRINGS.search.clear}
        value={text}
        onChangeText={onChangeText}
        note={isTextLarge ? undefined : note}
      />
      {isTextLarge && note && (
        <Text accessibilityLiveRegion="polite" style={styles.subtitle}>
          {note}
        </Text>
      )}
    </View>
  );
}

type BeforeAlbumsProps = { search: CatalogSearch; text: string; results: SearchResults };

/** Takes the place of the albums as long as there are none. */
function BeforeAlbums({ search, text, results }: BeforeAlbumsProps) {
  switch (results.status) {
    case 'none':
      return <Styles onChoose={search.search} />;
    case 'loading':
      return <WaitingAlbums />;
    case 'failed':
      return <CatalogFailure problem={results.problem} onRetry={() => search.search(text)} />;
    case 'found':
      return (
        <View style={styles.message} accessibilityLiveRegion="polite">
          <EmptyState
            title={STRINGS.catalog.noResult(results.searchedText)}
            body={STRINGS.catalog.noResultAdvice}
          />
        </View>
      );
  }
}

function Styles({ onChoose }: { onChoose: (text: string) => void }) {
  return (
    <View style={styles.styles}>
      <Text accessibilityRole="header" style={styles.stylesHeading}>
        {STRINGS.catalog.stylesHeading}
      </Text>
      <View style={styles.pills}>
        {CATALOG_STYLES.map((style) => (
          <Pill
            key={style}
            role="button"
            label={STRINGS.catalog.styles[style]}
            onPress={() => {
              Keyboard.dismiss();
              onChoose(style);
            }}
          />
        ))}
      </View>
    </View>
  );
}

function WaitingAlbums() {
  return (
    <Delayed>
      <View
        accessible
        accessibilityLabel={STRINGS.catalog.loading}
        accessibilityLiveRegion="polite"
      >
        {WAITING_TILES.map((key) => (
          <WaitingTile key={key} />
        ))}
      </View>
    </Delayed>
  );
}

/** What follows the last album that is known. */
function NextAlbums({ nextPage, onRetry }: { nextPage: NextPage; onRetry: () => void }) {
  if (nextPage.status === 'loading') return <WaitingTile />;
  if (nextPage.status !== 'failed') return null;
  return (
    <View style={styles.nextFailure}>
      <Text accessibilityLiveRegion="polite" style={styles.nextProblem}>
        {describeCatalogProblem(nextPage.problem)}
      </Text>
      {nextPage.problem.code !== 'TOO_MANY_REQUESTS' && (
        <Button label={STRINGS.retry} isOutlined onPress={onRetry} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  header: { paddingHorizontal: spacing.screen, paddingBottom: 14, gap: 14 },
  title: { ...textStyles.screenTitle, color: colors.white },
  subtitle: { ...textStyles.label, color: colors.gray, marginTop: 2 },
  message: { paddingVertical: 40 },
  styles: { paddingHorizontal: spacing.screen, paddingTop: 10, gap: 14 },
  stylesHeading: { ...textStyles.rowTitle, color: colors.white },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nextFailure: { alignItems: 'center', gap: 12, paddingVertical: 16, paddingHorizontal: 34 },
  nextProblem: { ...textStyles.body, color: colors.gray, textAlign: 'center' },
});
