import type { AudioMetadata, AudioPlaylistStatus } from 'expo-audio';

type Source = { uri: string };
type Status = AudioPlaylistStatus & { error?: unknown };
type StatusListener = (status: Status) => void;
type NativeState = 'idle' | 'buffering' | 'ready' | 'ended';

/** One track that has been heard, from the moment it starts from its beginning. */
export type Heard = { uri: string; at: number };

/** The sound of a track stopped before its end, and was not put on pause by a button. */
export type Cut = { uri: string; positionMs: number; cause: 'removed' | 'moved' };

type SimulatedPhoneOptions = {
  durationMs?: number;
  /** Time to open a file. */
  loadingMs?: number;
  isUnreadable?: (uri: string) => boolean;
};

const STATUS_INTERVAL_MS = 250;
/** Media3: `C.DEFAULT_MAX_SEEK_TO_PREVIOUS_POSITION_MS`. */
const RESTART_AFTER_MS = 3000;

/**
 * A phone with its own clock, whose player follows AudioPlaylist.kt and BaseAudioPlayer.kt of
 * expo-audio 58.0.12, and ExoPlayer of Media3 1.9.1. Unlike `FakeAudioPlaylist`:
 * - the time passes, so a track loads, plays, ends or fails by itself;
 * - each status holds the true state of the player, and only reaches JavaScript afterwards, because
 *   expo-modules-core always sends its events later (`jsInvoker->invokeAsync`);
 * - JavaScript can be late, and each call from JavaScript to the player can take some time.
 */
export class SimulatedPhone {
  readonly playlists: SimulatedPlaylist[] = [];
  readonly heard: Heard[] = [];
  readonly cuts: Cut[] = [];
  /** What the player does on its own during each call from JavaScript. */
  callCostMs = 0;
  isJsLate = false;
  now = 0;
  statusCount = 0;
  readonly durationMs: number;
  readonly loadingMs: number;
  readonly isUnreadable: (uri: string) => boolean;
  private readonly events: (() => void)[] = [];

  constructor({
    durationMs = 10_000,
    loadingMs = 50,
    isUnreadable = () => false,
  }: SimulatedPhoneOptions = {}) {
    this.durationMs = durationMs;
    this.loadingMs = loadingMs;
    this.isUnreadable = isUnreadable;
  }

  createPlaylist(sources: readonly Source[]): SimulatedPlaylist {
    const playlist = new SimulatedPlaylist(this, sources);
    this.playlists.push(playlist);
    return playlist;
  }

  /** The playlist that holds the lock screen: the last one to ask for it. */
  get active(): SimulatedPlaylist {
    const playlist = this.playlists.at(-1);
    if (!playlist) throw new Error('No playlist was created.');
    return playlist;
  }

  get audible(): SimulatedPlaylist[] {
    return this.playlists.filter(({ isPlaying }) => isPlaying);
  }

  /** Lets the time pass: for the player always, for JavaScript unless it is late. */
  advance(durationMs: number, stepMs = 50) {
    for (let passed = 0; passed < durationMs; passed += stepMs) {
      this.advancePlayers(Math.min(stepMs, durationMs - passed));
      if (!this.isJsLate) this.runJs();
    }
  }

  advancePlayers(durationMs: number) {
    this.now += durationMs;
    this.playlists.forEach((playlist) => playlist.pass(durationMs));
  }

  /** JavaScript reads the events that wait for it. Its answers send others, which wait in turn. */
  runJs() {
    for (let event = this.events.shift(); event; event = this.events.shift()) event();
  }

  sendLater(event: () => void) {
    this.statusCount += 1;
    this.events.push(event);
  }

  // The buttons of Media3, on the lock screen, the headphones and the notification.

  /** `BasePlayer.seekToPrevious`. */
  pressPrevious() {
    const playlist = this.active;
    const canLeave = playlist.positionMs <= RESTART_AFTER_MS && playlist.currentIndexNow > 0;
    playlist.moveTo(canLeave ? playlist.currentIndexNow - 1 : playlist.currentIndexNow);
  }

  pressNext() {
    const playlist = this.active;
    if (playlist.hasNextItem) playlist.moveTo(playlist.currentIndexNow + 1);
  }

  /** `Util.handlePlayButtonAction`: after the end, the last track starts again. */
  pressPlay() {
    const playlist = this.active;
    if (playlist.state === 'ended') playlist.moveTo(playlist.currentIndexNow);
    playlist.setPlayWhenReady(true);
  }

  pressPause() {
    this.active.setPlayWhenReady(false);
  }
}

