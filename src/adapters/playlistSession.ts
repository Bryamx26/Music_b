import {
  createAudioPlaylist,
  type AudioMetadata,
  type AudioPlaylist,
  type AudioPlaylistStatus,
  type AudioSource,
} from 'expo-audio';

import { windowAround, type QueueTrack, type QueueWindow } from '../domain/playback';
import { STRINGS } from '../strings';

const STATUS_INTERVAL_MS = 250;

const LOCK_SCREEN_CONTROLS = { showPreviousTrack: true, showNextTrack: true };

/** expo-audio 58 sends the playback errors of a playlist on Android, but its types leave them out. */
type NativeStatus = AudioPlaylistStatus & { error?: unknown };

export type SessionStatus = {
  index: number;
  positionMs: number;
  durationMs: number;
  /** `null` while the track loads: the native player then reports a pause that nobody asked for. */
  isPlaying: boolean | null;
  isQueueFinished: boolean;
  hasFailed: boolean;
};

/**
 * One native playlist, from its creation to its disposal. It only holds the tracks around the
 * current one, and is given more of the queue as the playback moves.
 */
export class PlaylistSession {
  private readonly playlist: AudioPlaylist;
  private readonly subscription: { remove(): void };
  private window: QueueWindow;
  /**
   * Start of the window for each number of tracks it has had. The phone sends a status a little
   * before it arrives here: its track count tells which window its index belongs to.
   */
  private readonly startByTrackCount = new Map<number, number>();

  constructor(
    private readonly queue: readonly QueueTrack[],
    startIndex: number,
    private readonly onStatus: (status: SessionStatus) => void,
  ) {
    // Alone at first, so that the phone prepares this file and not the one before it.
    this.window = { start: startIndex, end: startIndex + 1 };
    this.rememberWindow();
    this.playlist = createAudioPlaylist({
      sources: [this.sourceAt(startIndex)],
      updateInterval: STATUS_INTERVAL_MS,
    });
    this.subscription = this.playlist.addListener('playlistStatusUpdate', this.handleStatus);
    this.growWindow(startIndex);
    this.playlist.setActiveForLockScreen(
      true,
      toLockScreenMetadata(this.trackAt(startIndex)),
      LOCK_SCREEN_CONTROLS,
    );
  }

  play() {
    this.playlist.play();
  }

  pause() {
    this.playlist.pause();
  }

  next() {
    this.playlist.next();
  }

  previous() {
    this.playlist.previous();
  }

  seekTo(positionMs: number): Promise<void> {
    return this.playlist.seekTo(positionMs / 1000);
  }

  showOnLockScreen(track: QueueTrack) {
    this.playlist.updateLockScreenMetadata(toLockScreenMetadata(track));
  }

  /** Silences the playlist for good, but keeps its hold on the lock screen until `dispose`. */
  retire() {
    this.subscription.remove();
    this.playlist.pause();
  }

  dispose() {
    this.playlist.destroy();
    this.playlist.release();
  }

  private readonly handleStatus = (status: NativeStatus) => {
    const index = this.toQueueIndex(status);
    this.growWindow(index);
    this.onStatus({
      index,
      positionMs: status.currentTime * 1000,
      // The phone reports 0 until it has opened the file.
      durationMs: status.duration * 1000 || this.trackAt(index).durationMs,
      isPlaying: status.isLoaded ? status.playing : null,
      isQueueFinished: status.didJustFinish,
      hasFailed: Boolean(status.error),
    });
  };

  private toQueueIndex({ trackCount, currentIndex }: NativeStatus): number {
    return (this.startByTrackCount.get(trackCount) ?? this.window.start) + currentIndex;
  }

  /** One track at a time, always next to the window: each track count matches a single window. */
  private growWindow(index: number) {
    const wanted = windowAround(index, this.queue.length);
    while (this.window.start > wanted.start) this.addBefore();
    while (this.window.end < wanted.end) this.addAfter();
  }

  private addBefore() {
    const start = this.window.start - 1;
    this.window = { ...this.window, start };
    this.rememberWindow();
    this.playlist.insert(this.sourceAt(start), 0);
  }

  private addAfter() {
    const { end } = this.window;
    this.window = { ...this.window, end: end + 1 };
    this.rememberWindow();
    this.playlist.add(this.sourceAt(end));
  }

  private sourceAt(index: number): AudioSource {
    return { uri: this.trackAt(index).audioUri };
  }

  private trackAt(index: number): QueueTrack {
    const track = this.queue[index];
    if (!track) throw new RangeError(`No track ${index} in a queue of ${this.queue.length}.`);
    return track;
  }

  private rememberWindow() {
    const { start, end } = this.window;
    this.startByTrackCount.set(end - start, start);
  }
}

function toLockScreenMetadata({ title, artist, album, artworkUri }: QueueTrack): AudioMetadata {
  return {
    title,
    artist: artist ?? STRINGS.unknownArtist,
    albumTitle: album ?? undefined,
    artworkUrl: artworkUri ?? undefined,
  };
}
