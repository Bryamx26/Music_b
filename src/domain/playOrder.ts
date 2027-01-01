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

/** Where the playback goes from there by itself. After the last track, back to the one that starts the list. */
export function placeAfter(order: PlayOrder, place: number, repeat: RepeatMode): number {
  return hasTrackAfter(order, place, repeat) ? place + 1 : lapAround(order, place).start;
}

/**
 * The order of the same queue once a track has left it. What has already been heard does not change,
 * but what follows may: without this track, a shuffled lap could start with the track that ends the
 * lap before.
 */
export function withoutTrack(
  order: PlayOrder,
  trackIndex: number,
  currentPlace: number,
  random: Random,
): PlayOrder {
  const lapLength = order.lapLength - 1;
  const laps = lapsOf(order).map((lap) =>
    lap
      .filter((index) => index !== trackIndex)
      .map((index) => trackIndexWithout(trackIndex, index)),
  );
  if (order.isShuffled && lapLength > 1) {
    const isLeaving = trackIndexAt(order, currentPlace) === trackIndex;
    const firstUnheardPlace = placeWithout(order, trackIndex, currentPlace) + (isLeaving ? 0 : 1);
    const firstUnheardLap = Math.ceil((firstUnheardPlace - order.start) / lapLength);
    keepLapsApart(laps, firstUnheardLap, random);
  }
  return { ...order, lapLength, trackIndexes: laps.flat() };
}

/** The same track, where it is found once another one has left the queue. */
export function slotWithout(order: PlayOrder, trackIndex: number, slot: Slot): Slot {
  return {
    place: placeWithout(order, trackIndex, slot.place),
    trackIndex: trackIndexWithout(trackIndex, slot.trackIndex),
  };
}

/** The same place, once a track has left the queue. Its own places go to the track after it. */
export function placeWithout(order: PlayOrder, trackIndex: number, place: number): number {
  const lap = lapAround(order, place);
  const lapsBefore = (lap.start - order.start) / order.lapLength;
  const removedPlace =
    lap.start +
    order.trackIndexes.slice(lap.start - order.start, lap.end - order.start).indexOf(trackIndex);
  return place - lapsBefore - (removedPlace < place ? 1 : 0);
}

function trackIndexWithout(removedIndex: number, trackIndex: number): number {
  return trackIndex > removedIndex ? trackIndex - 1 : trackIndex;
}

function lapsOf({ trackIndexes, lapLength }: PlayOrder): number[][] {
  return Array.from({ length: trackIndexes.length / lapLength }, (_, index) =>
    trackIndexes.slice(index * lapLength, (index + 1) * lapLength),
  );
}

/**
 * Two laps that follow each other must not meet on the same track. A lap that nobody has heard gives
 * way to the one before it. A lap that has started cannot change any more: the one before gives way.
 */
function keepLapsApart(laps: number[][], firstUnheard: number, random: Random): void {
  const meetsPrevious = (index: number) => laps[index]?.[0] === laps[index - 1]?.at(-1);

  for (let index = Math.max(1, firstUnheard); index < laps.length; index += 1) {
    const lap = laps[index]!;
    if (meetsPrevious(index)) swap(lap, 0, 1 + randomIndex(lap.length - 1, random));
  }
  for (let index = Math.min(firstUnheard, laps.length) - 1; index > 0; index -= 1) {
    const lapBefore = laps[index - 1]!;
    const last = lapBefore.length - 1;
    if (meetsPrevious(index)) swap(lapBefore, last, randomIndex(last, random));
  }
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
