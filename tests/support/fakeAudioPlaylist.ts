import type { AudioPlaylistStatus } from 'expo-audio';

type Status = AudioPlaylistStatus & { error?: unknown };
type StatusListener = (status: Status) => void;
type Source = { uri: string };

/**
 * Behaves like the Android playlist of expo-audio 58 (AudioPlaylist.kt): each change sends a
 * status, and after an error the playlist never plays again. Statuses arrive at once, unless they
 * are held back to play the part of a slow JavaScript.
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
  readonly seekTo = jest.fn(async (seconds: number) => {
    this.currentTime = seconds;
  });
  readonly release = jest.fn();
  readonly setActiveForLockScreen = jest.fn();
  readonly updateLockScreenMetadata = jest.fn();
  private listener: StatusListener | null = null;
  private heldStatuses: Status[] | null = null;
  private currentTime = 0;
  private loopMode: AudioPlaylistStatus['loop'] = 'none';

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

  set loop(mode: AudioPlaylistStatus['loop']) {
    this.loopMode = mode;
    this.send();
  }

  /** ExoPlayer refuses to be read outside the main thread, and expo-audio forgets to go there. */
  get loop(): AudioPlaylistStatus['loop'] {
    throw new Error('Player is accessed on the wrong thread');
  }

  add(source: Source) {
    this.sources.push(source);
    this.send();
  }

  insert(source: Source, index: number) {
    if (index < 0 || index > this.sources.length) return;
    this.sources.splice(index, 0, source);
    if (index <= this.currentIndex) this.currentIndex += 1;
    this.send();
  }

  /**
   * When the current track is removed, the next one takes its place. When nothing follows, or when
   * one track is repeated, the playlist ends and points at its first track: see
   * `ExoPlayerImpl.removeMediaItemsInternal` in Media3 1.9.1.
   */
  remove(index: number) {
    if (index < 0 || index >= this.sources.length) return;
    const isCurrent = index === this.currentIndex;
    const isLast = index === this.sources.length - 1;
    this.sources.splice(index, 1);
    if (index < this.currentIndex) this.currentIndex -= 1;
    if (isCurrent) this.currentTime = 0;
    if (isCurrent && (isLast || this.loopMode === 'single')) {
      this.currentIndex = 0;
      this.send({ isLoaded: true, didJustFinish: true });
    }
    this.send();
  }

  /** Starts the track from its beginning, even the current one. */
  skipTo(index: number) {
    if (index < 0 || index >= this.sources.length) return;
    this.goTo(index);
    this.currentTime = 0;
    this.send();
  }

  /** The sound reaches the end of the track by itself: JavaScript has nothing to do with it. */
  finishTrack() {
    if (this.loopMode === 'single') {
      this.currentTime = 0;
      this.send({ playing: true, isLoaded: true });
    } else if (this.currentIndex < this.sources.length - 1) {
      this.goTo(this.currentIndex + 1);
      this.send({ playing: true, isBuffering: true });
      this.send({ playing: true, isLoaded: true });
    } else {
      this.send({ isLoaded: true, didJustFinish: true });
    }
  }

  holdStatuses() {
    this.heldStatuses ??= [];
  }

  /** What JavaScript answers can send other statuses, which wait for their turn. */
  deliverStatuses() {
    for (const status of this.heldStatuses ?? []) this.listener?.(status);
    this.heldStatuses = null;
  }

  /** Beyond the tracks that it holds, the phone does nothing, and says nothing. */
  next() {
    if (this.currentIndex >= this.sources.length - 1) return;
    this.goTo(this.currentIndex + 1);
    this.send();
  }

  previous() {
    if (this.currentIndex <= 0) return;
    this.goTo(this.currentIndex - 1);
    this.send();
  }

  private goTo(index: number) {
    if (index !== this.currentIndex) this.currentTime = 0;
    this.currentIndex = index;
  }

  destroy() {
    this.isDestroyed = true;
  }

  /** Sends what the phone would send, such as `{ playing: true, isLoaded: true }`. */
  send(overrides: Partial<Status> = {}) {
    this.currentTime = overrides.currentTime ?? this.currentTime;
    const status: Status = {
      id: 'fake',
      currentIndex: this.currentIndex,
      trackCount: this.sources.length,
      currentTime: this.currentTime,
      duration: 0,
      playing: false,
      isBuffering: false,
      isLoaded: false,
      playbackRate: 1,
      muted: false,
      volume: 1,
      loop: this.loopMode,
      didJustFinish: false,
      ...overrides,
    };
    if (this.heldStatuses) this.heldStatuses.push(status);
    else this.listener?.(status);
  }
}
