import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStartImport } from '@/features/import/useImport';
import { TrackOptions } from '@/features/library/TrackOptions';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { IconButton } from '@/ui/Button';
import { backdrops, colors, playerBackdrop, spacing, textStyles } from '@/ui/theme';

import { ArtworkDisc } from './ArtworkDisc';
import { CategoryLink } from './CategoryLink';
import { PlaybackCircularDial } from './PlaybackDials';
import { PlaybackTime } from './PlaybackTime';
import { PlayerControlBar } from './PlayerControlBar';
import { playerLayout } from './playerLayout';
import { useCurrentTrack, usePlayback } from './usePlayback';
import { lightOf, usePlaybackCategory } from './usePlaybackCategory';

const DISC_SHARE = 204 / 350;

export function PlayerScreen() {
  const router = useRouter();
  const { goBack } = useScreenMoves();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const track = useCurrentTrack();
  const durationMs = usePlayback((state) => state.durationMs);
  const category = usePlaybackCategory();
  const light = lightOf(category);
  const halos = useMemo(() => playerBackdrop(light), [light]);
  // The track of the sheet stays the same when the music goes on to the next one.
  const [optionsTrackId, setOptionsTrackId] = useState<number | null>(null);
  const { startImport } = useStartImport();

  useEffect(() => {
    if (!track) router.dismissTo('/');
  }, [track, router]);

  if (!track) return <Backdrop halos={backdrops.player} />;

  const availableHeight = height - insets.top - insets.bottom;
  const layout = playerLayout({
    width,
    height: availableHeight,
    fontScale,
    durationMs,
    hasCategory: category !== null,
  });
  const { dialSize, areButtonsBesideDial } = layout;
  const top = insets.top + layout.top;
  return (
    <View style={styles.screen}>
      <Backdrop halos={halos} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: top, paddingBottom: insets.bottom + layout.bottom },
        ]}
      >
        <View
          pointerEvents="box-none"
          style={[styles.topBar, areButtonsBesideDial && [styles.corners, { top }]]}
        >
          <IconButton
            icon="chevronDown"
            iconSize={18}
            label={STRINGS.player.close}
            variant="outlined"
            onPress={goBack}
          />
          {category && !areButtonsBesideDial && (
            <View style={styles.category}>
              <CategoryLink category={category} />
            </View>
          )}
          <IconButton
            icon="more"
            iconSize={18}
            label={STRINGS.track.currentOptions}
            variant="outlined"
            onPress={() => setOptionsTrackId(track.id)}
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
          {category && areButtonsBesideDial && <CategoryLink category={category} />}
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
      <TrackOptions
        trackId={optionsTrackId}
        onImport={startImport}
        onClose={() => setOptionsTrackId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  content: { flexGrow: 1, paddingHorizontal: spacing.screen },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  // In front of the square of the dial, whose empty corners are under the buttons.
  corners: { position: 'absolute', left: spacing.screen, right: spacing.screen, zIndex: 1 },
  category: { flex: 1, alignItems: 'center' },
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
