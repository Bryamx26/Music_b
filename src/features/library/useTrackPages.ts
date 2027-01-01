import { useState } from 'react';

import type { TrackList } from '@/domain/collection';
import type { Track } from '@/domain/track';
import { useServices } from '@/services/ServicesContext';

import { useLibraryVersion } from './useLibraryReading';

const PAGE_SIZE = 200;

/** What has been read, and when: another list or a change of the library makes it out of date. */
type LoadedTracks = { listKey: string; version: number; tracks: Track[] };

/**
 * The first tracks of a list, then the following ones as the user scrolls: reading 10,000 tracks at
 * once would hold the screen.
 */
export function useTrackPages(list: TrackList) {
  const { library } = useServices();
  const version = useLibraryVersion();
  const listKey = JSON.stringify(list);
  const readFirst = (limit: number): LoadedTracks => ({
    listKey,
    version,
    tracks: library.listTracks(list, { offset: 0, limit }),
  });
  const [loaded, setLoaded] = useState(() => readFirst(PAGE_SIZE));

  if (loaded.listKey !== listKey) setLoaded(readFirst(PAGE_SIZE));
  else if (loaded.version !== version) {
    setLoaded(readFirst(Math.max(PAGE_SIZE, loaded.tracks.length)));
  }

  function loadMore() {
    const offset = loaded.tracks.length;
    const nextTracks = library.listTracks(list, { offset, limit: PAGE_SIZE });
    if (nextTracks.length === 0) return;
    setLoaded({ ...loaded, tracks: [...loaded.tracks, ...nextTracks] });
  }

  return { tracks: loaded.tracks, loadMore };
}
