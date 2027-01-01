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
  placeAfter,
  placeWithout,
  reachablePlaces,
  slotWithout,
  trackIndexAt,
  withoutTrack,
  type PlaceRange,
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
  /**
   * `null` when the native player reports a silence that nobody asked for: the track loads, or this
   * status comes from the end of the track before.
   */
  isPlaying: boolean | null;
  /** Nothing follows the track that has just ended. */
  isPlaylistFinished: boolean;
};

/** After an error, a native playlist never plays again. */
export type SessionListener = {
  onStatus(status: SessionStatus): void;
  /** The current track cannot be read. */
  onTrackFailed(): void;
  /** The track that followed could not be read, but it has just left the order. */
  onPlaylistLost(): void;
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
  private tracks: readonly QueueTrack[];
  private readonly playlist: AudioPlaylist;
  private readonly subscription: { remove(): void };
  private readonly layouts: PlaylistLayouts;
  private order: PlayOrder;
  private place: number;
  private lockScreenTrack: QueueTrack;
  /** The last known track, when it has ended before JavaScript could give the next ones. */
  private endedSlot: Slot | null = null;

  constructor(
    { queue, order, place }: SessionStart,
    private repeat: RepeatMode,
    private readonly random: Random,
    private readonly listener: SessionListener,
  ) {
    this.tracks = queue;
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

  get queue(): readonly QueueTrack[] {
    return this.tracks;
  }

  get trackIndex(): number {
    return this.slotAt(this.place).trackIndex;
  }

  get track(): QueueTrack {
    return this.trackOf(this.slotAt(this.place));
  }

  get hasNext(): boolean {
    return hasTrackAfter(this.order, this.place, this.repeat);
  }

  get hasPrevious(): boolean {
    return hasTrackBefore(this.order, this.place, this.repeat);
  }

  /** Where to go on from, in a new playlist. */
  afterCurrentTrack(): SessionStart {
    const place = placeAfter(this.order, this.place, this.repeat);
    return { queue: this.tracks, order: this.order, place };
  }

  /** The same, without the current track, which cannot be read. */
  withoutCurrentTrack(): SessionStart {
    const { order, trackIndex } = this;
    return {
      queue: this.tracks.filter((_, index) => index !== trackIndex),
      order: withoutTrack(order, trackIndex, this.place, this.random),
      place: placeWithout(order, trackIndex, this.afterCurrentTrack().place),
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

  /** The last known track has ended, but the list goes on. */
  goOnAfterEnd() {
    this.endedSlot = this.layouts.latest.find(({ place }) => place === this.place) ?? null;
    this.playlist.next();
    this.playlist.play();
  }

  /** Back to the track that starts the list, in the order in which it has been played. */
  returnToFirstTrack() {
    const firstPlace = lapAround(this.order, this.place).start;
    if (firstPlace === this.place) this.seekTo(0);
    else this.skipTo(firstPlace);
  }

  /** The phone may have reached another track since its last status. */
  followPhone() {
    this.place = this.layouts.latest[this.playlist.currentIndex]?.place ?? this.place;
  }

  /** Changes what surrounds the current track, which goes on without noticing. */
  setMode({ isShuffled, repeat }: PlayMode) {
    this.followPhone();
    const slot = this.slotAt(this.place);
    if (isShuffled !== this.order.isShuffled) {
      this.order = orderFrom(slot, { ...this.order, isShuffled }, this.random);
    }
    if (repeat !== this.repeat) {
      this.repeat = repeat;
      this.applyRepeat();
    }
    this.holdNeighbours(slot.place);
  }

  /**
   * Takes a track out of a queue that holds others. The current one gives way to the one that
   * follows, without changing play or pause. Another one leaves without being noticed.
   */
  removeTrack(trackIndex: number) {
    if (trackIndex === this.trackIndex) this.skipTo(this.afterCurrentTrack().place);
    this.takeBack((slot) => slot.trackIndex === trackIndex);

    const { order, place } = this;
    this.tracks = this.tracks.filter((_, index) => index !== trackIndex);
    this.order = withoutTrack(order, trackIndex, place, this.random);
    this.place = placeWithout(order, trackIndex, place);
    this.layouts.renumber((slot) => slotWithout(order, trackIndex, slot));
    this.holdNeighbours(this.place);
  }

  /** Changes what is written about a track, not its sound. */
  replaceTrack(trackIndex: number, newTrack: QueueTrack) {
    this.tracks = this.tracks.map((track, index) => (index === trackIndex ? newTrack : track));
    this.showOnLockScreen(this.track);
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
    if (slot && this.layouts.latest.includes(slot)) this.follow(slot, status);
    // Otherwise, the order has changed since this status, and the phone is elsewhere.
    else if (status.error) this.listener.onPlaylistLost();
  };

  private follow(slot: Slot, status: NativeStatus) {
    this.place = slot.place;
    this.holdNeighbours(slot.place);
    if (status.error) {
      this.listener.onTrackFailed();
      return;
    }
    if (slot !== this.endedSlot) this.endedSlot = null;
    const track = this.trackOf(slot);
    this.showOnLockScreen(track);
    this.listener.onStatus({
      trackIndex: slot.trackIndex,
      positionMs: status.currentTime * 1000,
      // The phone reports 0 until it has opened the file.
      durationMs: status.duration * 1000 || track.durationMs,
      hasNext: this.hasNext,
      isPlaying: status.isLoaded && !this.endedSlot ? status.playing : null,
      isPlaylistFinished: status.didJustFinish,
    });
  }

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
    this.takeBack(
      (slot) =>
        !isWithin(reachable, slot.place) ||
        slot.trackIndex !== trackIndexAt(this.order, slot.place),
    );
    for (let neighbour = neighbours.start; neighbour < neighbours.end; neighbour += 1) {
      this.hold(neighbour);
    }
  }

  private takeBack(isUnwanted: (slot: Slot) => boolean) {
    let index = this.layouts.latest.findIndex(isUnwanted);
    while (index >= 0) {
      this.layouts.recordRemoval(index);
      this.playlist.remove(index);
      index = this.layouts.latest.findIndex(isUnwanted);
    }
  }

  private skipTo(place: number) {
    this.hold(place);
    this.playlist.skipTo(this.layouts.latest.findIndex((slot) => slot.place === place));
    this.place = place;
    // The phone knows nothing of the places: it would jump over the gap between here and the others.
    const neighbours = neighbourPlaces(this.order, place, this.repeat);
    this.takeBack((slot) => !isWithin(neighbours, slot.place));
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
    const track = this.tracks[trackIndex];
    if (!track) throw new RangeError(`No track ${trackIndex} in a queue of ${this.tracks.length}.`);
    return track;
  }

  private sourceOf(slot: Slot) {
    return { uri: this.trackOf(slot).audioUri };
  }
}

function isWithin({ start, end }: PlaceRange, place: number): boolean {
  return place >= start && place < end;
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
