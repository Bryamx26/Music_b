import { backdrops, colors, spacing } from '@/ui/theme';

import { backdropColorAt, contrast, over } from '../support/backdropColor';

const WCAG_AA = 4.5;

const SCREENS = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
];

type Backdrop = keyof typeof backdrops;
/** What is drawn between the backdrop and the text. */
type Layer = 'panel' | 'pressed' | null;

/** Lowest contrast of a text color between the side margins, from a part of the height downwards. */
function lowestContrast(text: string, backdrop: Backdrop, layer: Layer, fromHeight = 0): number {
  let lowest = Infinity;
  for (const size of SCREENS) {
    for (let y = size.height * fromHeight; y <= size.height; y += 4) {
      for (let x = spacing.screen; x <= size.width - spacing.screen; x += 4) {
        const color = backdropColorAt(backdrops[backdrop], { x, y }, size);
        const background = layer ? over(color, colors[layer]) : color;
        lowest = Math.min(lowest, contrast(over(background, text), background));
      }
    }
  }
  return lowest;
}

describe('texts stay readable over the halos (WCAG AA)', () => {
  it.each<[string, Backdrop, Layer, number]>([
    ['in the library, wherever the list has been scrolled', 'library', null, 0],
    ['in a row of the library that is being pressed', 'library', 'pressed', 0],
    ['in the import report, wherever it has been scrolled', 'importReport', null, 0],
    ['in a panel of the import report', 'importReport', 'panel', 0],
    // The dial comes first: even enlarged and scrolled, the gray texts never go higher.
    ['in the player, under the dial', 'player', null, 0.2],
  ])('gray %s', (_, backdrop, layer, fromHeight) => {
    expect(lowestContrast(colors.gray, backdrop, layer, fromHeight)).toBeGreaterThanOrEqual(
      WCAG_AA,
    );
  });

  it.each<[string, Backdrop]>([
    ['the library', 'library'],
    ['the import report', 'importReport'],
  ])('alert in a panel of %s', (_, backdrop) => {
    expect(lowestContrast(colors.alert, backdrop, 'panel')).toBeGreaterThanOrEqual(WCAG_AA);
  });

  it('alert in the notice, which hides what is behind it', () => {
    const bar = over([0, 0, 0], colors.bar);
    expect(contrast(over(bar, colors.alert), bar)).toBeGreaterThanOrEqual(WCAG_AA);
  });
});
