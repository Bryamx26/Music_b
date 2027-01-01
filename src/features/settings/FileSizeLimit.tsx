import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStore } from 'zustand';

import { MAX_FILE_BYTES_CHOICES } from '@/domain/importLimits';
import { useServices } from '@/services/ServicesContext';
import { STRINGS, countMegabytes } from '@/strings';
import { ChoiceButton } from '@/ui/Button';
import { colors, radii, textStyles } from '@/ui/theme';

type FileSizeLimitProps = PropsWithChildren<{ onChoose?: (maxFileBytes: number) => void }>;

/** Lets the user choose the largest file that an import accepts. The children go below the choices. */
export function FileSizeLimit({ onChoose, children }: FileSizeLimitProps) {
  const { settings } = useServices();
  const limitBytes = useStore(settings.store, (state) => state.maxFileBytes);

  function choose(maxFileBytes: number) {
    settings.chooseMaxFileBytes(maxFileBytes);
    onChoose?.(maxFileBytes);
  }

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.heading}>
        {STRINGS.settings.maxFileSize}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.choices}>
        {MAX_FILE_BYTES_CHOICES.map((choiceBytes) => (
          <ChoiceButton
            key={choiceBytes}
            text={String(countMegabytes(choiceBytes))}
            label={STRINGS.settings.megabytes(countMegabytes(choiceBytes))}
            isChosen={choiceBytes === limitBytes}
            onPress={() => choose(choiceBytes)}
          />
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 14, borderRadius: radii.tile, backgroundColor: colors.panel },
  heading: { ...textStyles.body, color: colors.white },
  choices: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
});
