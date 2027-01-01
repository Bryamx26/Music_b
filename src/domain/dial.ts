/** SVG path data of a dial: ticks before the needle, ticks after it, and the needle itself. */
export type DialPaths = {
  passed: string;
  remaining: string;
  needle: string;
};

export type Point = { x: number; y: number };

type Tick = { index: number; path: string };

const LINEAR_TICK_COUNT = 52;
const LINEAR_MARGIN = 2;
const LINEAR_TICK_LENGTH = 11;
const LINEAR_SWELL_LENGTH = 21;
const LINEAR_SWELL_WIDTH = LINEAR_TICK_COUNT * 0.13;

const CIRCULAR_TICK_COUNT = 120;
const CIRCULAR_OUTER_RADIUS = 170;
const CIRCULAR_TICK_LENGTH = 9;
const CIRCULAR_SWELL_LENGTH = 15;
const CIRCULAR_SWELL_WIDTH = 4.2;
const CIRCULAR_NEEDLE_LENGTH = 34;

/** Side of the square in which the circular dial is drawn. It is then scaled to the screen. */
export const CIRCULAR_DIAL_SIZE = 350;

const RING_TICK_COUNT = 36;
const RING_INNER_RADIUS = 19;
const RING_OUTER_RADIUS = 24;

/** Side of the square in which the small ring is drawn. */
export const RING_DIAL_SIZE = 52;

const SHORTEST_TICK_SHARE = 0.2;
/** A track of this length, or shorter, gets the shortest tick. Most songs fall between the two. */
const SHORT_TRACK_MS = 60_000;
const LONG_TRACK_MS = 360_000;

/** The disc inside this part of the radius is the artwork: a finger there does not turn the dial. */
const RING_INNER_RATIO = 0.62;

/** Straight dial. Without a fraction, the dial is off: even ticks and no needle. */
export function linearDialPaths(fraction: number | null, width: number, height: number): DialPaths {
  const needleIndex = fraction === null ? null : Math.round(clamp01(fraction) * LINEAR_TICK_COUNT);
  const spacing = (width - 2 * LINEAR_MARGIN) / LINEAR_TICK_COUNT;

  const tickAt = (index: number): Tick => {
    const swell = needleIndex === null ? 0 : gaussian((index - needleIndex) / LINEAR_SWELL_WIDTH);
    const length = LINEAR_TICK_LENGTH + LINEAR_SWELL_LENGTH * swell;
    const isNeedle = index === needleIndex;
    const halfLength = isNeedle ? height / 2 - LINEAR_MARGIN : length / 2;
    const x = round(LINEAR_MARGIN + index * spacing);
    return {
      index,
      path: `M${x} ${round(height / 2 - halfLength)}V${round(height / 2 + halfLength)}`,
    };
  };

  return splitAtNeedle(range(LINEAR_TICK_COUNT + 1).map(tickAt), needleIndex);
}

/** Round dial, starting at twelve o'clock and turning clockwise. */
export function circularDialPaths(fraction: number): DialPaths {
  const needleIndex = Math.min(
    Math.round(clamp01(fraction) * CIRCULAR_TICK_COUNT),
    CIRCULAR_TICK_COUNT - 1,
  );

  const tickAt = (index: number): Tick => {
    const gap = Math.abs(index - needleIndex);
    const distance = Math.min(gap, CIRCULAR_TICK_COUNT - gap);
    const length =
      index === needleIndex
        ? CIRCULAR_NEEDLE_LENGTH
        : CIRCULAR_TICK_LENGTH + CIRCULAR_SWELL_LENGTH * gaussian(distance / CIRCULAR_SWELL_WIDTH);
    const turn = index / CIRCULAR_TICK_COUNT;
    const center = CIRCULAR_DIAL_SIZE / 2;
    const inner = pointOnCircle(turn, CIRCULAR_OUTER_RADIUS - length, center);
    const outer = pointOnCircle(turn, CIRCULAR_OUTER_RADIUS, center);
    return { index, path: `M${inner.x} ${inner.y}L${outer.x} ${outer.y}` };
  };

  return splitAtNeedle(range(CIRCULAR_TICK_COUNT).map(tickAt), needleIndex);
}

