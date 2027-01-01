import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { IconButton } from './Button';
import { Icon } from './Icon';
import { MIN_TOUCH_SIZE, colors, textStyles } from './theme';

const MAX_TEXT_LENGTH = 100;

type SearchFieldProps = {
  label: string;
  clearLabel: string;
  value: string;
  onChangeText: (text: string) => void;
  autoFocus?: boolean;
  /** Short result of the search, at the end of the field. */
  note?: string;
};

export function SearchField({ label, clearLabel, value, ...props }: SearchFieldProps) {
  const { onChangeText, autoFocus, note } = props;
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View style={[styles.field, isFocused && styles.focused]}>
      <Icon name="search" size={20} color={colors.white} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.gray}
        selectionColor={colors.needle}
        value={value}
        onChangeText={onChangeText}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        maxLength={MAX_TEXT_LENGTH}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={styles.input}
      />
      {note && (
        <Text numberOfLines={1} accessibilityLiveRegion="polite" style={styles.note}>
          {note}
        </Text>
      )}
      {value.length > 0 && (
        <IconButton
          icon="close"
          iconSize={16}
          label={clearLabel}
          onPress={() => onChangeText('')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 52,
    paddingLeft: 16,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  focused: { borderColor: colors.needle },
  input: {
    ...textStyles.rowTitle,
    lineHeight: undefined,
    flex: 1,
    minHeight: MIN_TOUCH_SIZE,
    paddingVertical: 0,
    color: colors.white,
  },
  note: { ...textStyles.secondary, color: colors.gray },
});
