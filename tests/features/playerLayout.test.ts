import {
  CATEGORY_LINE_HEIGHT,
  CONTROL_BAR_HEIGHT,
  playerLayout,
  type PlayerSpace,
} from '@/features/player/playerLayout';
import { MIN_TOUCH_SIZE, textStyles } from '@/ui/theme';

const ANDROID_BARS = 24 + 48;

const space = (width: number, height: number, change: Partial<PlayerSpace> = {}): PlayerSpace => ({
  width,
  height: height - ANDROID_BARS,
  fontScale: 1,
  durationMs: 238_000,
  hasCategory: true,
  ...change,
});

/** Height of everything in the player, with a title of two lines and the name of a category. */
function contentHeight(screen: PlayerSpace) {
  const layout = playerLayout(screen);
  const { trackTitle, body } = textStyles;
  const texts =
    2 * trackTitle.lineHeight +
    body.lineHeight * (layout.isTotalTimeBelow ? 2 : 1) +
    (layout.areButtonsBesideDial ? CATEGORY_LINE_HEIGHT : 0);
  return (
    layout.top +
    (layout.areButtonsBesideDial ? 0 : MIN_TOUCH_SIZE) +
    layout.aboveDial +
    layout.dialSize +
    layout.belowDial +
    texts * screen.fontScale +
    2 * layout.aroundTime +
    layout.timeSize * 0.88 +
    CONTROL_BAR_HEIGHT +
    layout.bottom
  );
}

describe('playerLayout', () => {
  it.each([
    ['a small screen', space(360, 640)],
    ['a small screen and a track of more than one hour', space(360, 640, { durationMs: 4e6 })],
    ['a small screen and larger text', space(360, 640, { fontScale: 1.3 })],
    ['a middle one', space(360, 740, { durationMs: 2e6 })],
    ['the screen of the mockups', space(390, 844)],
    ['a tall one', space(412, 915)],
    ['the screen of the mockups with text at 200%', space(390, 844, { fontScale: 2 })],
  ])('needs no scrolling on %s', (_, screen) => {
    expect(contentHeight(screen)).toBeLessThanOrEqual(screen.height);
  });

  it('stays close to the mockup, where the dial measures 350', () => {
    const layout = playerLayout(space(390, 844));
    expect(layout).toMatchObject({ areButtonsBesideDial: false, timeSize: 100 });
    expect(layout.dialSize).toBeGreaterThan(320);
  });

  it('keeps a dial that a finger can turn when the text takes all the place', () => {
    expect(playerLayout(space(360, 640, { fontScale: 2 })).dialSize).toBe(160);
  });

  it.each([320, 360, 390])('keeps the dial away from the two buttons, %i wide', (width) => {
    const { dialSize, areButtonsBesideDial } = playerLayout(space(width, 640));
    const radius = dialSize / 2;
    const corner = { x: 16 + MIN_TOUCH_SIZE, y: MIN_TOUCH_SIZE };
    expect(areButtonsBesideDial).toBe(true);
    expect(Math.hypot(width / 2 - corner.x, radius - corner.y)).toBeGreaterThan(radius + 7);
  });
});
