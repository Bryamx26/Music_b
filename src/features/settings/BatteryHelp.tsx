import { Linking, StyleSheet, Text } from 'react-native';

import { STRINGS } from '@/strings';
import { BottomSheet } from '@/ui/BottomSheet';
import { Button } from '@/ui/Button';
import { colors, textStyles } from '@/ui/theme';

type BatteryHelpProps = { isOpen: boolean; onClose: () => void };

/** Some phones stop the apps that play music: only the user can forbid it, in the settings of Android. */
export function BatteryHelp({ isOpen, onClose }: BatteryHelpProps) {
  const { explanation, openSettings } = STRINGS.battery;
  return (
    <BottomSheet
      isOpen={isOpen}
      title={STRINGS.settings.battery}
      closeLabel={STRINGS.close}
      onClose={onClose}
    >
      {explanation.map((paragraph) => (
        <Text key={paragraph} style={styles.paragraph}>
          {paragraph}
        </Text>
      ))}
      <Button
        label={openSettings}
        onPress={() => {
          onClose();
          void Linking.openSettings();
        }}
        style={styles.button}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  paragraph: { ...textStyles.body, color: colors.gray },
  button: { minHeight: 54 },
});
