import { createStore, type StoreApi } from 'zustand/vanilla';

import { IDLE_PLAYBACK, type PlaybackState, type QueueTrack } from '../domain/playback';
import type { AudioPlayer, FileStore } from '../domain/ports';
import type { Track } from '../domain/track';

export type PlaybackStoreState = PlaybackState & {
  /** The tracks that could not be read, until the user has been told. */
  skippedTracks: readonly QueueTrack[];
};

export type PlaybackController = {
  store: StoreApi<PlaybackStoreState>;
  /** Plays the whole list, starting with one of its tracks. Missing files are left out. */
  playList(tracks: readonly Track[], firstTrackId: number): void;
  togglePlay(): void;
  next(): void;
  previous(): void;
  seekTo(positionMs: number): void;
  dismissSkippedTracks(): void;
};

export function createPlaybackController(
  player: AudioPlayer,
  files: FileStore,
): PlaybackController {
  const store = createStore<PlaybackStoreState>(() => ({ ...IDLE_PLAYBACK, skippedTracks: [] }));

  player.subscribe({
    onStateChange: (state) => store.setState(state),
    onTrackSkipped: rememberSkippedTrack,
  });

  /** The same track, chosen twice, is announced once. */
  function rememberSkippedTrack(track: QueueTrack) {
    const { skippedTracks } = store.getState();
    if (skippedTracks.some(({ id }) => id === track.id)) return;
    store.setState({ skippedTracks: [...skippedTracks, track] });
  }

  function toQueueTrack({ filePath, artworkPath, ...track }: Track): QueueTrack {
    const { id, title, artist, album, durationMs } = track;
    return {
      id,
      title,
      artist,
      album,
      durationMs,
      audioUri: files.toUri(filePath),
      artworkUri: artworkPath && files.toUri(artworkPath),
    };
  }

  return {
    store,
    playList(tracks, firstTrackId) {
      const queue = tracks.filter(({ isMissing }) => !isMissing).map(toQueueTrack);
      const startIndex = queue.findIndex(({ id }) => id === firstTrackId);
      if (startIndex >= 0) player.load(queue, startIndex);
    },
    togglePlay() {
      if (store.getState().isPlaying) player.pause();
      else player.play();
    },
    next: () => player.next(),
    previous: () => player.previous(),
    seekTo: (positionMs) => player.seekTo(positionMs),
    dismissSkippedTracks: () => store.setState({ skippedTracks: [] }),
  };
}
