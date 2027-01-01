import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { LinearDial } from './Dial';
import type { IconName } from './Icon';
import { colors, textStyles } from './theme';

type Action = { label: string; icon?: IconName; onPress: () => void };

export type EmptyStateProps = {
  title: string;
  body?: string;
  action?: Action;
  /** Less usual than the first one. */
  otherAction?: Action;
};

/** A dial that is off, a sentence, and what to do next. */
export function EmptyState({ title, body, action, otherAction }: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <LinearDial fraction={null} width={260} />
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {body && <Text style={styles.body}>{body}</Text>}
      <View style={styles.actions}>
        {action && <Button {...action} />}
        {otherAction && <Button {...otherAction} isOutlined />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 8, paddingHorizontal: 24 },
  title: { ...textStyles.sectionTitle, color: colors.white, textAlign: 'center', marginTop: 12 },
  body: { ...textStyles.body, color: colors.gray, textAlign: 'center' },
  actions: { alignItems: 'center', gap: 10, marginTop: 16 },
});
