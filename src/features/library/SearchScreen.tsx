import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { ListBar } from '@/features/player/ListBar';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { IconButton } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { SearchField } from '@/ui/SearchField';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

import { PlayableTracks } from './PlayableTracks';
import { useDebounced } from './useDebounced';

/** Looks for tracks while the user types. A screen of its own, so that "back" closes it. */
export function SearchScreen() {
  const { goBack, switchTo } = useScreenMoves();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const searchedText = useDebounced(text).trim();

  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.form} />
      <View style={[styles.bar, { paddingTop: insets.top + 12 }]}>
        <IconButton
          icon="back"
          iconSize={18}
          label={STRINGS.back}
          variant="outlined"
          onPress={goBack}
        />
        <SearchField
          label={STRINGS.search.field}
          clearLabel={STRINGS.search.clear}
          value={text}
          onChangeText={setText}
          autoFocus
        />
      </View>
      {searchedText === '' ? (
        <View style={styles.beforeSearch}>
          <Text style={styles.hint}>{STRINGS.search.hint}</Text>
          <ListBar tab="library" onHeightChange={noList} />
        </View>
      ) : (
        <PlayableTracks
          list={{ type: 'search', text: searchedText }}
          empty={
            <View style={styles.empty} accessibilityLiveRegion="polite">
              <EmptyState
                title={STRINGS.search.noResult(searchedText)}
                body={STRINGS.search.noResultAdvice}
                action={{
                  label: STRINGS.search.searchCatalog,
                  icon: 'search',
                  onPress: () => switchTo({ pathname: '/catalog', params: { text: searchedText } }),
                }}
              />
            </View>
          }
        />
      )}
    </View>
  );
}

/** Nothing scrolls behind the bar. */
function noList() {}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.screen,
    paddingBottom: 12,
  },
  beforeSearch: { flex: 1 },
  hint: { ...textStyles.body, color: colors.gray, paddingHorizontal: 34, paddingTop: 8 },
  empty: { paddingVertical: 48 },
});
