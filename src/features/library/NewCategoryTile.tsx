import { Pressable, StyleSheet, Text } from 'react-native';

import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { STRINGS } from '@/strings';
import { Icon } from '@/ui/Icon';
import { colors, radii, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';

/** An empty place at the end of the categories. */
export function NewCategoryTile() {
  const { open } = useScreenMoves();
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open('/category/new')}
      {...focus.handlers}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed, focus.style]}
    >
      <Text style={styles.label}>{STRINGS.category.create}</Text>
      <Icon name="plus" size={26} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    minHeight: 134,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
    borderRadius: radii.tile,
    borderWidth: 1,
    borderColor: colors.outline,
    justifyContent: 'space-between',
  },
  label: { ...textStyles.body, color: colors.white },
  pressed: { backgroundColor: colors.pressed },
});
