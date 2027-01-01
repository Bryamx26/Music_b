import { StyleSheet, Text, View } from 'react-native';

import { DotNumber } from './DotNumber';
import { radii, textStyles, type TileColors } from './theme';
import { TileLight } from './TileLight';

type CountTileProps = { count: number; label: string; tile: TileColors };

const NUMBER_SIZE = 92;
/** A tile is half a screen wide: three digits only fit at the smallest readable size. */
const NUMBER_SIZE_FROM_100 = 84;

const HALO = { opacity: 1, centerX: 72, centerY: 62, radiusX: 54, radiusY: 52 };

export function CountTile({ count, label, tile }: CountTileProps) {
  return (
    <View
      style={[styles.tile, { backgroundColor: tile.base }]}
      accessible
      accessibilityLabel={`${count} ${label}`}
    >
      <TileLight glows={[{ ...HALO, color: tile.halo }]} />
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
