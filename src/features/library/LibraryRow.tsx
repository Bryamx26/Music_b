import { memo } from 'react';

import { formatClock } from '@/domain/time';
import type { Track } from '@/domain/track';
import { STRINGS, speakDuration } from '@/strings';
import { TrackRow } from '@/ui/TrackRow';

type LibraryRowProps = {
  track: Track;
  isCurrent: boolean;
  onOpen: (track: Track) => void;
  onOpenOptions: (trackId: number) => void;
};

export const LibraryRow = memo(function LibraryRow(props: LibraryRowProps) {
  const { track, isCurrent, onOpen, onOpenOptions } = props;
  const artist = track.artist ?? STRINGS.unknownArtist;
  const subtitle = track.isMissing ? STRINGS.library.missingFile : artist;
  return (
    <TrackRow
      title={track.title}
      subtitle={subtitle}
      duration={formatClock(track.durationMs)}
      label={`${track.title}, ${subtitle}, ${speakDuration(track.durationMs)}`}
      isCurrent={isCurrent}
      isMissing={track.isMissing}
      onPress={() => onOpen(track)}
      options={{
        label: STRINGS.track.options(track.title),
        onPress: () => onOpenOptions(track.id),
      }}
    />
  );
});
