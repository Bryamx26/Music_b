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

/** Each one holds a native player: a long run of unreadable tracks must not pile them up. */
const MAX_RETIRED_SESSIONS = 10;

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

  constructor(private readonly random: Random) {}

  load(queue: readonly QueueTrack[], startIndex: number) {
    if (!queue[startIndex]) return;
    const start = { place: 0, trackIndex: startIndex };
    const lap = { lapLength: queue.length, isShuffled: this.mode.isShuffled };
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

  removeTrack(trackId: number) {
    const trackIndex = this.indexOf(trackId);
    if (!this.session || trackIndex < 0) return;
    if (this.session.queue.length === 1) {
      this.stop();
      return;
    }
    this.session.followPhone();
    const isCurrent = trackIndex === this.session.trackIndex;
    if (isCurrent && !this.session.hasNext) this.pause();
    this.session.removeTrack(trackIndex);

    const { queue, track, hasNext } = this.session;
    this.publish({
      ...this.state,
      queue,
      index: this.session.trackIndex,
      hasNext,
      isPlaying: this.wantsToPlay,
      ...(isCurrent && { positionMs: 0, durationMs: track.durationMs }),
    });
  }

  updateTrack(track: QueueTrack) {
    const trackIndex = this.indexOf(track.id);
    if (!this.session || trackIndex < 0) return;
    this.session.replaceTrack(trackIndex, track);
    this.publish({ ...this.state, queue: this.session.queue });
  }

  subscribe(listener: PlaybackListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private indexOf(trackId: number): number {
    return this.state.queue.findIndex(({ id }) => id === trackId);
  }

  private openSession(start: SessionStart, shouldPlay: boolean) {
    this.retireSession();
    this.wantsToPlay = shouldPlay;
    this.session = new PlaylistSession(start, this.mode.repeat, this.random, {
      onStatus: this.handleStatus,
      onTrackFailed: this.skipFailedTrack,
      onPlaylistLost: this.replacePlaylist,
    });
    const { queue, trackIndex, track, hasNext } = this.session;
    this.publish({
      queue,
      index: trackIndex,
      isPlaying: shouldPlay,
      positionMs: 0,
      durationMs: track.durationMs,
      hasNext,
    });
    if (shouldPlay) this.session.play();
  }

  private readonly handleStatus = (status: SessionStatus) => {
    this.wantsToPlay = status.isPlaying ?? this.wantsToPlay;
    if (status.isPlaying && status.positionMs >= HANDOVER_MS) this.disposeRetiredSessions();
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

  private goOnAfterPlaylist() {
    if (!this.session) return;
    if (this.session.hasNext) {
      // The list was repeated, or JavaScript was resumed, when the last known track had just ended.
      this.wantsToPlay = true;
      this.session.goOnAfterEnd();
    } else {
      // Paused first: otherwise, going back to the first track would play it.
      this.pause();
      this.session.returnToFirstTrack();
      this.publish({ ...this.state, isPlaying: false, positionMs: 0 });
    }
  }

  /** The rest of the queue goes to a new playlist, until a track can be read or none is left. */
  private readonly skipFailedTrack = () => {
    if (!this.session) return;
    const { track, hasNext } = this.session;
    const rest = this.session.withoutCurrentTrack();
    if (rest.queue.length > 0) this.openSession(rest, this.wantsToPlay && hasNext);
    else this.stop();
    this.listeners.forEach((listener) => listener.onTrackSkipped(track));
  };

  private readonly replacePlaylist = () => {
    if (!this.session) return;
    this.openSession(this.session.afterCurrentTrack(), this.wantsToPlay && this.session.hasNext);
  };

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
    if (this.retiredSessions.length > MAX_RETIRED_SESSIONS) this.retiredSessions.shift()?.dispose();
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
