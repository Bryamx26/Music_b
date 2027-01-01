import { createStore, type StoreApi } from 'zustand/vanilla';

import { IDLE_PLAYBACK, type PlaybackState, type QueueTrack } from '../domain/playback';
import { nextRepeatMode, type PlayMode } from '../domain/playOrder';
import type { AudioPlayer, FileStore, SettingRepository } from '../domain/ports';
import type { Track } from '../domain/track';

export type PlaybackStoreState = PlaybackState & {
  /** Shuffle and repeat. Kept when the app is closed, unlike the queue. */
  mode: PlayMode;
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
  toggleShuffle(): void;
  /** Repeats nothing, then the list, then the track. */
  changeRepeat(): void;
  dismissSkippedTracks(): void;
};

export function createPlaybackController(
  player: AudioPlayer,
  files: FileStore,
  settings: SettingRepository,
): PlaybackController {
  const store = createStore<PlaybackStoreState>(() => ({
    ...IDLE_PLAYBACK,
    mode: settings.playMode(),
    skippedTracks: [],
  }));

  player.setMode(store.getState().mode);
  player.subscribe({
    onStateChange: (state) => store.setState(state),
    onTrackSkipped: rememberSkippedTrack,
  });

  /** The same track, chosen twice, is announced once. The new list gives its reading time back. */
  function rememberSkippedTrack(track: QueueTrack) {
    const { skippedTracks } = store.getState();
    const isAnnounced = skippedTracks.some(({ id }) => id === track.id);
    store.setState({ skippedTracks: isAnnounced ? [...skippedTracks] : [...skippedTracks, track] });
  }

  function changeMode(change: Partial<PlayMode>) {
    const mode = { ...store.getState().mode, ...change };
    store.setState({ mode });
    player.setMode(mode);
    settings.savePlayMode(mode);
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
    toggleShuffle: () => changeMode({ isShuffled: !store.getState().mode.isShuffled }),
    changeRepeat: () => changeMode({ repeat: nextRepeatMode(store.getState().mode.repeat) }),
    dismissSkippedTracks: () => store.setState({ skippedTracks: [] }),
  };
}
