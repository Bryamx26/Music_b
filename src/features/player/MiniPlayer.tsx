import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { IconButton } from '@/ui/Button';
import { RingDial } from '@/ui/Dial';
import { colors, textStyles } from '@/ui/theme';
import { useFocusOutline } from '@/ui/useFocusOutline';

import { useCurrentTrack, usePlayback, usePlayedTime } from './usePlayback';
import { lightOf, usePlaybackCategory } from './usePlaybackCategory';

const BUTTON_SIZE = 52;

/** Current track in the bottom bar: opens the player, plays and pauses. */
export function MiniPlayer() {
  const { open } = useScreenMoves();
  const { playback } = useServices();
  const track = useCurrentTrack();
  const isPlaying = usePlayback((state) => state.isPlaying);
  const focus = useFocusOutline();
  if (!track) return null;

  const artist = track.artist ?? STRINGS.unknownArtist;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${track.title}, ${artist}`}
        accessibilityHint={STRINGS.library.openPlayer}
        onPress={() => open('/player')}
        {...focus.handlers}
        style={({ pressed }) => [styles.track, pressed && styles.pressed, focus.style]}
      >
        <MiniDial />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={styles.title}>
            {track.title}
          </Text>
          <Text numberOfLines={1} style={styles.artist}>
            {artist}
          </Text>
        </View>
      </Pressable>
      <IconButton
        icon={isPlaying ? 'pause' : 'play'}
        label={isPlaying ? STRINGS.player.pause : STRINGS.player.play}
        size={BUTTON_SIZE}
        iconSize={22}
        variant="soft"
        onPress={playback.togglePlay}
      />
    </View>
  );
}

/** Apart, as it is the only part drawn again while the music plays. */
function MiniDial() {
  const { fraction } = usePlayedTime();
  return <RingDial fraction={fraction} color={lightOf(usePlaybackCategory())} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 2 },
  track: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 26 },
  pressed: { opacity: 0.7 },
  texts: { flex: 1 },
  title: { ...textStyles.label, color: colors.white },
  artist: { ...textStyles.tightSecondary, color: colors.gray },
});