export class SimulatedPlaylist {
  state: NativeState = 'buffering';
  positionMs = 0;
  lockScreen: AudioMetadata | null = null;
  lockScreenControls: { showPreviousTrack?: boolean; showNextTrack?: boolean } | null = null;
  isDestroyed = false;
  private items: Source[];
  private index = 0;
  private playWhenReady = false;
  private isRepeatingOne = false;
  private intendsToPlay = false;
  private loadingLeftMs: number;
  private untilStatusMs = STATUS_INTERVAL_MS;
  private listener: StatusListener | null = null;

  constructor(
    private readonly phone: SimulatedPhone,
    sources: readonly Source[],
  ) {
    this.items = [...sources];
    this.loadingLeftMs = phone.loadingMs;
    this.sendStatus();
  }

  // What the tests look at.

  get isPlaying() {
    return this.state === 'ready' && this.playWhenReady && !this.isDestroyed;
  }
  get isMeantToPlay() {
    return this.playWhenReady && this.state !== 'ended' && this.state !== 'idle';
  }
  get currentUri() {
    return this.items[this.index]?.uri;
  }
  get currentIndexNow() {
    return this.index;
  }
  get hasNextItem() {
    return this.index < this.items.length - 1;
  }
  get uris() {
    return this.items.map(({ uri }) => uri);
  }

  // What JavaScript calls: src/adapters/playlistSession.ts.

  get currentIndex() {
    this.spendCall();
    return this.index;
  }

  /** ExoPlayer refuses to be read outside the main thread, and expo-audio forgets to go there. */
  get loop(): AudioPlaylistStatus['loop'] {
    throw new Error('Player is accessed on the wrong thread');
  }
  set loop(mode: AudioPlaylistStatus['loop']) {
    this.spendCall();
    this.isRepeatingOne = mode === 'single';
    this.sendStatus();
  }

  addListener(_event: string, listener: StatusListener) {
    this.listener = listener;
    return { remove: () => (this.listener = null) };
  }

  play() {
    this.spendCall();
    this.setPlayWhenReady(true);
  }

  pause() {
    this.spendCall();
    this.setPlayWhenReady(false);
  }

  /** Does nothing at the last track, and then sends nothing either. */
  next() {
    this.spendCall();
    if (this.hasNextItem) this.moveTo(this.index + 1);
  }

  previous() {
    this.spendCall();
    if (this.index > 0) this.moveTo(this.index - 1);
  }

  skipTo(index: number) {
    this.spendCall();
    if (index >= 0 && index < this.items.length) this.moveTo(index);
  }

  async seekTo(seconds: number) {
    this.spendCall();
    this.moveTo(this.index, seconds * 1000);
  }

  insert(source: Source, index: number) {
    this.spendCall();
    if (index < 0 || index > this.items.length) return;
    this.items.splice(index, 0, source);
    if (index <= this.index) this.index += 1;
    this.sendStatus();
  }

  /**
   * `ExoPlayerImpl.removeMediaItemsInternal`. Without its current track, the player goes to the one
   * that followed. When nothing followed, or when it repeats one track, it ends and points at the
   * first track.
   */
  remove(index: number) {
    this.spendCall();
    if (index < 0 || index >= this.items.length) return;
    if (index !== this.index) {
      this.items.splice(index, 1);
      if (index < this.index) this.index -= 1;
    } else {
      if (this.isPlaying) this.recordCut('removed');
      const canGoOn = this.hasNextItem && !this.isRepeatingOne;
      this.change(() => {
        this.items.splice(index, 1);
        this.positionMs = 0;
        if (canGoOn) this.startLoading();
        else {
          this.index = 0;
          if (this.state !== 'idle') this.state = 'ended';
        }
      });
    }
    this.sendStatus();
  }

  setActiveForLockScreen(
    _isActive: boolean,
    metadata: AudioMetadata,
    controls: { showPreviousTrack?: boolean; showNextTrack?: boolean },
  ) {
    this.spendCall();
    this.lockScreen = metadata;
    this.lockScreenControls = controls;
  }

  updateLockScreenMetadata(metadata: AudioMetadata) {
    this.spendCall();
    this.lockScreen = metadata;
  }

  destroy() {
    this.isDestroyed = true;
  }

  release() {
    this.isDestroyed = true;
  }

  // What the player does.

  setPlayWhenReady(playWhenReady: boolean) {
    this.change(() => (this.playWhenReady = playWhenReady));
  }

