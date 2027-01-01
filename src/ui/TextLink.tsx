import { Pressable, StyleSheet, Text } from 'react-native';

import { MIN_TOUCH_SIZE, colors, textStyles } from './theme';
import { useFocusOutline } from './useFocusOutline';

const HEIGHT = 34;
const TOUCH_MARGIN = { top: (MIN_TOUCH_SIZE - HEIGHT) / 2, bottom: (MIN_TOUCH_SIZE - HEIGHT) / 2 };

type TextLinkProps = {
  text: string;
  /** What a screen reader says instead, when the text alone is not clear. */
  label?: string;
  color?: string;
  onPress: () => void;
};

/** Underlined words that open a page outside the app. */
export function TextLink({ text, label = text, color = colors.white, onPress }: TextLinkProps) {
  const focus = useFocusOutline();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={TOUCH_MARGIN}
      onPress={onPress}
      {...focus.handlers}
      style={({ pressed }) => [styles.link, pressed && styles.pressed, focus.style]}
    >
      <Text style={[styles.text, { color }]}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: HEIGHT, justifyContent: 'center', alignSelf: 'flex-start', borderRadius: 6 },
  text: { ...textStyles.secondary, textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
});
