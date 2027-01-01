import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

/** A spot of light. Its center and its radii are percentages of the tile, which it follows. */
export type Glow = {
  color: string;
  opacity: number;
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
};

/** Lights behind what a tile holds. The last one is drawn on top. */
export const TileLight = memo(function TileLight({ glows }: { glows: readonly Glow[] }) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      accessible={false}
    >
      <Defs>
        {glows.map(({ color, opacity, centerX, centerY, radiusX, radiusY }, index) => (
          <RadialGradient
            key={index}
            id={gradientId(color, index)}
            gradientUnits="userSpaceOnUse"
            cx={centerX}
            cy={centerY}
            rx={radiusX}
            ry={radiusY}
          >
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      {glows.map(({ color }, index) => (
        <Rect key={index} width={100} height={100} fill={`url(#${gradientId(color, index)})`} />
      ))}
    </Svg>
  );
});

function gradientId(color: string, index: number): string {
  return `glow${index}${color.replace('#', '')}`;
}
