import {
  extendOrder,
  hasTrackAfter,
  hasTrackBefore,
  lapAround,
  neighbourPlaces,
  nextRepeatMode,
  orderFrom,
  placeAfter,
  placeWithout,
  slotWithout,
  trackIndexAt,
  withoutTrack,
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

it('goes on with the next track, and from the last one back to the first', () => {
  const order = orderFrom(
    { place: 0, trackIndex: 1 },
    { lapLength: 3, isShuffled: false },
    Math.random,
  );
  expect(placeAfter(order, 0, 'off')).toBe(1);
  expect(placeAfter(order, 1, 'off')).toBe(-1);
  expect(placeAfter(order, 1, 'all')).toBe(2);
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

    const shorter = withoutTrack(order, lost, 2, Math.random);

    expect(placeWithout(order, lost, 2)).toBe(2);
    expect(tracksIn(shorter, lapAround(shorter, 0))).toEqual(
      before.filter((track) => track !== lost).map((track) => (track! > lost ? track! - 1 : track)),
    );
  });

  it('goes on with the next lap when the lost track was the last one', () => {
    const order = extendOrder(
      orderFrom({ place: 0, trackIndex: 0 }, { lapLength: 3, isShuffled: false }, Math.random),
      { start: 0, end: 9 },
      Math.random,
    );
    const shorter = withoutTrack(order, 2, 2, Math.random);

    expect(lapAround(shorter, placeWithout(order, 2, 2))).toEqual({ start: 2, end: 4 });
    expect(tracksIn(shorter, { start: 0, end: 6 })).toEqual([0, 1, 0, 1, 0, 1]);
  });

  it('never lets two laps meet on the same track, and never changes what was heard', () => {
    SEEDS.forEach((seed) => {
      const random = seededRandom(seed);
      const places = { start: -12, end: 24 };
      const order = extendOrder(
        orderFrom({ place: 0, trackIndex: 0 }, { lapLength: 4, isShuffled: true }, random),
        places,
        random,
      );
      for (let place = 0; place < 8; place += 1) {
        for (let lost = 0; lost < 4; lost += 1) {
          const shorter = withoutTrack(order, lost, place, random);
          const current = trackIndexAt(order, place)!;
          const tracks = tracksIn(shorter, { start: -12, end: -12 + 9 * 3 });

          tracks.slice(1).forEach((track, index) => expect(track).not.toBe(tracks[index]));
          for (let lapStart = -12; lapStart < -12 + 9 * 3; lapStart += 3) {
            expect(sorted(tracksIn(shorter, lapAround(shorter, lapStart)))).toEqual([0, 1, 2]);
          }
          if (current !== lost) {
            const slot = slotWithout(order, lost, { place, trackIndex: current });
            expect(trackIndexAt(shorter, slot.place)).toBe(slot.trackIndex);
          }
        }
      }
    });
  });
});

it('goes through the repeat modes and comes back to the first one', () => {
  expect([nextRepeatMode('off'), nextRepeatMode('all'), nextRepeatMode('one')]).toEqual([
    'all',
    'one',
    'off',
  ]);
});
