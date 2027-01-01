import { useEffect } from 'react';

import { useServices } from '@/services/ServicesContext';
import { describeSkippedTracks } from '@/strings';
import { Notice } from '@/ui/Notice';

import { useIsInForeground } from './useIsInForeground';
import { usePlayback } from './usePlayback';

const READING_TIME_MS = 5000;

/** Says which tracks could not be read, whatever the screen, once somebody can see it. */
export function SkippedTracksNotice() {
  const { playback } = useServices();
  const skippedTracks = usePlayback((state) => state.skippedTracks);
  const isInForeground = useIsInForeground();
  const isShown = isInForeground && skippedTracks.length > 0;

  useEffect(() => {
    if (!isShown) return;
    const timer = setTimeout(playback.dismissSkippedTracks, READING_TIME_MS);
    return () => clearTimeout(timer);
    // `skippedTracks`: one more track changes the text, so its reading time starts again.
  }, [isShown, skippedTracks, playback]);

  return (
    isShown && <Notice text={describeSkippedTracks(skippedTracks.map(({ title }) => title))} />
  );
}
