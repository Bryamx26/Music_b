import { StyleSheet, Text } from 'react-native';
import { useStore } from 'zustand';

import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { colors, textStyles } from '@/ui/theme';

/** How much music the chosen limit stands for. */
export function LimitNote() {
  const limitBytes = useStore(useServices().settings.store, ({ maxFileBytes }) => maxFileBytes);
  return (
    <Text accessibilityLiveRegion="polite" style={styles.note}>
      {STRINGS.settings.limitNote(limitBytes)}
    </Text>
  );
}

const styles = StyleSheet.create({
  note: { ...textStyles.label, color: colors.gray },
});
