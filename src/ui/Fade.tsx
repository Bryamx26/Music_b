import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

type FadeProps = {
  color: string;
  /** Opacity at the top, then from `end` to the bottom. */
  from: number;
  to: number;
  /** Part of the height, from 0 to 1. */
  end?: number;
};

/** Veil over its whole parent, which grows or vanishes downwards. Lets touches through. */
export function Fade({ color, from, to, end = 1 }: FadeProps) {
  const id = `fade${from}${to}`;
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      pointerEvents="none"
      accessible={false}
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={from} />
          <Stop offset={end} stopColor={color} stopOpacity={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}
