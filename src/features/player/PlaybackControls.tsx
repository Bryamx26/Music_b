import { StyleSheet, View } from 'react-native';

import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { IconButton } from '@/ui/Button';

import { usePlayback } from './usePlayback';

type PlaybackButtonsProps = { playSize: number; skipSize: number };

const PLAY_ICON_SHARE = 0.41;
const SKIP_ICON_SHARE = 0.53;

/** Previous, play or pause, next: in the library and in the player. */
export function PlaybackButtons({ playSize, skipSize }: PlaybackButtonsProps) {
  const { playback } = useServices();
  const isPlaying = usePlayback((state) => state.isPlaying);
  const hasNext = usePlayback((state) => state.hasNext);

  return (
    <>
      <IconButton
        icon="previous"
        label={STRINGS.player.previous}
        size={skipSize}
        iconSize={skipSize * SKIP_ICON_SHARE}
        onPress={playback.previous}
      />
      <IconButton
        icon={isPlaying ? 'pause' : 'play'}
        label={isPlaying ? STRINGS.player.pause : STRINGS.player.play}
        size={playSize}
        iconSize={playSize * PLAY_ICON_SHARE}
        variant="white"
        onPress={playback.togglePlay}
      />
      <IconButton
        icon="next"
        label={STRINGS.player.next}
        size={skipSize}
        iconSize={skipSize * SKIP_ICON_SHARE}
        disabled={!hasNext}
        onPress={playback.next}
      />
    </>
  );
}

/** Controls of the current track, at the top of the library. */
export function PlaybackControls() {
  return (
    <View style={styles.row}>
      <PlaybackButtons playSize={68} skipSize={52} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
});
