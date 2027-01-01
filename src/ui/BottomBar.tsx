import { Children, useEffect, type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Fade } from './Fade';
import { colors, radii, spacing } from './theme';

/** How far above the bar the list starts to fade. */
const FADE_HEIGHT = 64;
const SMALLEST_MARGIN = 18;
const MARGIN_ABOVE_ANDROID = 8;

type BottomBarProps = PropsWithChildren<{
  /** Space that the list must leave at its end, so that the bar never hides its last row. */
  onHeightChange: (height: number) => void;
}>;

/**
 * Floating bar over the bottom of a list, above the buttons of Android. Each child is a row: the
 * mini-player, the action of the screen and, later, the tabs. Without any child, there is no bar.
 */
export function BottomBar({ onHeightChange, children }: BottomBarProps) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(SMALLEST_MARGIN, insets.bottom + MARGIN_ABOVE_ANDROID);
  const isEmpty = Children.toArray(children).length === 0;

  useEffect(() => {
    if (isEmpty) onHeightChange(0);
  }, [isEmpty, onHeightChange]);

  if (isEmpty) return null;
  return (
    <View
      style={styles.position}
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => onHeightChange(nativeEvent.layout.height - FADE_HEIGHT)}
    >
      <Fade color={colors.smokeBottom} from={0} to={0.97} end={0.46} />
      <View style={[styles.bar, { marginBottom: bottom }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: FADE_HEIGHT },
  bar: {
    marginHorizontal: spacing.screen,
    padding: 6,
    gap: 6,
    borderRadius: radii.bar,
    backgroundColor: colors.bar,
  },
});
