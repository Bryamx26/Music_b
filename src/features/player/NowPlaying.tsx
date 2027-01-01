import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { QueueTrack } from '@/domain/playback';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { STRINGS } from '@/strings';
import { colors, spacing, textStyles } from '@/ui/theme';

import { PlaybackControls } from './PlaybackControls';
import { PlaybackLinearDial } from './PlaybackDials';
import { PlaybackTime } from './PlaybackTime';

type NowPlayingProps = { track: QueueTrack; width: number };

/** Current track at the top of "Ma musique". */
export function NowPlaying({ track, width }: NowPlayingProps) {
  const { open } = useScreenMoves();
  return (
    <View style={styles.block}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={STRINGS.library.openPlayer}
        onPress={() => open('/player')}
        style={styles.track}
      >
        <Text numberOfLines={2} style={styles.title}>
          {track.title}
        </Text>
        <Text numberOfLines={1} style={styles.artist}>
          {track.artist ?? STRINGS.unknownArtist}
        </Text>
        <PlaybackTime size={104} />
      </Pressable>
      <PlaybackLinearDial width={width} />
      <PlaybackControls />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', gap: 10, paddingHorizontal: spacing.screen },
  track: { alignItems: 'center', gap: 4 },
  title: { ...textStyles.sectionTitle, color: colors.white, textAlign: 'center' },
  artist: { ...textStyles.secondary, color: colors.gray },
});
