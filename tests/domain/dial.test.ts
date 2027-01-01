import {
  circularDialPaths,
  followDrag,
  fractionAtPoint,
  isOnDialRing,
  linearDialPaths,
  ringDialPaths,
  trackTicksPath,
} from '@/domain/dial';

const tickCount = (path: string) => path.split('M').length - 1;

describe('linearDialPaths', () => {
  it('splits its ticks around the needle', () => {
    const { passed, remaining, needle } = linearDialPaths(0.5, 358, 46);

    expect([passed, remaining, needle].map(tickCount)).toEqual([26, 26, 1]);
    expect(needle).toBe('M179 2V44');
  });

  it('has neither needle nor passed ticks when it is off', () => {
    const { passed, remaining, needle } = linearDialPaths(null, 358, 46);

    expect([passed, remaining, needle].map(tickCount)).toEqual([0, 53, 0]);
  });
});

describe('circularDialPaths', () => {
  it('starts at the top', () => {
    expect(circularDialPaths(0).needle).toBe('M175 39L175 5');
  });

  it('shows a full turn at the end instead of going back to the start', () => {
    const { passed, remaining } = circularDialPaths(1);

    expect([passed, remaining].map(tickCount)).toEqual([119, 0]);
  });
});

describe('a finger on the circular dial', () => {
  it.each([
    ['top', { x: 175, y: 0 }, 0],
    ['right', { x: 350, y: 175 }, 0.25],
    ['bottom', { x: 175, y: 350 }, 0.5],
    ['left', { x: 0, y: 175 }, 0.75],
  ])('points at the right fraction on the %s', (_, point, fraction) => {
    expect(fractionAtPoint(point, 350)).toBeCloseTo(fraction);
  });

  it('only counts on the ring, not on the artwork', () => {
    expect(isOnDialRing({ x: 175, y: 20 }, 350)).toBe(true);
    expect(isOnDialRing({ x: 175, y: 120 }, 350)).toBe(false);
  });

  it('stops at the end or at the start when it crosses the top', () => {
    expect(followDrag(0.97, 0.02)).toBe(1);
    expect(followDrag(0.03, 0.98)).toBe(0);
    expect(followDrag(0.3, 0.35)).toBe(0.35);
  });

  it('stays at the end while the finger goes on past the top', () => {
    expect(followDrag(followDrag(0.97, 0.02), 0.1)).toBe(1);
  });
});

describe('small ring', () => {
  it.each([
    [0, 1],
    [0.5, 19],
    [1, 36],
  ])('at %f, lights %i ticks out of 36', (fraction, litCount) => {
    const { passed, remaining } = ringDialPaths(fraction);
    expect([tickCount(passed), tickCount(remaining)]).toEqual([litCount, 36 - litCount]);
  });
});

describe('ticks of a list', () => {
  const ROW = { width: 100, height: 30, tickCount: 11, strokeWidth: 2 };
  const ticksOf = (durationsMs: number[]) =>
    [...trackTicksPath(durationsMs, ROW).matchAll(/M([\d.]+) ([\d.]+)V([\d.]+)/g)].map((match) => {
      const [x = 0, top = 0, bottom = 0] = match.slice(1).map(Number);
      return { x, top, bottom, length: bottom - top };
    });

  it('draws one per track, and no more than the row can hold', () => {
    expect(ticksOf([])).toEqual([]);
    expect(ticksOf([200_000, 200_000])).toHaveLength(2);
    expect(ticksOf(Array.from({ length: 50 }, () => 200_000))).toHaveLength(11);
  });

  it('makes longer tracks higher, inside the row', () => {
    const ticks = ticksOf([0, 60_000, 180_000, 300_000, 360_000, 9_000_000]);
    const lengths = ticks.map(({ length }) => length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(lengths[0]).toBe(lengths[1]);
    expect(lengths[1]).toBeLessThan(lengths[2]!);
    expect(lengths[4]).toBe(lengths[5]);
    for (const { top, bottom } of ticks) {
      expect(top).toBeGreaterThanOrEqual(1);
      expect(bottom).toBeLessThanOrEqual(29);
    }
  });

  it('keeps the same spacing whatever their number', () => {
    expect(ticksOf([1, 1]).map(({ x }) => x)).toEqual([1, 10.8]);
  });
});
