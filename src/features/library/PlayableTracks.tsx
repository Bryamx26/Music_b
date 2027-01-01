import { useCallback, useState, type ReactElement } from 'react';
import { Keyboard } from 'react-native';

import type { TrackList } from '@/domain/collection';
import type { Track } from '@/domain/track';
import { PickerFailure } from '@/features/import/PickerFailure';
import { useStartImport } from '@/features/import/useImport';
import { useCurrentTrack } from '@/features/player/usePlayback';
import { useServices } from '@/services/ServicesContext';

import { LibraryRow } from './LibraryRow';
import { PagedTracks } from './PagedTracks';
import { TrackOptions } from './TrackOptions';

type PlayableTracksProps = { list: TrackList; header?: ReactElement; empty?: ReactElement };

/** A list whose tracks can be played, and have their options. The whole list becomes the queue. */
export function PlayableTracks({ list, header, empty }: PlayableTracksProps) {
  const { launcher } = useServices();
  const { startImport, hasPickerFailed } = useStartImport();
  const currentTrackId = useCurrentTrack()?.id ?? null;
  const [optionsTrackId, setOptionsTrackId] = useState<number | null>(null);

  const openTrack = useCallback(
    ({ id, isMissing }: Track) => {
      Keyboard.dismiss();
      if (isMissing) void startImport();
      else launcher.playFrom(list, id);
    },
    [launcher, list, startImport],
  );

  const openOptions = useCallback((trackId: number) => {
    Keyboard.dismiss();
    setOptionsTrackId(trackId);
  }, []);

  return (
    <>
      <PagedTracks
        list={list}
        header={
          <>
            {header}
            {hasPickerFailed && <PickerFailure />}
          </>
        }
        empty={empty}
        extraData={currentTrackId}
        renderTrack={(track) => (
          <LibraryRow
            track={track}
            isCurrent={track.id === currentTrackId}
            onOpen={openTrack}
            onOpenOptions={openOptions}
          />
        )}
      />
      <TrackOptions
        trackId={optionsTrackId}
        categoryId={list.type === 'category' ? list.id : undefined}
        onImport={startImport}
        onClose={() => setOptionsTrackId(null)}
      />
    </>
  );
}
