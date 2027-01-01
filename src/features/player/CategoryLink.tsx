import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Category } from '@/domain/category';
import { STRINGS } from '@/strings';
import { colors, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';

import { CATEGORY_LINE_HEIGHT } from './playerLayout';

const TOUCH_MARGIN = { top: 12, bottom: 12 };

/** The category that plays: its color, its name, and the way to its screen. */
export function CategoryLink({ category: { id, name, color } }: { category: Category }) {
  const router = useRouter();
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={STRINGS.player.openCategory(name)}
      hitSlop={TOUCH_MARGIN}
      onPress={() => router.dismissTo(`/category/${id}`)}
      {...focus.handlers}
      style={({ pressed }) => [styles.link, pressed && styles.pressed, focus.style]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: CATEGORY_LINE_HEIGHT,
    maxWidth: '100%',
    paddingHorizontal: 8,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { ...textStyles.body, flexShrink: 1, color: colors.white },
  pressed: { opacity: 0.7 },
});
