import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatClock } from '@/domain/time';
import { PagedTracks } from '@/features/library/PagedTracks';
import { useCategoryOfRoute } from '@/features/library/useCollection';
import { useDebounced } from '@/features/library/useDebounced';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import { STRINGS, speakDuration } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { Button } from '@/ui/Button';
import { EmptyState } from '@/ui/EmptyState';
import { SearchField } from '@/ui/SearchField';
import { TitleBar } from '@/ui/TitleBar';
import { TrackRow } from '@/ui/TrackRow';
import { backdrops, colors, spacing } from '@/ui/theme';

/** Checks the tracks that a category does not hold yet, then adds them all at once. */
export function AddTracksScreen() {
  const { goBack } = useScreenMoves();
  const insets = useSafeAreaInsets();
  const { categoryEditor } = useServices();
  const category = useCategoryOfRoute();
  const [text, setText] = useState('');
  const searchedText = useDebounced(text).trim();
  // Kept from one search to the next.
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<number>>(new Set());
  if (!category) return <Backdrop halos={backdrops.form} />;

  const toggle = (trackId: number) => {
    // It hides the button that adds them.
    Keyboard.dismiss();
    const ids = new Set(checkedIds);
    if (!ids.delete(trackId)) ids.add(trackId);
    setCheckedIds(ids);
  };
  const addChecked = () => {
    categoryEditor.addTracks(category.id, [...checkedIds]);
    goBack();
  };
  const { noneChosen, confirm, nothingLeft, nothingLeftBody, title } = STRINGS.addTracks;

  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.form} />
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <TitleBar
          title={title(category.details.name ?? '')}
          backLabel={STRINGS.back}
          onBack={goBack}
        />
        <SearchField
          label={STRINGS.search.field}
          clearLabel={STRINGS.search.clear}
          value={text}
          onChangeText={setText}
        />
      </View>
      <PagedTracks
        list={{ type: 'outside', categoryId: category.id, text: searchedText }}
        extraData={checkedIds}
        empty={
          <View style={styles.empty}>
            {searchedText === '' ? (
              <EmptyState title={nothingLeft} body={nothingLeftBody} />
            ) : (
              <EmptyState
                title={STRINGS.search.noResult(searchedText)}
                body={STRINGS.search.noResultAdvice}
              />
            )}
          </View>
        }
        renderTrack={({ id, title: trackTitle, artist, durationMs }) => {
          const subtitle = artist ?? STRINGS.unknownArtist;
          return (
            <TrackRow
              title={trackTitle}
              subtitle={subtitle}
              duration={formatClock(durationMs)}
              label={`${trackTitle}, ${subtitle}, ${speakDuration(durationMs)}`}
              isChecked={checkedIds.has(id)}
              onPress={() => toggle(id)}
            />
          );
        }}
        action={
          <Button
            label={checkedIds.size > 0 ? confirm(checkedIds.size) : noneChosen}
            disabled={checkedIds.size === 0}
            onPress={addChecked}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  top: { paddingHorizontal: spacing.screen, paddingBottom: 10, gap: 14 },
  empty: { paddingVertical: 48 },
});
