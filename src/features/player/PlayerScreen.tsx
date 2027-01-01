import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { IconButton } from '@/ui/Button';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

import { ArtworkDisc } from './ArtworkDisc';
import { PlaybackControls } from './PlaybackControls';
import { PlaybackCircularDial } from './PlaybackDials';
import { PlaybackTime } from './PlaybackTime';
import { useCurrentTrack, usePlayback } from './usePlayback';

const LARGEST_DIAL = 350;
const DIAL_SIDE_MARGINS = 40;
/** Leaves room for the title, the time and the controls on a short screen. */
const DIAL_HEIGHT_SHARE = 0.42;
const DISC_SHARE = 204 / 350;

export function PlayerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const track = useCurrentTrack();
  const durationMs = usePlayback((state) => state.durationMs);
  const dialSize = Math.min(LARGEST_DIAL, width - DIAL_SIDE_MARGINS, height * DIAL_HEIGHT_SHARE);

  useEffect(() => {
    if (!track) router.dismissTo('/');
  }, [track, router]);

  if (!track) return <Backdrop halos={backdrops.player} />;
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.player} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 26 },
        ]}
      >
        <IconButton
          icon="chevronDown"
          iconSize={18}
          label={STRINGS.player.close}
          variant="outlined"
          onPress={() => router.back()}
        />

        <View style={[styles.dial, { width: dialSize, height: dialSize }]}>
          <View style={styles.disc}>
            <ArtworkDisc track={track} size={dialSize * DISC_SHARE} />
          </View>
          <PlaybackCircularDial size={dialSize} />
        </View>

        <View style={styles.texts}>
          <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>
            {track.title}
          </Text>
          <Text numberOfLines={1} style={styles.artist}>
            {track.artist ?? STRINGS.unknownArtist}
          </Text>
        </View>

        <View style={styles.time}>
          <PlaybackTime size={100} />
          <Text style={styles.total}>{STRINGS.player.totalTime(durationMs)}</Text>
        </View>

        <View style={styles.controls}>
          <PlaybackControls size="large" />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  dial: { alignSelf: 'center', marginTop: 18 },
  disc: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  texts: { alignItems: 'center', marginTop: 28, paddingHorizontal: 8, gap: 2 },
  title: { ...textStyles.trackTitle, color: colors.white, textAlign: 'center' },
  artist: { ...textStyles.body, color: colors.gray },
  time: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'center',
    columnGap: 12,
    marginVertical: 22,
  },
  total: { ...textStyles.body, color: colors.gray, paddingBottom: 9 },
  controls: {
    marginTop: 'auto',
    minHeight: 92,
    borderRadius: 46,
    justifyContent: 'center',
    backgroundColor: colors.controlBar,
  },
});
