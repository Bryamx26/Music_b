import { StyleSheet, Text, View } from 'react-native';

import { IconButton } from './Button';
import { colors, textStyles } from './theme';

type TitleBarProps = { title: string; backLabel: string; onBack: () => void };

/** Top of a screen that was opened from another one. */
export function TitleBar({ title, backLabel, onBack }: TitleBarProps) {
  return (
    <View style={styles.bar}>
      <IconButton icon="back" iconSize={18} label={backLabel} variant="outlined" onPress={onBack} />
      <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  title: { ...textStyles.screenTitle, flex: 1, color: colors.white },
});
