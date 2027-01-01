import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import { MIN_TOUCH_SIZE, colors, textStyles, type TileColors } from './theme';
import { useFocusOutline } from './useFocusOutline';

const CHOICE_SIZE = 72;
/** From there, three digits would leave the circle. */
const LARGEST_CHOICE_SCALE = 1.6;

type ButtonProps = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  isOutlined?: boolean;
  /** When an outlined button is drawn on a tile. */
  tile?: TileColors;
  disabled?: boolean;
  style?: ViewStyle;
};

/** White or outlined pill, or dark pill ending with a white circle that holds the icon. */
export function Button(props: ButtonProps) {
  const { label, onPress, icon, isOutlined = false, tile, disabled = false, style } = props;
  const isTextWhite = isOutlined || icon !== undefined;
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.pill,
        icon && styles.pillWithIcon,
        isOutlined && styles.outlinedPill,
        tile && { borderColor: tile.outline },
        pressed && styles.pressed,
        disabled && styles.disabled,
        focus.style,
        style,
      ]}
    >
      <Text style={[styles.label, isTextWhite && styles.whiteLabel, tile && { color: tile.text }]}>
        {label}
      </Text>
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
  variant?: 'plain' | 'outlined' | 'soft' | 'on' | 'white';
  /** When the button is drawn on a tile. */
  tile?: TileColors;
  disabled?: boolean;
  /** Makes it a switch for screen readers, which say its state. */
  isChecked?: boolean;
};

/** Circle with an icon. Its label is only read by screen readers. */
export function IconButton(props: IconButtonProps) {
  const { icon, label, onPress, size = MIN_TOUCH_SIZE, iconSize = size / 2 } = props;
  const { variant = 'plain', tile, disabled = false, isChecked } = props;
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
        tile && { borderColor: tile.outline },
        variant === 'soft' && styles.soft,
        isWhite && styles.white,
        variant === 'white' && styles.glowing,
        pressed && styles.pressed,
        disabled && styles.disabled,
        focus.style,
      ]}
    >
      <Icon
        name={icon}
        size={iconSize}
        color={isWhite ? colors.night : (tile?.text ?? colors.white)}
      />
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
        adjustsFontSizeToFit
        numberOfLines={1}
        maxFontSizeMultiplier={LARGEST_CHOICE_SCALE}
        style={[styles.choiceText, isChosen && styles.chosenText]}
      >
        {text}
      </Text>
    </Pressable>
  );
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
  label: { ...textStyles.body, flexShrink: 1, color: colors.night },
  outlinedPill: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.outline },
  whiteLabel: { color: colors.white },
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
  soft: { backgroundColor: colors.softButton },
  white: { backgroundColor: colors.white },
  glowing: { boxShadow: `0 0 36px ${colors.playGlow}` },
  // Four of them must fit side by side, even on a screen that is 320 points wide.
  choice: {
    flexShrink: 1,
    width: CHOICE_SIZE,
    aspectRatio: 1,
    borderRadius: CHOICE_SIZE / 2,
  },
  choiceText: { ...textStyles.choice, color: colors.white },
  chosenText: { color: colors.night },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.34 },
});
