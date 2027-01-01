import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '@/ui/Icon';
import { colors, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';

type SettingRowProps = { label: string; onPress: () => void };

/** Leads to more about a subject. */
export function SettingRow({ label, onPress }: SettingRowProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, focus.style]}
    >
      <Text style={styles.label}>{label}</Text>
      <Icon name="forward" size={18} color={colors.white} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: { ...textStyles.body, flexShrink: 1, color: colors.white },
  pressed: { backgroundColor: colors.pressed },
});
