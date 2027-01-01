import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import type { QueueTrack } from '@/domain/playback';
import { colors } from '@/ui/theme';

import { GeneratedArtwork } from './GeneratedArtwork';

type ArtworkDiscProps = { track: QueueTrack; size: number };

/** Picture in the middle of the dial. Decorative: the title is written just below. */
export function ArtworkDisc({ track, size }: ArtworkDiscProps) {
  // A restored backup brings the library back, but not its pictures.
  const [brokenUri, setBrokenUri] = useState<string | null>(null);
  const { artworkUri } = track;
  const round = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View style={[styles.disc, round]} importantForAccessibility="no-hide-descendants">
      <View style={[styles.clip, round]}>
        <GeneratedArtwork seed={track.id} size={size} />
        {artworkUri && artworkUri !== brokenUri && (
          <Image
            source={{ uri: artworkUri }}
            onError={() => setBrokenUri(artworkUri)}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    backgroundColor: colors.night,
    boxShadow: `0 0 0 1px ${colors.discOutline}, 0 0 0 11px ${colors.discRim}, 0 0 62px ${colors.playGlow}`,
  },
  clip: { overflow: 'hidden' },
});
