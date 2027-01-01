import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, textStyles } from './theme';

type TrackRowProps = {
  title: string;
  subtitle: string;
  /** Written duration, such as "3:58". */
  duration: string;
  /** The whole row, as read by a screen reader. */
  label: string;
  isCurrent: boolean;
  isMissing: boolean;
  onPress: () => void;
};

export function TrackRow(props: TrackRowProps) {
  const { title, subtitle, duration, label, isCurrent, isMissing, onPress } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isCurrent }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.texts}>
        <Text
          numberOfLines={1}
          style={[styles.title, isCurrent && styles.currentTitle, isMissing && styles.missingTitle]}
        >
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.subtitle}>
          {subtitle}
        </Text>
      </View>
      <Text style={styles.subtitle}>{duration}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    paddingVertical: 9,
    paddingHorizontal: spacing.screen,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: { backgroundColor: colors.pressed },
  texts: { flex: 1 },
  title: { ...textStyles.body, color: colors.white },
  currentTitle: { color: colors.needle },
  missingTitle: { color: colors.gray },
  subtitle: { ...textStyles.secondary, color: colors.gray },
});
