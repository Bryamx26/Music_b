import { StyleSheet, Text } from 'react-native';

import { colors, spacing, textStyles } from './theme';

/** What went wrong, in a row of its own. On a dark background: a halo would make it hard to read. */
export function AlertText({ text }: { text: string }) {
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.alert}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  alert: {
    ...textStyles.body,
    color: colors.alert,
    backgroundColor: colors.panel,
    marginHorizontal: spacing.screen,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 29,
  },
});
