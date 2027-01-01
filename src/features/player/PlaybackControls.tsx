import { StyleSheet, View } from 'react-native';

import { hasNextTrack } from '@/domain/playback';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { IconButton } from '@/ui/Button';

import { usePlayback } from './usePlayback';

/** `large` is for the player, used while walking or doing sport. */
const SIZES = {
  normal: { play: 68, playIcon: 28, skip: 52, skipIcon: 26, gap: 22 },
  large: { play: 88, playIcon: 36, skip: 60, skipIcon: 32, gap: 20 },
} as const;

export function PlaybackControls({ size }: { size: keyof typeof SIZES }) {
  const { playback } = useServices();
  const isPlaying = usePlayback((state) => state.isPlaying);
  const canGoNext = usePlayback(hasNextTrack);
  const { play, playIcon, skip, skipIcon, gap } = SIZES[size];

  return (
    <View style={[styles.row, { gap }]}>
      <IconButton
        icon="previous"
        label={STRINGS.player.previous}
        size={skip}
        iconSize={skipIcon}
        onPress={playback.previous}
      />
      <IconButton
        icon={isPlaying ? 'pause' : 'play'}
        label={isPlaying ? STRINGS.player.pause : STRINGS.player.play}
        size={play}
        iconSize={playIcon}
        variant="white"
        onPress={playback.togglePlay}
      />
      <IconButton
        icon="next"
        label={STRINGS.player.next}
        size={skip}
        iconSize={skipIcon}
        disabled={!canGoNext}
        onPress={playback.next}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
