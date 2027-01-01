import { memo } from 'react';
import Svg, { Defs, Ellipse, G, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors, tiles } from '@/ui/theme';

/** Trails of light, from top to bottom, in a square of 100 by 100. */
const TRAILS = [
  { centerY: 12, radiusY: 26, opacity: 0.55 },
  { centerY: 38, radiusY: 20, opacity: 0.95 },
  { centerY: 56, radiusY: 15, opacity: 1 },
  { centerY: 82, radiusY: 22, opacity: 0.85 },
] as const;

const TILE_LIST = Object.values(tiles);
const FIRST_ANGLE = -32;
const ANGLE_STEP = 11;
const ANGLE_COUNT = 6;

type GeneratedArtworkProps = {
  /** The same seed always gives the same picture. */
  seed: number;
  size: number;
};

/** Stands in for a missing artwork: blurred lights, different from one track to the next. */
export const GeneratedArtwork = memo(function GeneratedArtwork({
  seed,
  size,
}: GeneratedArtworkProps) {
  const angle = FIRST_ANGLE + (seed % ANGLE_COUNT) * ANGLE_STEP;
  const trails = TRAILS.map((trail, index) => ({
    ...trail,
    color:
      TILE_LIST[(seed + index * 2 + Math.floor(seed / TILE_LIST.length)) % TILE_LIST.length]?.base,
  }));

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Defs>
        {trails.map(({ color, opacity }, index) => (
          <RadialGradient key={index} id={`trail${index}`}>
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.35" stopColor={color} stopOpacity={opacity * 0.75} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        ))}
      </Defs>
      <Rect width={100} height={100} fill={colors.night} />
      <G rotation={angle} origin="50, 50">
        {trails.map(({ centerY, radiusY }, index) => (
          <Ellipse
            key={index}
            cx={50}
            cy={centerY}
            rx={95}
            ry={radiusY}
            fill={`url(#trail${index})`}
          />
        ))}
      </G>
    </Svg>
  );
});
