import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { FileSizeLimit } from '@/features/settings/FileSizeLimit';
import { STRINGS } from '@/strings';
import { colors, textStyles } from '@/ui/theme';

/** After a file was too large: changes the limit, then says what to do with the file. */
export function LimitChoice() {
  const [chosenBytes, setChosenBytes] = useState<number | null>(null);
  return (
    <FileSizeLimit onChoose={setChosenBytes}>
      {chosenBytes !== null && (
        <Text accessibilityLiveRegion="polite" style={styles.advice}>
          {STRINGS.importReport.importAgain(chosenBytes)}
        </Text>
      )}
    </FileSizeLimit>
  );
}

const styles = StyleSheet.create({
  advice: { ...textStyles.secondary, color: colors.gray },
});
