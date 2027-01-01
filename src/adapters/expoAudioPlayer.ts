import { setAudioModeAsync } from 'expo-audio';

import { IDLE_PLAYBACK, type PlaybackState, type QueueTrack } from '../domain/playback';
import type { AudioPlayer, PlaybackListener } from '../domain/ports';
import { PlaylistSession, type SessionStatus } from './playlistSession';

/** Stops the search for a readable track, for example when the whole folder has disappeared. */
const MAX_FAILURES_IN_A_ROW = 10;

/** By then, the new playlist has taken over the lock screen from the previous one. */
const HANDOVER_MS = 1000;

export async function createExpoAudioPlayer(): Promise<AudioPlayer> {
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    // Takes the audio focus for good, so that a call pauses the music. The lock screen needs it too.
    interruptionMode: 'doNotMixPersistent',
  });
  return new ExpoAudioPlayer();
}

class ExpoAudioPlayer implements AudioPlayer {
  private readonly listeners = new Set<PlaybackListener>();
  private state: PlaybackState = IDLE_PLAYBACK;
  private session: PlaylistSession | null = null;
  /**
   * Replaced playlists wait here until the new one plays. Disposing of them at once would stop the
   * Android media service, which cannot be started again while the screen is off.
   */
  private retiredSessions: PlaylistSession[] = [];
  private wantsToPlay = false;
  private isQueueFinished = false;
  private failuresInARow = 0;

  load(queue: readonly QueueTrack[], startIndex: number) {
    this.failuresInARow = 0;
    this.openSession(queue, startIndex, true);
  }

  play() {
    if (this.isQueueFinished) this.seekTo(0);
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

  previous() {
    if (this.state.index === 0) this.seekTo(0);
    else this.session?.previous();
  }

  seekTo(positionMs: number) {
    if (!this.session) return;
    this.isQueueFinished = false;
    this.publish({ ...this.state, positionMs });
    this.session.seekTo(positionMs).catch(() => {
      // The playlist was replaced in the meantime: there is nothing left to move.
    });
  }

  subscribe(listener: PlaybackListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private openSession(queue: readonly QueueTrack[], index: number, shouldPlay: boolean) {
    const track = queue[index];
    if (!track) return;
    this.retireSession();
    this.wantsToPlay = shouldPlay;
    this.isQueueFinished = false;
    this.publish({
      queue,
      index,
      isPlaying: shouldPlay,
      positionMs: 0,
      durationMs: track.durationMs,
    });
    this.session = new PlaylistSession(queue, index, this.handleStatus);
    if (shouldPlay) this.session.play();
  }

  private readonly handleStatus = (status: SessionStatus) => {
    if (status.hasFailed) {
      this.skipFailedTrack(status.index);
      return;
    }
    this.wantsToPlay = status.isPlaying ?? this.wantsToPlay;
    if (status.isPlaying) this.confirmPlayback(status.positionMs);
    if (status.isQueueFinished) this.finishQueue();
    this.followTrack(status.index);
    this.publish({
      ...this.state,
      index: status.index,
      isPlaying: this.wantsToPlay,
      positionMs: status.positionMs,
      durationMs: status.durationMs,
    });
  };

  private confirmPlayback(positionMs: number) {
    this.isQueueFinished = false;
    if (positionMs > 0) this.failuresInARow = 0;
    if (positionMs >= HANDOVER_MS) this.disposeRetiredSessions();
  }

  /** Otherwise, moving the needle back would start the music again by itself. */
  private finishQueue() {
    this.isQueueFinished = true;
    this.pause();
  }

  private followTrack(index: number) {
    const track = this.state.queue[index];
    if (track && index !== this.state.index) this.session?.showOnLockScreen(track);
  }

  /** A playlist never recovers from an error: the rest of the queue goes to a new one. */
  private skipFailedTrack(index: number) {
    const failedTrack = this.state.queue[index];
    const queue = this.state.queue.filter((track) => track !== failedTrack);
    this.failuresInARow += 1;
    if (index < queue.length && this.failuresInARow < MAX_FAILURES_IN_A_ROW) {
      this.openSession(queue, index, this.wantsToPlay);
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
