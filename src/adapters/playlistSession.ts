import {
  createAudioPlaylist,
  type AudioLockScreenOptions,
  type AudioMetadata,
  type AudioPlaylist,
  type AudioPlaylistStatus,
} from 'expo-audio';
import { Platform } from 'react-native';

import type { QueueTrack } from '../domain/playback';
import {
  extendOrder,
  hasTrackAfter,
  hasTrackBefore,
  lapAround,
  neighbourPlaces,
  orderFrom,
  reachablePlaces,
  trackIndexAt,
  withoutTrackAt,
  type PlayMode,
  type PlayOrder,
  type Random,
  type RepeatMode,
  type Slot,
} from '../domain/playOrder';
import { STRINGS } from '../strings';
import { PlaylistLayouts } from './playlistLayouts';

const STATUS_INTERVAL_MS = 250;

const ANDROID_13 = 33;

/** expo-audio 58 sends the playback errors of a playlist on Android, but its types leave them out. */
type NativeStatus = AudioPlaylistStatus & { error?: unknown };

export type SessionStatus = {
  trackIndex: number;
  positionMs: number;
  durationMs: number;
  hasNext: boolean;
  /** `null` while the track loads: the native player then reports a pause that nobody asked for. */
  isPlaying: boolean | null;
  /** Nothing follows the track that has just ended. */
  isPlaylistFinished: boolean;
  hasFailed: boolean;
};

/** What to play, and from where. */
export type SessionStart = {
  queue: readonly QueueTrack[];
  order: PlayOrder;
  place: number;
};

/**
 * One native playlist, from its creation to its disposal. It only holds the tracks around the
 * current one, and is given more of them as the playback moves. They go through the end of the list
 * when it is repeated, so that the phone goes on by itself while JavaScript is paused.
 */
export class PlaylistSession {
  private readonly queue: readonly QueueTrack[];
  private readonly playlist: AudioPlaylist;
  private readonly subscription: { remove(): void };
  private readonly layouts: PlaylistLayouts;
  private order: PlayOrder;
  private place: number;
  private lockScreenTrack: QueueTrack;

  constructor(
    { queue, order, place }: SessionStart,
    private repeat: RepeatMode,
    private readonly random: Random,
    private readonly onStatus: (status: SessionStatus) => void,
  ) {
    this.queue = queue;
    this.order = extendOrder(order, { start: place, end: place + 1 }, random);
    this.place = place;
    const slot = this.slotAt(place);
    this.layouts = new PlaylistLayouts(slot);
    this.lockScreenTrack = this.trackOf(slot);
    // Alone at first, so that the phone prepares this file and not the one before it.
    this.playlist = createAudioPlaylist({
      sources: [this.sourceOf(slot)],
      updateInterval: STATUS_INTERVAL_MS,
    });
    this.applyRepeat();
    this.holdNeighbours(place);
    this.playlist.setActiveForLockScreen(
      true,
      toLockScreenMetadata(this.lockScreenTrack),
      lockScreenControls(),
    );
    this.subscription = this.playlist.addListener('playlistStatusUpdate', this.handleStatus);
  }

  get trackIndex(): number {
    return this.slotAt(this.place).trackIndex;
  }

  get hasNext(): boolean {
    return hasTrackAfter(this.order, this.place, this.repeat);
  }

  get hasPrevious(): boolean {
    return hasTrackBefore(this.order, this.place, this.repeat);
  }

