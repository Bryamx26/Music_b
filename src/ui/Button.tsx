import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { MIN_TOUCH_SIZE, colors, textStyles } from './theme';

type ButtonVariant = 'primary' | 'dark';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Shown in a white circle at the end of the button. */
  icon?: IconName;
  style?: ViewStyle;
};

const INK: Record<ButtonVariant, string> = { primary: colors.night, dark: colors.white };
const FILL: Record<ButtonVariant, string> = { primary: colors.white, dark: colors.darkButton };

/** Pill with a text. */
export function Button({ label, onPress, variant = 'primary', icon, style }: ButtonProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: FILL[variant] },
        icon && styles.pillWithIcon,
        pressed && styles.pressed,
        focus.style,
        style,
      ]}
    >
      <Text style={[textStyles.body, { color: INK[variant] }]}>{label}</Text>
      {icon && (
        <View style={styles.iconCircle}>
          <Icon name={icon} size={16} color={colors.night} />
        </View>
      )}
    </Pressable>
  );
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  size?: number;
  iconSize?: number;
  variant?: 'plain' | 'outlined' | 'white';
  disabled?: boolean;
};

/** Circle with an icon. Its label is only read by screen readers. */
export function IconButton(props: IconButtonProps) {
  const { icon, label, onPress, size = MIN_TOUCH_SIZE, iconSize = size / 2 } = props;
  const { variant = 'plain', disabled = false } = props;
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'outlined' && styles.outlined,
        variant === 'white' && styles.white,
        pressed && styles.pressed,
        disabled && styles.disabled,
        focus.style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={variant === 'white' ? colors.night : colors.white} />
    </Pressable>
  );
}

/** Keyboard and switch users see which button is selected. */
function useFocusOutline() {
  const [isFocused, setIsFocused] = useState(false);
  return {
    handlers: { onFocus: () => setIsFocused(true), onBlur: () => setIsFocused(false) },
    style: isFocused && styles.focused,
  };
}

const styles = StyleSheet.create({
  pill: {
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 29,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillWithIcon: { gap: 12, paddingLeft: 18, paddingRight: 5, paddingVertical: 5 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: { alignItems: 'center', justifyContent: 'center' },
  outlined: { borderWidth: 1, borderColor: colors.outline },
  white: { backgroundColor: colors.white, boxShadow: `0 0 36px ${colors.playGlow}` },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.34 },
  focused: { outlineWidth: 2, outlineColor: colors.needle, outlineOffset: 3 },
});
