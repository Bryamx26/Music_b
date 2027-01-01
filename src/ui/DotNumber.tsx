import { Fragment } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from './theme';

type DotNumberProps = {
  /** Digits, with an optional ":" between groups, such as "1:31". */
  value: string;
  size: number;
  color?: string;
  /** Read by screen readers instead of the digits. Omitted when the parent already says it. */
  label?: string;
};

/** Main number of a screen, in lit dots. Never under 84 points: the dots would merge. */
export function DotNumber({ value, size, color = colors.white, label }: DotNumberProps) {
  const digitStyle = {
    color,
    fontSize: size,
    lineHeight: size * 0.88,
    letterSpacing: size * -0.06,
  };
  return (
    <View style={styles.row} accessible={label !== undefined} accessibilityLabel={label}>
      {value.split(':').map((digits, index) => (
        <Fragment key={index}>
          {index > 0 && <Colon size={size} color={color} />}
          <Text style={[styles.digits, digitStyle]} allowFontScaling={false}>
            {digits}
          </Text>
        </Fragment>
      ))}
    </View>
  );
}

/** The colon of the font is a cross of small dots, unreadable next to the digits. */
function Colon({ size, color }: { size: number; color: string }) {
  const dotSize = size * 0.096;
  const dotStyle = {
    width: dotSize,
    height: dotSize,
    borderRadius: dotSize / 2,
    backgroundColor: color,
  };
  return (
    <View style={{ gap: size * 0.21, marginLeft: size * 0.077, marginRight: size * 0.115 }}>
      <View style={dotStyle} />
      <View style={dotStyle} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  digits: { fontFamily: fonts.dots, includeFontPadding: false },
});
