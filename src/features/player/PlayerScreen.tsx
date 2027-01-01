import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { IconButton } from '@/ui/Button';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

import { ArtworkDisc } from './ArtworkDisc';
import { PlaybackCircularDial } from './PlaybackDials';
import { PlaybackTime } from './PlaybackTime';
import { PlayerControlBar } from './PlayerControlBar';
import { playerLayout } from './playerLayout';
import { useCurrentTrack, usePlayback } from './usePlayback';

const DISC_SHARE = 204 / 350;

export function PlayerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const track = useCurrentTrack();
  const durationMs = usePlayback((state) => state.durationMs);

  useEffect(() => {
    if (!track) router.dismissTo('/');
  }, [track, router]);

  if (!track) return <Backdrop halos={backdrops.player} />;

  const availableHeight = height - insets.top - insets.bottom;
  const layout = playerLayout({ width, height: availableHeight, fontScale, durationMs });
  const { dialSize } = layout;
  const top = insets.top + layout.top;
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.player} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: top, paddingBottom: insets.bottom + layout.bottom },
        ]}
      >
        <View
          style={[styles.closeButton, layout.isCloseButtonBesideDial && [styles.corner, { top }]]}
        >
          <IconButton
            icon="chevronDown"
            iconSize={18}
            label={STRINGS.player.close}
            variant="outlined"
            onPress={() => router.back()}
          />
        </View>

        <View
          style={[styles.dial, { width: dialSize, height: dialSize, marginTop: layout.aboveDial }]}
        >
          <View style={styles.disc}>
            <ArtworkDisc track={track} size={dialSize * DISC_SHARE} />
          </View>
          <PlaybackCircularDial size={dialSize} />
        </View>

        <View style={[styles.texts, { marginTop: layout.belowDial }]}>
          <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
            {track.title}
          </Text>
          <Text numberOfLines={1} style={styles.artist}>
            {track.artist ?? STRINGS.unknownArtist}
          </Text>
        </View>

        <View
          style={[
            styles.time,
            layout.isTotalTimeBelow && styles.timeInColumn,
            { marginVertical: layout.aroundTime },
          ]}
        >
          <PlaybackTime size={layout.timeSize} />
          <Text style={[styles.total, !layout.isTotalTimeBelow && styles.totalBesideTime]}>
            {STRINGS.player.totalTime(durationMs)}
          </Text>
        </View>

        <View style={styles.controls}>
          <PlayerControlBar width={width - 2 * spacing.screen} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  closeButton: { alignSelf: 'flex-start' },
  // In front of the square of the dial, whose empty corner is under the button.
  corner: { position: 'absolute', left: spacing.screen, zIndex: 1 },
  dial: { alignSelf: 'center' },
  disc: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  texts: { alignItems: 'center', paddingHorizontal: 8 },
  title: { ...textStyles.trackTitle, color: colors.white, textAlign: 'center' },
  artist: { ...textStyles.body, color: colors.gray },
  time: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12 },
  timeInColumn: { flexDirection: 'column', alignItems: 'center', gap: 0 },
  total: { ...textStyles.body, color: colors.gray },
  totalBesideTime: { paddingBottom: 9 },
  controls: { marginTop: 'auto' },
});
