import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { CatalogAlbumDetails, CatalogTrack } from '@/domain/catalog';
import { totalBytes } from '@/domain/download';
import { useWebLink } from '@/features/navigation/useWebLink';
import { useServices } from '@/services/ServicesContext';
import { STRINGS, licenseName } from '@/strings';
import { AlertText } from '@/ui/AlertText';
import { Button } from '@/ui/Button';
import { TextLink } from '@/ui/TextLink';
import { colors, spacing, textStyles } from '@/ui/theme';
import { tileColorsOf } from '@/ui/tileColors';
import { TileLight } from '@/ui/TileLight';

import { describeAlbum } from './AlbumTile';
import { CatalogCover } from './CatalogCover';

const COVER_SIZE = 96;
const RING_WIDTH = 6;
const HALO = { opacity: 1, centerX: 82, centerY: 30, radiusX: 48, radiusY: 62 };
/** With less room than that next to the cover, the names go below it. */
const NAMES_WIDTH = 150;
/** The title is already large: it does not need to double too. */
const LARGEST_TITLE_SCALE = 1.5;

type AlbumHeaderProps = {
  album: CatalogAlbumDetails;
  remainingTracks: readonly CatalogTrack[];
  pendingIds: readonly string[];
  isComplete: boolean;
};

/** Large tile of an album: who made it, under which license, and everything that it has to download. */
export function AlbumHeader(props: AlbumHeaderProps) {
  const { album, remainingTracks, pendingIds, isComplete } = props;
  const { openLink, hasLinkFailed } = useWebLink();
  const { fontScale } = useWindowDimensions();
  const tile = tileColorsOf({ name: album.title, color: null });
  const color = { color: tile.text };
  return (
    <View style={styles.header}>
      <View style={[styles.tile, { backgroundColor: tile.base }]}>
        <TileLight glows={[{ ...HALO, color: tile.halo }]} />
        <View style={styles.summary}>
          <View style={styles.ring}>
            <CatalogCover albumId={album.id} size={COVER_SIZE} />
          </View>
          <View style={[styles.names, { flexBasis: NAMES_WIDTH * fontScale }]}>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={LARGEST_TITLE_SCALE}
              style={[textStyles.albumTitle, color]}
            >
              {album.title}
            </Text>
            <Text style={[textStyles.label, color]}>{describeAlbum(album)}</Text>
            <TextLink
              text={STRINGS.album.license(licenseName(album.licenseUrl))}
              color={tile.text}
              onPress={() => void openLink(album.licenseUrl)}
            />
          </View>
        </View>
        <AlbumAction
          album={album}
          remainingTracks={remainingTracks}
          pendingIds={pendingIds}
          isComplete={isComplete}
          color={tile.text}
        />
      </View>
      {hasLinkFailed && <AlertText text={STRINGS.linkFailed} />}
    </View>
  );
}

/** Downloads what remains. Once everything is on its way, stops it. Then says why there is nothing to do. */
function AlbumAction(props: AlbumHeaderProps & { color: string }) {
  const { album, remainingTracks, pendingIds, isComplete, color } = props;
  const { downloads } = useServices();
  if (remainingTracks.length > 0) {
    return (
      <Button
        label={STRINGS.album.downloadAll(totalBytes(remainingTracks))}
        icon="download"
        onPress={() => downloads.add(album, remainingTracks)}
        style={styles.action}
      />
    );
  }
  if (pendingIds.length > 0) {
    return (
      <Button
        label={STRINGS.album.cancelAll}
        icon="close"
        onPress={() => downloads.cancel(pendingIds)}
        style={styles.action}
      />
    );
  }
  return (
    <Text style={[styles.note, { color }]}>
      {isComplete ? STRINGS.album.allThere : STRINGS.album.restTooLarge}
    </Text>
  );
}

const styles = StyleSheet.create({
  header: { gap: 10, paddingBottom: 8 },
  tile: {
    marginHorizontal: spacing.screen,
    padding: 14,
    borderRadius: 32,
    overflow: 'hidden',
    gap: 14,
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 16,
    rowGap: 12,
    padding: RING_WIDTH - 2,
  },
  ring: {
    borderRadius: COVER_SIZE / 2,
    boxShadow: `0 0 0 ${RING_WIDTH}px ${colors.coverRing}`,
  },
  names: { flexGrow: 1, flexShrink: 1 },
  action: {
    minHeight: 52,
    paddingLeft: 20,
    justifyContent: 'space-between',
    backgroundColor: colors.night,
  },
  note: { ...textStyles.body, paddingHorizontal: 6, paddingBottom: 4 },
});
