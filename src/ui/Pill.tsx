import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { MIN_TOUCH_SIZE, colors, textStyles, type TileColors } from './theme';
import { useFocusOutline } from './useFocusOutline';

type PillProps = {
  label: string;
  /** What a screen reader says instead, when the label alone is not clear. */
  spokenLabel?: string;
  /** One choice among others, several possible choices, or a simple action. */
  role: 'tab' | 'checkbox' | 'button';
  isSelected?: boolean;
  /** Color of a category: a dot, which fills the pill once selected. */
  tile?: TileColors;
  icon?: IconName;
  onPress: () => void;
  style?: ViewStyle;
};

/** Short choice in a row of others. Outlined, then filled once selected. */
export function Pill(props: PillProps) {
  const { label, spokenLabel = label, role, isSelected = false, tile, icon } = props;
  const { onPress, style } = props;
  const focus = useFocusOutline();
  const fill = tile?.base ?? colors.white;
  const ink = isSelected ? (tile?.text ?? colors.night) : colors.white;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={spokenLabel}
      accessibilityState={role === 'checkbox' ? { checked: isSelected } : { selected: isSelected }}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.pill,
        isSelected && { backgroundColor: fill, borderColor: fill },
        pressed && styles.pressed,
        focus.style,
        style,
      ]}
    >
      {tile && <View style={[styles.dot, { backgroundColor: isSelected ? ink : tile.base }]} />}
      {icon && <Icon name={icon} size={14} color={ink} />}
      <Text numberOfLines={1} style={[styles.label, { color: ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: MIN_TOUCH_SIZE,
    maxWidth: '100%',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  dot: { width: 11, height: 11, borderRadius: 6 },
  label: { ...textStyles.body, flexShrink: 1 },
  pressed: { opacity: 0.7 },
});
