import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CatalogAlbum } from '@/domain/catalog';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { STRINGS } from '@/strings';
import { Icon } from '@/ui/Icon';
import { colors, spacing, textStyles } from '@/ui/theme';
import { tileColorsOf } from '@/ui/tileColors';
import { TileLight } from '@/ui/TileLight';
import { useFocusOutline } from '@/ui/useFocusOutline';
import { useIsTextLarge } from '@/ui/useIsTextLarge';

import { CatalogCover } from './CatalogCover';

const HEIGHT = 66;
const COVER_SIZE = 50;
const HALO = { opacity: 1, centerX: 78, centerY: 50, radiusX: 34, radiusY: 91 };

/** One album among the results of a search. */
export const AlbumTile = memo(function AlbumTile({ album }: { album: CatalogAlbum }) {
  const { open } = useScreenMoves();
  const focus = useFocusOutline();
  const lineCount = useIsTextLarge() ? 2 : 1;
  const { id, title } = album;
  const details = describeAlbum(album);
  const tile = tileColorsOf({ name: title, color: null });
  const color = { color: tile.text };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${details}`}
      onPress={() => open(`/catalog/${id}`)}
      {...focus.handlers}
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: tile.base },
        pressed && styles.pressed,
        focus.style,
      ]}
    >
      <TileLight glows={[{ ...HALO, color: tile.halo }]} />
      <CatalogCover albumId={id} size={COVER_SIZE} />
      <View style={styles.texts}>
        <Text numberOfLines={lineCount} style={[textStyles.rowTitle, color]}>
          {title}
        </Text>
        <Text numberOfLines={lineCount} style={[textStyles.tightSecondary, color]}>
          {details}
        </Text>
      </View>
      <Icon name="forward" size={18} color={tile.text} />
    </Pressable>
  );
});

/** "Station Ostende, 2014" */
export function describeAlbum({ artist, year }: Pick<CatalogAlbum, 'artist' | 'year'>): string {
  return [artist ?? STRINGS.unknownArtist, year].filter((part) => part !== null).join(', ');
}

/** Holds the place of a tile whose album is on its way. */
export function WaitingTile() {
  return <View style={[styles.tile, styles.waiting]} />;
}

const styles = StyleSheet.create({
  tile: {
    minHeight: HEIGHT,
    marginHorizontal: spacing.screen,
    marginBottom: spacing.tileGap,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 20,
    borderRadius: HEIGHT / 2,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  waiting: { backgroundColor: colors.softButton },
  texts: { flex: 1 },
  pressed: { opacity: 0.8 },
});
