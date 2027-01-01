import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CatalogAlbumDetails, CatalogTrack } from '@/domain/catalog';
import { useStartImport } from '@/features/import/useImport';
import { TrackOptions } from '@/features/library/TrackOptions';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { ListBar } from '@/features/player/ListBar';
import { FileSizeLimit } from '@/features/settings/FileSizeLimit';
import { LimitNote } from '@/features/settings/LimitNote';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { Backdrop } from '@/ui/Backdrop';
import { BottomSheet } from '@/ui/BottomSheet';
import { Delayed } from '@/ui/Delayed';
import { TitleBar } from '@/ui/TitleBar';
import { backdrops, colors, spacing } from '@/ui/theme';

import { AlbumHeader } from './AlbumHeader';
import { WaitingTile } from './AlbumTile';
import { CatalogFailure } from './CatalogFailure';
import { CatalogTrackRow } from './CatalogTrackRow';
import { useAlbum } from './useAlbum';
import { useAlbumDownload } from './useAlbumDownload';

/** An album of the catalogue, whose tracks can be downloaded. */
export function AlbumScreen() {
  const { goBack } = useScreenMoves();
  const insets = useSafeAreaInsets();
  const { state, retry } = useAlbum(useLocalSearchParams<{ id: string }>().id);
  const [barHeight, setBarHeight] = useState(0);
  const titleBar = (
    <View style={[styles.titleBar, { paddingTop: insets.top + 12 }]}>
      <TitleBar title={STRINGS.album.title} backLabel={STRINGS.back} onBack={goBack} />
    </View>
  );
  return (
    <View style={styles.screen}>
      <Backdrop halos={backdrops.catalog} />
      {state.status === 'ready' ? (
        <AlbumTracks
          album={state.album}
          titleBar={titleBar}
          bottomPadding={Math.max(barHeight, insets.bottom) + 16}
        />
      ) : (
        <>
          {titleBar}
          {state.status === 'loading' ? (
            <Delayed>
              <View accessible accessibilityLabel={STRINGS.album.loading}>
                <WaitingTile />
              </View>
            </Delayed>
          ) : (
            <CatalogFailure problem={state.problem} onRetry={retry} />
          )}
        </>
      )}
      <ListBar tab="catalog" onHeightChange={setBarHeight} />
    </View>
  );
}

type AlbumTracksProps = {
  album: CatalogAlbumDetails;
  titleBar: ReactElement;
  bottomPadding: number;
};

function AlbumTracks({ album, titleBar, bottomPadding }: AlbumTracksProps) {
  const { downloads } = useServices();
  const { startImport } = useStartImport();
  const { limitBytes, knownTracks, pendingIds, remainingTracks } = useAlbumDownload(album);
  const [optionsTrackId, setOptionsTrackId] = useState<number | null>(null);
  const [isLimitOpen, setIsLimitOpen] = useState(false);
  const download = useCallback(
    (track: CatalogTrack) => downloads.add(album, [track]),
    [downloads, album],
  );
  const openLimit = useCallback(() => setIsLimitOpen(true), []);
  const closeOptions = useCallback(() => setOptionsTrackId(null), []);
  return (
    <>
      <FlashList
        data={album.tracks}
        extraData={[knownTracks, limitBytes]}
        keyExtractor={({ sourceId }) => sourceId}
        renderItem={({ item }) => (
          <CatalogTrackRow
            track={item}
            libraryTrackId={knownTracks.get(item.sourceId) ?? null}
            limitBytes={limitBytes}
            onDownload={download}
            onOpenOptions={setOptionsTrackId}
            onChangeLimit={openLimit}
          />
        )}
        ListHeaderComponent={
          <>
            {titleBar}
            <AlbumHeader
              album={album}
              remainingTracks={remainingTracks}
              pendingIds={pendingIds}
              isComplete={album.tracks.every(({ sourceId }) => knownTracks.has(sourceId))}
            />
          </>
        }
        maintainVisibleContentPosition={{ disabled: true }}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
      />
      <TrackOptions trackId={optionsTrackId} onImport={startImport} onClose={closeOptions} />
      <BottomSheet
        isOpen={isLimitOpen}
        title={STRINGS.album.limitTitle}
        closeLabel={STRINGS.close}
        onClose={() => setIsLimitOpen(false)}
      >
        <FileSizeLimit>
          <LimitNote />
        </FileSizeLimit>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.smokeBottom },
  titleBar: { paddingHorizontal: spacing.screen, paddingBottom: 14 },
});