  moveTo(index: number, positionMs = 0) {
    const isLeaving = this.isPlaying && index !== this.index;
    if (isLeaving) this.recordCut('moved');
    this.change(() => {
      this.index = index;
      this.positionMs = Math.min(positionMs, this.phone.durationMs);
      this.startLoading();
    });
    this.sendStatus({ currentTime: this.positionMs / 1000 });
  }

  pass(durationMs: number) {
    if (this.isDestroyed) return;
    let leftMs = durationMs;
    // A short track can load and end within the same step.
    while (leftMs > 0)
      leftMs = this.isPlaying ? this.passPlaying(leftMs) : this.passLoading(leftMs);
  }

  private passLoading(durationMs: number): number {
    if (this.state !== 'buffering') return 0;
    if (this.loadingLeftMs > durationMs) {
      this.loadingLeftMs -= durationMs;
      return 0;
    }
    const leftMs = durationMs - this.loadingLeftMs;
    this.loadingLeftMs = 0;
    const uri = this.currentUri;
    if (uri !== undefined && this.phone.isUnreadable(uri)) {
      this.change(() => (this.state = 'idle'), { error: { message: 'Source error', code: 2005 } });
      return 0;
    }
    this.change(() => (this.state = 'ready'));
    return leftMs;
  }

  private passPlaying(durationMs: number): number {
    if (this.positionMs === 0) this.phone.heard.push({ uri: this.currentUri!, at: this.phone.now });
    const playedMs = Math.min(durationMs, this.phone.durationMs - this.positionMs);
    this.positionMs += playedMs;
    this.untilStatusMs -= playedMs;
    if (this.positionMs >= this.phone.durationMs) this.endTrack();
    else if (this.untilStatusMs <= 0) {
      this.untilStatusMs = STATUS_INTERVAL_MS;
      this.sendStatus();
    }
    return durationMs - playedMs;
  }

  /** The next file was opened in advance, except when it cannot be read. */
  private endTrack() {
    if (this.isRepeatingOne) {
      this.change(() => (this.positionMs = 0));
      this.sendStatus();
    } else if (this.hasNextItem) {
      this.change(() => {
        this.index += 1;
        this.positionMs = 0;
        if (this.phone.isUnreadable(this.currentUri!)) this.startLoading();
      });
      this.sendStatus();
    } else {
      this.change(() => (this.state = 'ended'));
    }
  }

  private startLoading() {
    this.loadingLeftMs = this.phone.loadingMs;
    // After an error, a player that is not prepared again stays silent.
    if (this.state !== 'idle') this.state = 'buffering';
  }

  /** Sends the statuses of BaseAudioPlayer.kt, in the order of `ExoPlayerImpl.updatePlaybackInfo`. */
  private change(work: () => void, error?: Pick<Status, 'error'>) {
    const before = { state: this.state, isPlaying: this.isPlaying, item: this.items[this.index] };
    work();
    if (this.items[this.index] !== before.item) this.sendStatus();
    if (error) this.sendStatus(error);
    if (this.state !== before.state) {
      const isFinished = this.state === 'ended';
      if (isFinished) this.intendsToPlay = false;
      this.sendStatus(isFinished ? { didJustFinish: true, playing: false } : {});
    }
    if (this.isPlaying !== before.isPlaying) {
      const isTransient = !this.isPlaying && (this.state === 'ended' || this.state === 'buffering');
      if (isTransient) return;
      this.intendsToPlay = this.isPlaying;
      this.sendStatus({ playing: this.isPlaying });
    }
  }

  /** `AudioPlaylist.currentStatus`. */
  private sendStatus(overrides: Partial<Status> = {}) {
    const isBuffering = this.state === 'buffering';
    const status: Status = {
      id: 'simulated',
      currentIndex: this.index,
      trackCount: this.items.length,
      currentTime: this.positionMs / 1000,
      duration: this.state === 'ready' ? this.phone.durationMs / 1000 : 0,
      playing: isBuffering ? this.intendsToPlay : this.isPlaying,
      isBuffering,
      isLoaded: this.state === 'ready' || this.state === 'ended',
      playbackRate: 1,
      muted: false,
      volume: 1,
      loop: this.isRepeatingOne ? 'single' : 'none',
      didJustFinish: false,
      ...overrides,
    };
    this.phone.sendLater(() => this.listener?.(status));
  }

  private recordCut(cause: Cut['cause']) {
    this.phone.cuts.push({ uri: this.currentUri!, positionMs: this.positionMs, cause });
  }

  /** JavaScript waits for the main thread, and the music goes on in the meantime. */
  private spendCall() {
    if (this.phone.callCostMs > 0) this.phone.advancePlayers(this.phone.callCostMs);
  }
}
