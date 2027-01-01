import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { LinearDial } from './Dial';
import type { IconName } from './Icon';
import { colors, textStyles } from './theme';

export type EmptyStateProps = {
  title: string;
  body: string;
  action?: { label: string; icon?: IconName; onPress: () => void };
};

/** A dial that is off, a sentence, and what to do next. */
export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <LinearDial fraction={null} width={260} />
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.body}>{body}</Text>
      {action && (
        <Button
          label={action.label}
          icon={action.icon}
          onPress={action.onPress}
          style={styles.action}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  title: { ...textStyles.sectionTitle, color: colors.white, textAlign: 'center', marginTop: 12 },
  body: { ...textStyles.body, color: colors.gray, textAlign: 'center' },
  action: { marginTop: 16 },
});
