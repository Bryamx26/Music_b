import { QUEUE_NEIGHBOURS, windowAround } from './playback';

/** Gives a number from 0 (included) to 1 (excluded), like `Math.random`. */
export type Random = () => number;

export const REPEAT_MODES = ['off', 'all', 'one'] as const;
export type RepeatMode = (typeof REPEAT_MODES)[number];

export type PlayMode = { isShuffled: boolean; repeat: RepeatMode };

export const DEFAULT_PLAY_MODE: PlayMode = { isShuffled: false, repeat: 'off' };

/** A queue is played lap after lap. A lap holds every track once, by its index in the queue. */
type Lap = readonly number[];

/**
 * What is played after what. A place counts the tracks along the laps: in a queue of 10 tracks, the
 * second lap goes from place 10 to place 19. It can be negative, as "previous" can go back before
 * the first lap.
 */
export type PlayOrder = {
  isShuffled: boolean;
  /** Number of tracks in a lap. */
  lapLength: number;
  /** The laps known so far, one after the other. */
  trackIndexes: readonly number[];
  /** Place of the first of these tracks, which also starts a lap. */
  start: number;
};

/** Places from `start` (included) to `end` (excluded). */
export type PlaceRange = { start: number; end: number };

/** A track at a place of the order. */
export type Slot = { place: number; trackIndex: number };

/** Reads the stored settings. An unknown value counts as the default one. */
export function parsePlayMode(settings: {
  shuffle: string | null;
  repeat: string | null;
}): PlayMode {
  return {
    isShuffled: settings.shuffle === 'on',
    repeat: REPEAT_MODES.find((mode) => mode === settings.repeat) ?? DEFAULT_PLAY_MODE.repeat,
  };
}

export function nextRepeatMode(mode: RepeatMode): RepeatMode {
  return REPEAT_MODES[(REPEAT_MODES.indexOf(mode) + 1) % REPEAT_MODES.length] ?? 'off';
}

/** The order that goes on from a track: shuffled, this track comes first and the others follow. */
export function orderFrom(
  slot: Slot,
  { lapLength, isShuffled }: Pick<PlayOrder, 'lapLength' | 'isShuffled'>,
  random: Random,
): PlayOrder {
  const queueOrder = Array.from({ length: lapLength }, (_, index) => index);
  if (!isShuffled) {
    return {
      isShuffled,
      lapLength,
      trackIndexes: queueOrder,
      start: slot.place - slot.trackIndex,
    };
  }
  const others = queueOrder.filter((index) => index !== slot.trackIndex);
  const trackIndexes = [slot.trackIndex, ...shuffle(others, random)];
  return { isShuffled, lapLength, trackIndexes, start: slot.place };
}

/** `undefined` in a lap that is not known yet. */
export function trackIndexAt({ trackIndexes, start }: PlayOrder, place: number) {
  return trackIndexes[place - start];
}

export function lapAround({ start, lapLength }: PlayOrder, place: number): PlaceRange {
  const lapStart = start + Math.floor((place - start) / lapLength) * lapLength;
  return { start: lapStart, end: lapStart + lapLength };
}

/** Repeating one track repeats the list too: it is what "next" and "previous" go through. */
export function reachablePlaces(order: PlayOrder, place: number, repeat: RepeatMode): PlaceRange {
  return repeat === 'off' ? lapAround(order, place) : { start: -Infinity, end: Infinity };
}

/** The places that the phone must know in advance, whatever the track it is playing. */
export function neighbourPlaces(order: PlayOrder, place: number, repeat: RepeatMode): PlaceRange {
  if (repeat !== 'off') {
    return { start: place - QUEUE_NEIGHBOURS, end: place + QUEUE_NEIGHBOURS + 1 };
  }
  const lap = lapAround(order, place);
  const { start, end } = windowAround(place - lap.start, order.lapLength);
  return { start: lap.start + start, end: lap.start + end };
}

export function hasTrackAfter(order: PlayOrder, place: number, repeat: RepeatMode): boolean {
  return place + 1 < reachablePlaces(order, place, repeat).end;
}

export function hasTrackBefore(order: PlayOrder, place: number, repeat: RepeatMode): boolean {
  return place > reachablePlaces(order, place, repeat).start;
}

/** Adds the laps that are missing to cover these places. */
export function extendOrder(order: PlayOrder, places: PlaceRange, random: Random): PlayOrder {
  const { isShuffled, lapLength } = order;
  let { trackIndexes, start } = order;
  const newLapAfter = (lap: Lap) => (isShuffled ? shuffleAfter(lap, random) : lap);

  while (start + trackIndexes.length < places.end) {
    trackIndexes = [...trackIndexes, ...newLapAfter(trackIndexes.slice(-lapLength))];
  }
  while (start > places.start) {
    // Read backwards, the lap before is the one that comes after.
    const lapBefore = reversed(newLapAfter(reversed(trackIndexes.slice(0, lapLength))));
    trackIndexes = [...lapBefore, ...trackIndexes];
    start -= lapLength;
  }
  return { ...order, trackIndexes, start };
}

/**
 * The order of the same queue without one of its tracks, and the place of the track that follows it.
 * The rest of the lap does not change, but the other laps are forgotten: without this track, one of
 * them could start with the track that ends the lap before.
 */
export function withoutTrackAt(
  order: PlayOrder,
  place: number,
): { order: PlayOrder; place: number } {
  const lap = lapAround(order, place);
  const removedIndex = trackIndexAt(order, place) ?? -1;
  const trackIndexes = order.trackIndexes
    .slice(lap.start - order.start, lap.end - order.start)
    .filter((index) => index !== removedIndex)
    .map((index) => (index > removedIndex ? index - 1 : index));
  return {
    order: { ...order, lapLength: trackIndexes.length, trackIndexes, start: lap.start },
    place,
  };
}

/** A new shuffle of a lap. It never starts with the track that ends this one. */
function shuffleAfter(lap: Lap, random: Random): Lap {
  const shuffled = shuffle(lap, random);
  if (shuffled.length > 1 && shuffled[0] === lap[lap.length - 1]) {
    swap(shuffled, 0, 1 + randomIndex(shuffled.length - 1, random));
  }
  return shuffled;
}

/** Fisher-Yates: every order is equally likely. */
function shuffle(lap: Lap, random: Random): number[] {
  const shuffled = [...lap];
  for (let last = shuffled.length - 1; last > 0; last -= 1) {
    swap(shuffled, last, randomIndex(last + 1, random));
  }
  return shuffled;
}

function reversed(lap: Lap): Lap {
  return [...lap].reverse();
}

function randomIndex(length: number, random: Random): number {
  return Math.floor(random() * length);
}

function swap(items: number[], first: number, second: number): void {
  [items[first], items[second]] = [items[second]!, items[first]!];
}
