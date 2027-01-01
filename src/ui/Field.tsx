import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, textStyles } from './theme';

/** Longer than any real name, and short enough for the database and the screens. */
const MAX_TEXT_LENGTH = 200;

type FieldProps = Pick<TextInputProps, 'value' | 'onChangeText' | 'autoFocus' | 'placeholder'> & {
  label: string;
  /** What is wrong with the text, and what to do. */
  problem?: string | null;
};

/** One line of text, with its label above and its problem below. */
export function Field({ label, problem, ...input }: FieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label} importantForAccessibility="no">
        {label}
      </Text>
      <TextInput
        {...input}
        accessibilityLabel={label}
        accessibilityHint={problem ?? undefined}
        maxLength={MAX_TEXT_LENGTH}
        placeholderTextColor={colors.gray}
        selectionColor={colors.needle}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={[styles.input, problem && styles.wrongInput, isFocused && styles.focusedInput]}
      />
      {problem && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.problem}>
          {problem}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: { ...textStyles.label, color: colors.gray, paddingHorizontal: 20 },
  input: {
    ...textStyles.rowTitle,
    lineHeight: undefined,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.field,
    color: colors.white,
  },
  wrongInput: { borderColor: colors.alert },
  focusedInput: { borderColor: colors.needle },
  // On a dark background: a halo would make this color hard to read.
  problem: {
    ...textStyles.secondary,
    alignSelf: 'flex-start',
    color: colors.alert,
    backgroundColor: colors.field,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 18,
    overflow: 'hidden',
  },
});
