import { useStore } from 'zustand';

import { currentTrack, playedFraction } from '@/domain/playback';
import type { PlaybackStoreState } from '@/services/playbackController';
import { useServices } from '@/services/ServicesContext';

export function usePlayback<Slice>(select: (state: PlaybackStoreState) => Slice): Slice {
  return useStore(useServices().playback.store, select);
}

export function useCurrentTrack() {
  return usePlayback(currentTrack);
}

/** Position rounded down to the second: what uses it is drawn once a second, not at each status. */
export function usePlayedTime() {
  const positionMs = usePlayback((state) => Math.floor(state.positionMs / 1000) * 1000);
  const durationMs = usePlayback((state) => state.durationMs);
  return { positionMs, durationMs, fraction: playedFraction({ positionMs, durationMs }) };
}
