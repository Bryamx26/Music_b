import { StyleSheet, Text } from 'react-native';

import { STRINGS } from '@/strings';
import { colors, spacing, textStyles } from '@/ui/theme';

export function PickerFailure() {
  return (
    <Text accessibilityRole="alert" style={styles.alert}>
      {STRINGS.library.pickerFailed}
    </Text>
  );
}

const styles = StyleSheet.create({
  // On a dark background: a halo would make this color hard to read.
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
