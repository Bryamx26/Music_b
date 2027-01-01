import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { LibraryReader } from '@/domain/ports';
import { useLibraryReading } from '@/features/library/useLibraryReading';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { Pill } from '@/ui/Pill';
import { colors, textStyles } from '@/ui/theme';
import { tileColorsFrom } from '@/ui/tileColors';

type CategoryPillsProps = { heading: string; trackIds: readonly number[] };

/** One pill per category, selected when it holds all these tracks. A touch files them, or not. */
export function CategoryPills({ heading, trackIds }: CategoryPillsProps) {
  const { open } = useScreenMoves();
  const { categoryEditor } = useServices();
  // The same tracks may come in a new array: only their ids count.
  const key = trackIds.join();
  const categories = useLibraryReading(
    useCallback(
      (library: LibraryReader) =>
        library.listCategories(key === '' ? [] : key.split(',').map(Number)),
      [key],
    ),
  );

  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.heading}>
        {heading}
      </Text>
      <View style={styles.pills}>
        {categories.map(({ id, name, color, isHoldingAll }) => (
          <Pill
            key={id}
            role="checkbox"
            label={name}
            tile={tileColorsFrom(color)}
            isSelected={isHoldingAll}
            onPress={() =>
              isHoldingAll
                ? categoryEditor.removeTracks(id, trackIds)
                : categoryEditor.addTracks(id, trackIds)
            }
          />
        ))}
        <Pill
          role="button"
          icon="plus"
          label={STRINGS.category.create}
          onPress={() => open({ pathname: '/category/new', params: { tracks: key } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  heading: { ...textStyles.rowTitle, color: colors.white },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
