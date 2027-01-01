import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing, textStyles } from './theme';

/** Short message over the top of the screen. Lets touches through. */
export function Notice({ text }: { text: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.position, { top: insets.top + 8 }]} pointerEvents="none">
      <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.notice}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', left: spacing.screen, right: spacing.screen },
  notice: {
    ...textStyles.body,
    color: colors.alert,
    backgroundColor: colors.bar,
    textAlign: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 29,
    overflow: 'hidden',
  },
});
