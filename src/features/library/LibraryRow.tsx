import { memo } from 'react';

import { formatClock } from '@/domain/time';
import type { Track } from '@/domain/track';
import { STRINGS, speakDuration } from '@/strings';
import { TrackRow } from '@/ui/TrackRow';

type LibraryRowProps = {
  track: Track;
  isCurrent: boolean;
  onOpen: (track: Track) => void;
};

export const LibraryRow = memo(function LibraryRow({ track, isCurrent, onOpen }: LibraryRowProps) {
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
    />
  );
});
