import {
  extendOrder,
  hasTrackAfter,
  hasTrackBefore,
  lapAround,
  neighbourPlaces,
  nextRepeatMode,
  orderFrom,
  trackIndexAt,
  withoutTrackAt,
  type PlayOrder,
  type PlaceRange,
} from '@/domain/playOrder';

import { seededRandom } from '../support/random';

const SEEDS = Array.from({ length: 50 }, (_, seed) => seed);

const tracksIn = (order: PlayOrder, { start, end }: PlaceRange) =>
  Array.from({ length: end - start }, (_, index) => trackIndexAt(order, start + index));

const sorted = (trackIndexes: readonly (number | undefined)[]) =>
  [...trackIndexes].sort((a = 0, b = 0) => a - b);

describe('an order that is not shuffled', () => {
  const order = orderFrom(
    { place: 0, trackIndex: 3 },
    { lapLength: 5, isShuffled: false },
    Math.random,
  );

  it('follows the list, with the chosen track where it stands', () => {
    expect(lapAround(order, 0)).toEqual({ start: -3, end: 2 });
    expect(tracksIn(order, lapAround(order, 0))).toEqual([0, 1, 2, 3, 4]);
  });

  it('repeats the same lap in both directions', () => {
    const extended = extendOrder(order, { start: -5, end: 4 }, Math.random);
    expect(tracksIn(extended, { start: -5, end: 4 })).toEqual([3, 4, 0, 1, 2, 3, 4, 0, 1]);
  });
});

describe('a shuffled order', () => {
  const shuffled = (lapLength: number, seed: number) =>
    orderFrom({ place: 7, trackIndex: 2 }, { lapLength, isShuffled: true }, seededRandom(seed));

  it('plays the chosen track first, then each other track once', () => {
    SEEDS.forEach((seed) => {
      const order = shuffled(20, seed);
      const lap = lapAround(order, 7);
      expect(lap.start).toBe(7);
      expect(trackIndexAt(order, 7)).toBe(2);
      expect(sorted(tracksIn(order, lap))).toEqual(Array.from({ length: 20 }, (_, i) => i));
    });
  });

  it('changes from one shuffle to the next', () => {
    const laps = SEEDS.map((seed) => tracksIn(shuffled(20, seed), { start: 7, end: 27 }).join());
    expect(new Set(laps).size).toBe(SEEDS.length);
  });

  it.each([2, 3, 5])('never plays a track of %i twice in a row, in any direction', (lapLength) => {
    SEEDS.forEach((seed) => {
      const places = { start: -40, end: 60 };
      const order = extendOrder(shuffled(lapLength, seed), places, seededRandom(seed + 1000));
      const tracks = tracksIn(order, places);
      tracks.slice(1).forEach((track, index) => expect(track).not.toBe(tracks[index]));
      for (let place = -33; place < 50; place += lapLength) {
        expect(new Set(tracksIn(order, lapAround(order, place))).size).toBe(lapLength);
      }
    });
  });

  it('shuffles again for each lap', () => {
    const order = extendOrder(shuffled(20, 1), { start: 7, end: 47 }, seededRandom(2));
    expect(tracksIn(order, { start: 27, end: 47 })).not.toEqual(
      tracksIn(order, { start: 7, end: 27 }),
    );
  });

  it('repeats a single track', () => {
    const order = extendOrder(
      orderFrom({ place: 0, trackIndex: 0 }, { lapLength: 1, isShuffled: true }, Math.random),
      { start: -2, end: 3 },
      Math.random,
    );
    expect(tracksIn(order, { start: -2, end: 3 })).toEqual([0, 0, 0, 0, 0]);
  });
});

describe('the places around the current one', () => {
  const order = orderFrom(
    { place: 0, trackIndex: 0 },
    { lapLength: 30, isShuffled: false },
    Math.random,
  );

  it('stay in the lap when nothing is repeated', () => {
    expect(neighbourPlaces(order, 2, 'off')).toEqual({ start: 0, end: 13 });
    expect(neighbourPlaces(order, 29, 'off')).toEqual({ start: 19, end: 30 });
    expect([hasTrackBefore(order, 0, 'off'), hasTrackAfter(order, 0, 'off')]).toEqual([
      false,
      true,
    ]);
    expect(hasTrackAfter(order, 29, 'off')).toBe(false);
  });

  it.each(['all', 'one'] as const)('go through both ends with "%s"', (repeat) => {
    expect(neighbourPlaces(order, 29, repeat)).toEqual({ start: 19, end: 40 });
    expect(hasTrackBefore(order, 0, repeat)).toBe(true);
    expect(hasTrackAfter(order, 29, repeat)).toBe(true);
  });
});

describe('an order that loses a track', () => {
  it('goes on with the same tracks, renumbered for the shorter queue', () => {
    const order = orderFrom(
      { place: 0, trackIndex: 4 },
      { lapLength: 6, isShuffled: true },
      seededRandom(3),
    );
    const before = tracksIn(order, { start: 0, end: 6 });
    const lost = before[2]!;

    const shorter = withoutTrackAt(order, 2);

    expect(shorter.place).toBe(2);
    expect(tracksIn(shorter.order, lapAround(shorter.order, 0))).toEqual(
      before.filter((track) => track !== lost).map((track) => (track! > lost ? track! - 1 : track)),
    );
  });

  it('goes on with the next lap when the lost track was the last one', () => {
    const order = orderFrom(
      { place: 0, trackIndex: 0 },
      { lapLength: 3, isShuffled: false },
      Math.random,
    );
    const shorter = withoutTrackAt(extendOrder(order, { start: 0, end: 9 }, Math.random), 2);

    expect(lapAround(shorter.order, shorter.place)).toEqual({ start: 2, end: 4 });
  });
});

it('goes through the repeat modes and comes back to the first one', () => {
  expect([nextRepeatMode('off'), nextRepeatMode('all'), nextRepeatMode('one')]).toEqual([
    'all',
    'one',
    'off',
  ]);
});