/**
 * Small ring without a needle, starting at twelve o'clock and turning clockwise. Without a fraction,
 * the ring is off.
 */
export function ringDialPaths(fraction: number | null): Pick<DialPaths, 'passed' | 'remaining'> {
  const ticks = range(RING_TICK_COUNT).map((index) => {
    const turn = index / RING_TICK_COUNT;
    const center = RING_DIAL_SIZE / 2;
    const inner = pointOnCircle(turn, RING_INNER_RADIUS, center);
    const outer = pointOnCircle(turn, RING_OUTER_RADIUS, center);
    return { turn, path: `M${inner.x} ${inner.y}L${outer.x} ${outer.y}` };
  });
  const joinWhere = (matches: (turn: number) => boolean) =>
    ticks
      .filter(({ turn }) => matches(turn))
      .map(({ path }) => path)
      .join('');
  return {
    passed: joinWhere((turn) => fraction !== null && turn <= fraction),
    remaining: joinWhere((turn) => fraction === null || turn > fraction),
  };
}

export type TickRow = { width: number; height: number; tickCount: number; strokeWidth: number };

/**
 * One tick per track, standing on the bottom line: the longer the track, the higher the tick. Their
 * spacing does not depend on how many they are, so that a small list looks small.
 */
export function trackTicksPath(
  durationsMs: readonly number[],
  { width, height, tickCount, strokeWidth }: TickRow,
): string {
  const margin = strokeWidth / 2;
  const spacing = (width - strokeWidth) / (tickCount - 1);
  const bottom = height - margin;
  return durationsMs
    .slice(0, tickCount)
    .map((durationMs, index) => {
      const share = clamp01((durationMs - SHORT_TRACK_MS) / (LONG_TRACK_MS - SHORT_TRACK_MS));
      const length =
        (height - strokeWidth) * (SHORTEST_TICK_SHARE + (1 - SHORTEST_TICK_SHARE) * share);
      return `M${round(margin + index * spacing)} ${round(bottom - length)}V${round(bottom)}`;
    })
    .join('');
}

/** Part of the turn, from 0 to 1, pointed at by a finger on a square dial. */
export function fractionAtPoint(point: Point, dialSize: number): number {
  const radius = dialSize / 2;
  const turn = Math.atan2(point.x - radius, radius - point.y) / (2 * Math.PI);
  return (turn + 1) % 1;
}

export function isOnDialRing(point: Point, dialSize: number): boolean {
  const radius = dialSize / 2;
  return Math.hypot(point.x - radius, point.y - radius) >= radius * RING_INNER_RATIO;
}

/** Keeps a drag from jumping between the end and the start when the finger crosses the top. */
export function followDrag(previousFraction: number, touchedFraction: number): number {
  const crossesTop = Math.abs(touchedFraction - previousFraction) > 0.5;
  return crossesTop ? Math.round(previousFraction) : touchedFraction;
}

function splitAtNeedle(ticks: Tick[], needleIndex: number | null): DialPaths {
  const pathWhere = (matches: (index: number) => boolean) =>
    ticks
      .filter(({ index }) => matches(index))
      .map(({ path }) => path)
      .join('');

  return {
    passed: pathWhere((index) => needleIndex !== null && index < needleIndex),
    remaining: pathWhere((index) => needleIndex === null || index > needleIndex),
    needle: pathWhere((index) => index === needleIndex),
  };
}

function pointOnCircle(turn: number, radius: number, center: number): Point {
  const angle = turn * 2 * Math.PI;
  return {
    x: round(center + radius * Math.sin(angle)),
    y: round(center - radius * Math.cos(angle)),
  };
}

function gaussian(distance: number): number {
  return Math.exp(-distance * distance);
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function range(length: number): number[] {
  return Array.from({ length }, (_, index) => index);
}
