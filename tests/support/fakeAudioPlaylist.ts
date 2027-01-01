import type { AudioPlaylistStatus } from 'expo-audio';

type StatusListener = (status: AudioPlaylistStatus & { error?: unknown }) => void;
type Source = { uri: string };

/**
 * Behaves like the Android playlist of expo-audio 58 (AudioPlaylist.kt): each change sends a
 * status, and after an error the playlist never plays again.
 */
export class FakeAudioPlaylist {
  static all: FakeAudioPlaylist[] = [];
  static get last(): FakeAudioPlaylist {
    const playlist = FakeAudioPlaylist.all.at(-1);
    if (!playlist) throw new Error('No playlist was created.');
    return playlist;
  }

  currentIndex = 0;
  isDestroyed = false;
  readonly play = jest.fn();
  readonly pause = jest.fn();
  readonly seekTo = jest.fn(async (_seconds: number) => undefined);
  readonly release = jest.fn();
  readonly setActiveForLockScreen = jest.fn();
  readonly updateLockScreenMetadata = jest.fn();
  private listener: StatusListener | null = null;

  constructor(readonly sources: Source[]) {
    FakeAudioPlaylist.all.push(this);
  }

  get currentUri() {
    return this.sources[this.currentIndex]?.uri;
  }

  addListener(_event: string, listener: StatusListener) {
    this.listener = listener;
    return { remove: () => (this.listener = null) };
  }

  add(source: Source) {
    this.sources.push(source);
    this.send();
  }

  insert(source: Source, index: number) {
    this.sources.splice(index, 0, source);
    if (index <= this.currentIndex) this.currentIndex += 1;
    this.send();
  }

  next() {
    this.currentIndex = Math.min(this.currentIndex + 1, this.sources.length - 1);
    this.send();
  }

  previous() {
    this.currentIndex = Math.max(this.currentIndex - 1, 0);
    this.send();
  }

  destroy() {
    this.isDestroyed = true;
  }

  /** Sends what the phone would send, such as `{ playing: true, isLoaded: true }`. */
  send(overrides: Partial<AudioPlaylistStatus> & { error?: unknown } = {}) {
    this.listener?.({
      id: 'fake',
      currentIndex: this.currentIndex,
      trackCount: this.sources.length,
      currentTime: 0,
      duration: 0,
      playing: false,
      isBuffering: false,
      isLoaded: false,
      playbackRate: 1,
      muted: false,
      volume: 1,
      loop: 'none',
      didJustFinish: false,
      ...overrides,
    });
  }
}
