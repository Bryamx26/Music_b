/** A track ready to be played: its paths are resolved. */
export type QueueTrack = {
  id: number;
  title: string;
  artist: string | null;
  album: string | null;
  durationMs: number;
  audioUri: string;
  artworkUri: string | null;
};

export type PlaybackState = {
  queue: readonly QueueTrack[];
  /** Position of the current track in the queue. Meaningless when the queue is empty. */
  index: number;
  isPlaying: boolean;
  positionMs: number;
  durationMs: number;
  /** False on the last track of a list that is not repeated. */
  hasNext: boolean;
};

export const IDLE_PLAYBACK: PlaybackState = {
  queue: [],
  index: 0,
  isPlaying: false,
  positionMs: 0,
  durationMs: 0,
  hasNext: false,
};

/**
 * From there, "previous" starts the track again instead of leaving it. Same value as Media3, which
 * answers the lock screen and the headphones by itself.
 */
export const RESTART_AFTER_MS = 3000;

export function currentTrack({ queue, index }: PlaybackState): QueueTrack | null {
  return queue[index] ?? null;
}

export function playedFraction({
  positionMs,
  durationMs,
}: Pick<PlaybackState, 'positionMs' | 'durationMs'>): number {
  return durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0;
}

/** Part of the queue known by the native player: `start` included, `end` excluded. */
export type QueueWindow = { start: number; end: number };

/** Giving 10,000 tracks at once to the native player would freeze the app for seconds. */
export const QUEUE_NEIGHBOURS = 10;

export function windowAround(index: number, queueLength: number): QueueWindow {
  return {
    start: Math.max(0, index - QUEUE_NEIGHBOURS),
    end: Math.min(queueLength, index + QUEUE_NEIGHBOURS + 1),
  };
}
