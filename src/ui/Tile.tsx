import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { TILE_TICK_COUNT } from '../domain/collection';
import { trackTicksPath } from '../domain/dial';
import { radii, textStyles, type TileColors } from './theme';
import { TileLight } from './TileLight';
import { useFocusOutline } from './useFocusOutline';
import { useIsTextLarge } from './useIsTextLarge';

const TICKS = { width: 143, height: 30, tickCount: TILE_TICK_COUNT, strokeWidth: 1.6 };

export type TileProps = {
  name: string;
  /** Second line, such as the artist of an album. */
  detail?: string | null;
  count: number;
  /** What follows the count, or replaces it when there is nothing to count. */
  countLabel: string;
  durationsMs: readonly number[];
  colors: TileColors;
  /** Omitted for a tile that only shows what it will look like. */
  onPress?: () => void;
};

/** A set of tracks: its name, a tick per track, and how many they are. */
export const Tile = memo(function Tile({ onPress, ...content }: TileProps) {
  const focus = useFocusOutline();
  const { name, detail, count, countLabel, colors } = content;
  const spokenCount = count > 0 ? `${count} ${countLabel}` : countLabel;
  return (
    <Pressable
      accessible
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={[name, detail, spokenCount].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      {...focus.handlers}
      style={[styles.tile, { backgroundColor: colors.base }, focus.style]}
    >
      {({ pressed }) => <TileContent {...content} isPressed={pressed} />}
    </Pressable>
  );
});

function TileContent(props: Omit<TileProps, 'onPress'> & { isPressed: boolean }) {
  const { name, detail, count, countLabel, durationsMs, colors, isPressed } = props;
  const isTextLarge = useIsTextLarge();
  const color = colors.text;
  return (
    <>
      <TileLight glows={[haloOf(colors, isPressed)]} />
      <View>
        <Text numberOfLines={isTextLarge ? 3 : 2} style={[textStyles.body, { color }]}>
          {name}
        </Text>
        {detail && (
          <Text numberOfLines={1} style={[textStyles.tightSecondary, { color }]}>
            {detail}
          </Text>
        )}
      </View>
      <Svg
        width="100%"
        height={TICKS.height}
        viewBox={`0 0 ${TICKS.width} ${TICKS.height}`}
        preserveAspectRatio="xMinYMax meet"
      >
        <Path
          d={trackTicksPath(durationsMs, TICKS)}
          stroke={color}
          strokeOpacity={0.75}
          strokeWidth={TICKS.strokeWidth}
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.count}>
        {count > 0 && <Text style={[textStyles.tileCount, { color }]}>{count}</Text>}
        <Text style={[textStyles.tightSecondary, styles.countLabel, { color }]}>{countLabel}</Text>
      </View>
    </>
  );
}

function haloOf({ halo }: TileColors, isPressed: boolean) {
  const radius = isPressed ? 90 : 54;
  return { color: halo, opacity: 1, centerX: 72, centerY: 58, radiusX: radius, radiusY: radius };
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    minHeight: 134,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    borderRadius: radii.tile,
    overflow: 'hidden',
    justifyContent: 'space-between',
    gap: 6,
  },
  count: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5 },
  countLabel: { flexShrink: 1 },
});