  /** What is left when the current track cannot be read. After the last one, back to the first one. */
  withoutCurrentTrack(): SessionStart {
    const { trackIndex } = this;
    const { order, place } = withoutTrackAt(this.order, this.place);
    return {
      queue: this.queue.filter((_, index) => index !== trackIndex),
      order,
      place: this.hasNext ? place : order.start,
    };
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

  seekTo(positionMs: number) {
    this.playlist.seekTo(positionMs / 1000).catch(() => {
      // The playlist was disposed of in the meantime: there is nothing left to move.
    });
  }

  /** Back to the track that starts the list, in the order in which it has been played. */
  returnToFirstTrack() {
    const firstPlace = lapAround(this.order, this.place).start;
    if (firstPlace === this.place) this.seekTo(0);
    else this.skipTo(firstPlace);
  }

  /** Changes what surrounds the current track, which goes on without noticing. */
  setMode({ isShuffled, repeat }: PlayMode) {
    // The phone may have reached another track since its last status.
    const slot = this.layouts.latest[this.playlist.currentIndex] ?? this.slotAt(this.place);
    this.place = slot.place;
    if (isShuffled !== this.order.isShuffled) {
      this.order = orderFrom(slot, { ...this.order, isShuffled }, this.random);
    }
    if (repeat !== this.repeat) {
      this.repeat = repeat;
      this.applyRepeat();
    }
    this.holdNeighbours(slot.place);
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
    const slot = this.layouts.findSlot(status);
    // Otherwise, the order has changed since this status, and the phone is elsewhere.
    if (!slot || !this.layouts.latest.includes(slot)) return;
    this.place = slot.place;
    this.holdNeighbours(slot.place);
    this.showOnLockScreen(this.trackOf(slot));
    this.onStatus({
      trackIndex: slot.trackIndex,
      positionMs: status.currentTime * 1000,
      // The phone reports 0 until it has opened the file.
      durationMs: status.duration * 1000 || this.trackOf(slot).durationMs,
      hasNext: this.hasNext,
      isPlaying: status.isLoaded ? status.playing : null,
      isPlaylistFinished: status.didJustFinish,
      hasFailed: Boolean(status.error),
    });
  };

  /**
   * Repeating the whole list is not left to the phone: it would repeat the few tracks it knows.
   * Never read `loop`: expo-audio 58 reads it outside the main thread, which ExoPlayer refuses.
   */
  private applyRepeat() {
    this.playlist.loop = this.repeat === 'one' ? 'single' : 'none';
  }

  /**
   * Takes back the tracks that are no longer in the order, then adds the missing ones. Each step
   * starts from what the playlist holds at that moment, as a status can come between two of them.
   */
  private holdNeighbours(place: number) {
    const neighbours = neighbourPlaces(this.order, place, this.repeat);
    this.order = extendOrder(this.order, neighbours, this.random);
    const reachable = reachablePlaces(this.order, place, this.repeat);
    const isOutOfOrder = (slot: Slot) =>
      slot.place < reachable.start ||
      slot.place >= reachable.end ||
      slot.trackIndex !== trackIndexAt(this.order, slot.place);

    let index = this.layouts.latest.findIndex(isOutOfOrder);
    while (index >= 0) {
      this.removeAt(index);
      index = this.layouts.latest.findIndex(isOutOfOrder);
    }
    for (let neighbour = neighbours.start; neighbour < neighbours.end; neighbour += 1) {
      this.hold(neighbour);
    }
  }

  private skipTo(place: number) {
    this.hold(place);
    this.playlist.skipTo(this.layouts.latest.findIndex((slot) => slot.place === place));
    this.holdNeighbours(place);
  }

  private hold(place: number) {
    const slots = this.layouts.latest;
    if (slots.some((slot) => slot.place === place)) return;
    const slot = this.slotAt(place);
    const index = slots.filter((other) => other.place < place).length;
    this.layouts.recordInsertion(slot, index);
    this.playlist.insert(this.sourceOf(slot), index);
  }

  private removeAt(index: number) {
    this.layouts.recordRemoval(index);
    this.playlist.remove(index);
  }

  private showOnLockScreen(track: QueueTrack) {
    if (track === this.lockScreenTrack) return;
    this.lockScreenTrack = track;
    this.playlist.updateLockScreenMetadata(toLockScreenMetadata(track));
  }

  private slotAt(place: number): Slot {
    const trackIndex = trackIndexAt(this.order, place);
    if (trackIndex === undefined) throw new RangeError(`No track at place ${place}.`);
    return { place, trackIndex };
  }

  private trackOf({ trackIndex }: Slot): QueueTrack {
    const track = this.queue[trackIndex];
    if (!track) throw new RangeError(`No track ${trackIndex} in a queue of ${this.queue.length}.`);
    return track;
  }

  private sourceOf(slot: Slot) {
    return { uri: this.trackOf(slot).audioUri };
  }
}

/**
 * The "previous" button of expo-audio always leaves the track. Without it, Android 13 and later show
 * the one of Media3, which starts again a track played for more than 3 seconds. Older versions only
 * know the buttons of expo-audio.
 */
function lockScreenControls(): AudioLockScreenOptions {
  const hasButtonsOfMedia3 = Number(Platform.Version) >= ANDROID_13;
  return { showPreviousTrack: !hasButtonsOfMedia3, showNextTrack: true };
}

function toLockScreenMetadata({ title, artist, album, artworkUri }: QueueTrack): AudioMetadata {
  return {
    title,
    artist: artist ?? STRINGS.unknownArtist,
    albumTitle: album ?? undefined,
    artworkUrl: artworkUri ?? undefined,
  };
}
