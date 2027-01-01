import { FlashList } from '@shopify/flash-list';
import { useCallback } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Track } from '@/domain/track';
import { useStartImport } from '@/features/import/useImport';
import { NowPlaying } from '@/features/player/NowPlaying';
import { useCurrentTrack } from '@/features/player/usePlayback';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { Button } from '@/ui/Button';
import { DotNumber } from '@/ui/DotNumber';
import { EmptyState } from '@/ui/EmptyState';
import { backdrops, colors, spacing, textStyles } from '@/ui/theme';

import { LibraryRow } from './LibraryRow';
import { useTracks } from './useTracks';

export function LibraryScreen() {
  const { playback } = useServices();
  const insets = useSafeAreaInsets();
  const tracks = useTracks();
  const currentTrackId = useCurrentTrack()?.id ?? null;
  const { startImport, hasPickerFailed } = useStartImport();

  const openTrack = useCallback(
    ({ id, isMissing }: Track) => {
      if (isMissing) void startImport();
      else if (tracks) playback.playList(tracks, id);
    },
    [playback, startImport, tracks],
  );

  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.library} />
      <FlashList
        data={tracks ?? []}
        extraData={currentTrackId}
        keyExtractor={({ id }) => String(id)}
        renderItem={({ item }) => (
          <LibraryRow track={item} isCurrent={item.id === currentTrackId} onOpen={openTrack} />
        )}
        ListHeaderComponent={
          <LibraryHeader
            trackCount={tracks?.length ?? null}
            hasPickerFailed={hasPickerFailed}
            onImport={startImport}
          />
        }
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }}
      />
    </View>
  );
}

type LibraryHeaderProps = {
  /** `null` until the library has been read. */
  trackCount: number | null;
  hasPickerFailed: boolean;
  onImport: () => void;
};

function LibraryHeader({ trackCount, hasPickerFailed, onImport }: LibraryHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.titleBar}>
        <Text accessibilityRole="header" style={styles.title}>
          {STRINGS.library.title}
        </Text>
        <Button label={STRINGS.library.import} icon="plus" onPress={onImport} />
      </View>
      {hasPickerFailed && (
        <Text accessibilityRole="alert" style={styles.alert}>
          {STRINGS.library.pickerFailed}
        </Text>
      )}
      <LibrarySummary trackCount={trackCount} onImport={onImport} />
    </View>
  );
}

function LibrarySummary({ trackCount, onImport }: Omit<LibraryHeaderProps, 'hasPickerFailed'>) {
  const { width } = useWindowDimensions();
  const track = useCurrentTrack();

  if (track) return <NowPlaying track={track} width={width - 2 * spacing.screen} />;
  if (trackCount === null) return null;
  if (trackCount > 0) return <TrackCount count={trackCount} />;
  return (
    <EmptyState
      title={STRINGS.library.emptyTitle}
      body={STRINGS.library.emptyBody}
      action={{ label: STRINGS.library.import, icon: 'plus', onPress: onImport }}
    />
  );
}

function TrackCount({ count }: { count: number }) {
  const label = STRINGS.library.trackCountLabel(count);
  return (
    <View style={styles.count}>
      <DotNumber value={String(count)} size={104} label={`${count} ${label}`} />
      <Text style={styles.countLabel} importantForAccessibility="no">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  header: { paddingHorizontal: spacing.screen, paddingBottom: 24, gap: 26 },
  titleBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: { ...textStyles.screenTitle, color: colors.white },
  // On a dark background: a halo would make this color hard to read.
  alert: {
    ...textStyles.body,
    color: colors.alert,
    backgroundColor: colors.panel,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 29,
  },
  count: { alignItems: 'center', gap: 4, paddingVertical: 24 },
  countLabel: { ...textStyles.body, color: colors.gray },
});
