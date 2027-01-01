import { IDLE_PLAYBACK, type PlaybackState } from '@/domain/playback';
import type { AudioPlayer, PlaybackListener } from '@/domain/ports';

export type FakeAudioPlayer = AudioPlayer & {
  /** Changes the state as the phone would. */
  become(change: Partial<PlaybackState>): void;
  skip(trackId: number): void;
};

/** A player without sound, which obeys at once. */
export function createFakeAudioPlayer(): FakeAudioPlayer {
  const listeners = new Set<PlaybackListener>();
  let state = IDLE_PLAYBACK;

  function become(change: Partial<PlaybackState>) {
    state = { ...state, ...change };
    listeners.forEach((listener) => listener.onStateChange(state));
  }
  const goTo = (index: number) =>
    become({
      index,
      positionMs: 0,
      durationMs: state.queue[index]?.durationMs ?? 0,
      hasNext: index < state.queue.length - 1,
    });

  return {
    become,
    skip(trackId) {
      const track = state.queue.find(({ id }) => id === trackId);
      if (track) listeners.forEach((listener) => listener.onTrackSkipped(track));
    },
    load(queue, startIndex) {
      become({ queue, isPlaying: true });
      goTo(startIndex);
    },
    play: () => become({ isPlaying: true }),
    pause: () => become({ isPlaying: false }),
    next: () => goTo(state.index + 1),
    previous: () => goTo(Math.max(0, state.index - 1)),
    seekTo: (positionMs) => become({ positionMs }),
    setMode: jest.fn(),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
