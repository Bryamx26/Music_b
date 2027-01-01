import { useEffect } from 'react';

import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { Notice } from '@/ui/Notice';

import { usePlayback } from './usePlayback';

const READING_TIME_MS = 5000;

/** Says that a track could not be read, whatever the screen. */
export function SkippedTrackNotice() {
  const { playback } = useServices();
  const skippedTrack = usePlayback((state) => state.skippedTrack);

  useEffect(() => {
    if (!skippedTrack) return;
    const timer = setTimeout(playback.dismissSkippedTrack, READING_TIME_MS);
    return () => clearTimeout(timer);
  }, [skippedTrack, playback]);

  return skippedTrack && <Notice text={STRINGS.player.trackSkipped(skippedTrack.title)} />;
}
