import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { DotNumber } from './DotNumber';
import { radii, textStyles, type Tile } from './theme';

type CountTileProps = { count: number; label: string; tile: Tile };

const NUMBER_SIZE = 92;
/** A tile is half a screen wide: three digits only fit at the smallest readable size. */
const NUMBER_SIZE_FROM_100 = 84;

export function CountTile({ count, label, tile }: CountTileProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      style={[styles.tile, { backgroundColor: tile.base }]}
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
      accessible
      accessibilityLabel={`${count} ${label}`}
    >
      <Svg style={StyleSheet.absoluteFill} width={size.width} height={size.height}>
        <Defs>
          <RadialGradient
            id="halo"
            gradientUnits="userSpaceOnUse"
            cx={size.width * 0.72}
            cy={size.height * 0.62}
            rx={95}
            ry={72}
          >
            <Stop offset="0" stopColor={tile.halo} />
            <Stop offset="1" stopColor={tile.halo} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size.width} height={size.height} fill="url(#halo)" />
      </Svg>
      <DotNumber
        value={String(count)}
        size={count < 100 ? NUMBER_SIZE : NUMBER_SIZE_FROM_100}
        color={tile.text}
      />
      <Text style={[textStyles.body, { color: tile.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 138,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radii.tile,
    overflow: 'hidden',
    justifyContent: 'space-between',
  },
});
