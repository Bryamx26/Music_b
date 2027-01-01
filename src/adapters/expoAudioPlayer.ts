import { setAudioModeAsync } from 'expo-audio';

import {
  IDLE_PLAYBACK,
  RESTART_AFTER_MS,
  type PlaybackState,
  type QueueTrack,
} from '../domain/playback';
import { DEFAULT_PLAY_MODE, orderFrom, type PlayMode, type Random } from '../domain/playOrder';
import type { AudioPlayer, PlaybackListener } from '../domain/ports';
import { PlaylistSession, type SessionStart, type SessionStatus } from './playlistSession';

/** Stops the search for a readable track, for example when the whole folder has disappeared. */
const MAX_FAILURES_IN_A_ROW = 10;

/** By then, the new playlist has taken over the lock screen from the previous one. */
const HANDOVER_MS = 1000;

export async function createExpoAudioPlayer(random: Random = Math.random): Promise<AudioPlayer> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    // Takes the audio focus for good, so that a call pauses the music. The lock screen needs it too.
    interruptionMode: 'doNotMixPersistent',
  });
  return new ExpoAudioPlayer(random);
}

class ExpoAudioPlayer implements AudioPlayer {
  private readonly listeners = new Set<PlaybackListener>();
  private state: PlaybackState = IDLE_PLAYBACK;
  private mode: PlayMode = DEFAULT_PLAY_MODE;
  private session: PlaylistSession | null = null;
  /**
   * Replaced playlists wait here until the new one plays. Disposing of them at once would stop the
   * Android media service, which cannot be started again while the screen is off.
   */
  private retiredSessions: PlaylistSession[] = [];
  private wantsToPlay = false;
  private failuresInARow = 0;

  constructor(private readonly random: Random) {}

  load(queue: readonly QueueTrack[], startIndex: number) {
    if (!queue[startIndex]) return;
    const start = { place: 0, trackIndex: startIndex };
    const lap = { lapLength: queue.length, isShuffled: this.mode.isShuffled };
    this.failuresInARow = 0;
    this.openSession({ queue, order: orderFrom(start, lap, this.random), place: 0 }, true);
  }

  play() {
    this.wantsToPlay = true;
    this.session?.play();
  }

  pause() {
    this.wantsToPlay = false;
    this.session?.pause();
  }

  next() {
    this.session?.next();
  }

  /** Same rule as Media3 for the lock screen and the headphones (`BasePlayer.seekToPrevious`). */
  previous() {
    const hasJustStarted = this.state.positionMs <= RESTART_AFTER_MS;
    if (hasJustStarted && this.session?.hasPrevious) this.session.previous();
    else this.seekTo(0);
  }

  seekTo(positionMs: number) {
    if (!this.session) return;
    this.publish({ ...this.state, positionMs });
    this.session.seekTo(positionMs);
  }

  setMode(mode: PlayMode) {
    this.mode = mode;
    if (!this.session) return;
    this.session.setMode(mode);
    this.publish({ ...this.state, hasNext: this.session.hasNext });
  }

  subscribe(listener: PlaybackListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private openSession(start: SessionStart, shouldPlay: boolean) {
    this.retireSession();
    this.wantsToPlay = shouldPlay;
    this.session = new PlaylistSession(start, this.mode.repeat, this.random, this.handleStatus);
    const { trackIndex, hasNext } = this.session;
    this.publish({
      queue: start.queue,
      index: trackIndex,
      isPlaying: shouldPlay,
      positionMs: 0,
      durationMs: start.queue[trackIndex]?.durationMs ?? 0,
      hasNext,
    });
    if (shouldPlay) this.session.play();
  }

  private readonly handleStatus = (status: SessionStatus) => {
    if (status.hasFailed) {
      this.skipFailedTrack(status.trackIndex);
      return;
    }
    this.wantsToPlay = status.isPlaying ?? this.wantsToPlay;
    if (status.isPlaying) this.confirmPlayback(status.positionMs);
    this.publish({
      ...this.state,
      index: status.trackIndex,
      isPlaying: this.wantsToPlay,
      positionMs: status.positionMs,
      durationMs: status.durationMs,
      hasNext: status.hasNext,
    });
    if (status.isPlaylistFinished) this.goOnAfterPlaylist();
  };

  private confirmPlayback(positionMs: number) {
    if (positionMs > 0) this.failuresInARow = 0;
    if (positionMs >= HANDOVER_MS) this.disposeRetiredSessions();
  }

  private goOnAfterPlaylist() {
    if (!this.session) return;
    if (this.session.hasNext) {
      // The list was repeated, or JavaScript was resumed, when the last known track had just ended.
      this.session.next();
      this.play();
    } else {
      // Paused first: otherwise, going back to the first track would play it.
      this.pause();
      this.session.returnToFirstTrack();
      this.publish({ ...this.state, isPlaying: false, positionMs: 0 });
    }
  }

  /** A playlist never recovers from an error: the rest of the queue goes to a new one. */
  private skipFailedTrack(trackIndex: number) {
    if (!this.session) return;
    const failedTrack = this.state.queue[trackIndex];
    const { hasNext } = this.session;
    const rest = this.session.withoutCurrentTrack();
    this.failuresInARow += 1;
    if (rest.queue.length > 0 && this.failuresInARow < MAX_FAILURES_IN_A_ROW) {
      this.openSession(rest, this.wantsToPlay && hasNext);
    } else {
      this.stop();
    }
    if (failedTrack) this.listeners.forEach((listener) => listener.onTrackSkipped(failedTrack));
  }

  private stop() {
    this.retireSession();
    this.disposeRetiredSessions();
    this.wantsToPlay = false;
    this.publish(IDLE_PLAYBACK);
  }

  private retireSession() {
    if (!this.session) return;
    this.session.retire();
    this.retiredSessions.push(this.session);
    this.session = null;
  }

  private disposeRetiredSessions() {
    this.retiredSessions.forEach((session) => session.dispose());
    this.retiredSessions = [];
  }

  private publish(state: PlaybackState) {
    this.state = state;
    this.listeners.forEach((listener) => listener.onStateChange(state));
  }
}
