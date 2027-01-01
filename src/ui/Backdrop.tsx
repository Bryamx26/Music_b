import { memo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors, type Halo } from './theme';

/** Smoke and colored lights behind a whole screen. */
export const Backdrop = memo(function Backdrop({ halos }: { halos: readonly Halo[] }) {
  const { width, height } = useWindowDimensions();
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height} accessible={false}>
      <Defs>
        <LinearGradient id="smoke" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.smokeTop} />
          <Stop offset="0.5" stopColor={colors.smokeMiddle} />
          <Stop offset="1" stopColor={colors.smokeBottom} />
        </LinearGradient>
        {halos.map((halo, index) => (
          <RadialGradient
            key={index}
            id={`halo${index}`}
            gradientUnits="userSpaceOnUse"
            cx={halo.centerX * width}
            cy={halo.centerY * height}
            rx={halo.radiusX}
            ry={halo.radiusY}
          >
            <Stop offset="0" stopColor={halo.color} stopOpacity={halo.opacity} />
            <Stop offset="0.74" stopColor={halo.color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      <Rect width={width} height={height} fill="url(#smoke)" />
      {halos.map((_, index) => (
        <Rect key={index} width={width} height={height} fill={`url(#halo${index})`} />
      ))}
    </Svg>
  );
});
