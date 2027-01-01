import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IconButton } from './Button';
import { Icon } from './Icon';
import { colors, textStyles } from './theme';
import { useFocusOutline } from './useFocusOutline';
import { useIsTextLarge } from './useIsTextLarge';

type TrackRowProps = {
  title: string;
  subtitle: string;
  /** Written duration, such as "3:58". */
  duration: string;
  /** The whole row, as read by a screen reader. */
  label: string;
  isCurrent?: boolean;
  isMissing?: boolean;
  /** Makes it a box to check instead of a track to play. */
  isChecked?: boolean;
  onPress: () => void;
  options?: { label: string; onPress: () => void };
};

export function TrackRow(props: TrackRowProps) {
  const { title, subtitle, duration, label, isCurrent = false, isMissing = false } = props;
  const { isChecked, onPress, options } = props;
  const isCheckable = isChecked !== undefined;
  const lineCount = useIsTextLarge() ? 2 : 1;
  const focus = useFocusOutline();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole={isCheckable ? 'checkbox' : 'button'}
        accessibilityLabel={label}
        accessibilityState={isCheckable ? { checked: isChecked } : { selected: isCurrent }}
        onPress={onPress}
        {...focus.handlers}
        style={({ pressed }) => [styles.track, pressed && styles.pressed, focus.style]}
      >
        {isCheckable && <CheckMark isChecked={isChecked} />}
        <View style={styles.texts}>
          <Text
            numberOfLines={lineCount}
            style={[
              styles.title,
              isCurrent && styles.currentTitle,
              isMissing && styles.missingTitle,
            ]}
          >
            {title}
          </Text>
          <Text numberOfLines={lineCount} style={styles.subtitle}>
            {subtitle}
          </Text>
        </View>
        <Text style={styles.duration}>{duration}</Text>
      </Pressable>
      {options && (
        <IconButton icon="more" iconSize={18} label={options.label} onPress={options.onPress} />
      )}
    </View>
  );
}

function CheckMark({ isChecked }: { isChecked: boolean }) {
  return (
    <View style={[styles.checkMark, isChecked && styles.checked]}>
      {isChecked && <Icon name="check" size={16} color={colors.night} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  track: {
    flex: 1,
    minHeight: 56,
    paddingLeft: 14,
    paddingRight: 10,
    paddingVertical: 7,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: { backgroundColor: colors.pressed },
  texts: { flex: 1 },
  title: { ...textStyles.rowTitle, color: colors.white },
  currentTitle: { color: colors.needle },
  missingTitle: { color: colors.gray },
  subtitle: { ...textStyles.secondary, color: colors.gray },
  duration: { ...textStyles.label, color: colors.gray, fontVariant: ['tabular-nums'] },
  checkMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.white, borderColor: colors.white },
});
