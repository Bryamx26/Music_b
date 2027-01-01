import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { numberFromName } from '@/domain/collection';
import { GeneratedArtwork } from '@/features/player/GeneratedArtwork';
import { useServices } from '@/services/ServicesContext';
import { colors } from '@/ui/theme';

const PICTURE_COUNT = 1000;

type CatalogCoverProps = { albumId: string; size: number };

/** Round cover of an album, over the picture that the app draws for it. Decorative. */
export function CatalogCover({ albumId, size }: CatalogCoverProps) {
  const { catalog } = useServices();
  const [brokenAlbumId, setBrokenAlbumId] = useState<string | null>(null);
  return (
    <View
      style={[styles.clip, { width: size, height: size, borderRadius: size / 2 }]}
      importantForAccessibility="no-hide-descendants"
    >
      <GeneratedArtwork seed={numberFromName(albumId, PICTURE_COUNT)} size={size} />
      {albumId !== brokenAlbumId && (
        <Image
          source={catalog.cover(albumId)}
          onError={() => setBrokenAlbumId(albumId)}
          // Android only keeps in memory what this size needs.
          resizeMethod="resize"
          resizeMode="cover"
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', backgroundColor: colors.night },
});
