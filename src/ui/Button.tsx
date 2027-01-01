import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { MIN_TOUCH_SIZE, colors, textStyles } from './theme';

const CHOICE_SIZE = 72;
/** From there, three digits would leave the circle. */
const LARGEST_CHOICE_SCALE = 1.6;

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  style?: ViewStyle;
};

/** White pill, or dark pill ending with a white circle that holds the icon. */
export function Button({ label, onPress, icon, style }: ButtonProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.pill,
        icon && styles.pillWithIcon,
        pressed && styles.pressed,
        focus.style,
        style,
      ]}
    >
      <Text style={[styles.label, icon && styles.labelWithIcon]}>{label}</Text>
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
  /** `on` marks an option in use. `white` is for the main button of a screen. */
  variant?: 'plain' | 'outlined' | 'on' | 'white';
  disabled?: boolean;
  /** Makes it a switch for screen readers, which say its state. */
  isChecked?: boolean;
};

/** Circle with an icon. Its label is only read by screen readers. */
export function IconButton(props: IconButtonProps) {
  const { icon, label, onPress, size = MIN_TOUCH_SIZE, iconSize = size / 2 } = props;
  const { variant = 'plain', disabled = false, isChecked } = props;
  const isWhite = variant === 'on' || variant === 'white';
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole={isChecked === undefined ? 'button' : 'switch'}
      accessibilityLabel={label}
      accessibilityState={{ disabled, checked: isChecked }}
      disabled={disabled}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'outlined' && styles.outlined,
        isWhite && styles.white,
        variant === 'white' && styles.glowing,
        pressed && styles.pressed,
        disabled && styles.disabled,
        focus.style,
      ]}
    >
      <Icon name={icon} size={iconSize} color={isWhite ? colors.night : colors.white} />
    </Pressable>
  );
}

type ChoiceButtonProps = {
  text: string;
  /** What a screen reader says instead of the text. */
  label: string;
  isChosen: boolean;
  onPress: () => void;
};

/** Circle with a short text, among others of which one is chosen. */
export function ChoiceButton({ text, label, isChosen, onPress }: ChoiceButtonProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: isChosen }}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.circle,
        styles.choice,
        isChosen ? styles.white : styles.outlined,
        pressed && styles.pressed,
        focus.style,
      ]}
    >
      <Text
        maxFontSizeMultiplier={LARGEST_CHOICE_SCALE}
        style={[styles.choiceText, isChosen && styles.chosenText]}
      >
        {text}
      </Text>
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
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillWithIcon: {
    gap: 12,
    paddingLeft: 18,
    paddingRight: 5,
    paddingVertical: 5,
    backgroundColor: colors.darkButton,
  },
  label: { ...textStyles.body, color: colors.night },
  labelWithIcon: { color: colors.white },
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
  white: { backgroundColor: colors.white },
  glowing: { boxShadow: `0 0 36px ${colors.playGlow}` },
  choice: { width: CHOICE_SIZE, height: CHOICE_SIZE, borderRadius: CHOICE_SIZE / 2 },
  choiceText: { ...textStyles.choice, color: colors.white },
  chosenText: { color: colors.night },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.34 },
  focused: { outlineWidth: 2, outlineColor: colors.needle, outlineOffset: 3 },
});
