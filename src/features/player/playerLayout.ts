import { MIN_TOUCH_SIZE, spacing, textStyles } from '@/ui/theme';

const LARGEST_DIAL = 350;
const DIAL_SIDE_MARGIN = 20;
/** Smaller, the dial would be hard to turn: the screen scrolls instead. */
const SMALLEST_DIAL = 160;
/** Share of the largest possible dial under which the compact spacing is the better choice. */
const ACCEPTABLE_DIAL_SHARE = 0.7;
/** Between the dial and the close button, when they are side by side. */
const CLOSE_BUTTON_GAP = 8;

const TITLE_LINES = 2;
const DOT_NUMBER_LINE_HEIGHT = 0.88;
const LARGE_TEXT_SCALE = 1.2;
const NARROW_WIDTH = 380;
const TEN_MINUTES_MS = 600_000;
const ONE_HOUR_MS = 3_600_000;

export const CONTROL_BAR_HEIGHT = 92;

/** Vertical spaces, in the order of the screen. */
type Spacing = {
  top: number;
  aboveDial: number;
  belowDial: number;
  aroundTime: number;
  bottom: number;
  timeSize: number;
};

const REGULAR: Spacing = {
  top: 12,
  aboveDial: 18,
  belowDial: 28,
  aroundTime: 22,
  bottom: 26,
  timeSize: 100,
};
const COMPACT: Spacing = {
  top: 8,
  aboveDial: 0,
  belowDial: 12,
  aroundTime: 10,
  bottom: 10,
  timeSize: 84,
};

export type PlayerSpace = {
  width: number;
  /** Without the bars of Android. */
  height: number;
  fontScale: number;
  durationMs: number;
};

export type PlayerLayout = Spacing & {
  dialSize: number;
  /** Otherwise, the close button stands above the dial. */
  isCloseButtonBesideDial: boolean;
  /** Otherwise, the total time stands next to the played time. */
  isTotalTimeBelow: boolean;
};

/**
 * Gives the dial what the rest of the player leaves, so that nothing has to scroll. The title always
 * counts for two lines: the dial keeps its size from one track to the next.
 */
export function playerLayout(space: PlayerSpace): PlayerLayout {
  const isTotalTimeBelow = !canShowTimesSideBySide(space);
  const heightOfTexts =
    textStyles.trackTitle.lineHeight * TITLE_LINES +
    textStyles.body.lineHeight * (isTotalTimeBelow ? 2 : 1);
  const heightLeftBy = ({ top, aboveDial, belowDial, aroundTime, bottom, timeSize }: Spacing) =>
    space.height -
    (top + aboveDial + belowDial + 2 * aroundTime + bottom) -
    heightOfTexts * space.fontScale -
    timeSize * DOT_NUMBER_LINE_HEIGHT -
    CONTROL_BAR_HEIGHT;

  const widestDial = Math.min(LARGEST_DIAL, space.width - 2 * DIAL_SIDE_MARGIN);
  const regularDial = Math.min(widestDial, heightLeftBy(REGULAR) - MIN_TOUCH_SIZE);
  if (regularDial >= widestDial * ACCEPTABLE_DIAL_SHARE) {
    return {
      ...REGULAR,
      dialSize: regularDial,
      isCloseButtonBesideDial: false,
      isTotalTimeBelow,
    };
  }
  const compactDial = Math.min(
    widestDial,
    widestDialBesideCloseButton(space.width),
    heightLeftBy(COMPACT),
  );
  return {
    ...COMPACT,
    dialSize: Math.max(SMALLEST_DIAL, compactDial),
    isCloseButtonBesideDial: true,
    isTotalTimeBelow,
  };
}

/** "12:34" next to "sur 45:00" already takes the whole width of a narrow screen. */
function canShowTimesSideBySide({ width, fontScale, durationMs }: PlayerSpace): boolean {
  const longestTrackMs = width < NARROW_WIDTH ? TEN_MINUTES_MS : ONE_HOUR_MS;
  return durationMs < longestTrackMs && fontScale <= LARGE_TEXT_SCALE;
}

/**
 * Both start at the same height: the button fits in the corner that the round dial leaves empty. The
 * circle of radius r is centered at (width / 2, r), and must pass at some distance from the corner of
 * the button: (width / 2 - corner.x)² + (r - corner.y)² = (r + gap)², solved for r.
 */
function widestDialBesideCloseButton(width: number): number {
  const corner = { x: spacing.screen + MIN_TOUCH_SIZE, y: MIN_TOUCH_SIZE };
  const horizontalGap = width / 2 - corner.x;
  const radius =
    (horizontalGap ** 2 + corner.y ** 2 - CLOSE_BUTTON_GAP ** 2) /
    (2 * (corner.y + CLOSE_BUTTON_GAP));
  return 2 * radius;
}
