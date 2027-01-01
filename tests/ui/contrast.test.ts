import {
  backdrops,
  colors,
  neutralTile,
  playerBackdrop,
  spacing,
  tiles,
  type Halo,
} from '@/ui/theme';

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
type Layer = 'panel' | 'pressed' | 'field' | null;

/** Lowest contrast of a text color between the side margins, from a part of the height downwards. */
function lowestContrast(
  text: string,
  halos: readonly Halo[],
  layer: Layer,
  fromHeight = 0,
): number {
  let lowest = Infinity;
  for (const size of SCREENS) {
    for (let y = size.height * fromHeight; y <= size.height; y += 4) {
      for (let x = spacing.screen; x <= size.width - spacing.screen; x += 4) {
        const color = backdropColorAt(halos, { x, y }, size);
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
    ['in a list, wherever it has been scrolled', 'collection', null, 0],
    ['in a row of a list that is being pressed', 'collection', 'pressed', 0],
    ['in a form and in the search', 'form', null, 0],
    ['in the placeholder of a field', 'form', 'field', 0],
    ['in the catalogue, wherever the list has been scrolled', 'catalog', null, 0],
    ['in the search field of the catalogue', 'catalog', 'field', 0],
    ['in the settings, wherever they have been scrolled', 'settings', null, 0],
    ['in a panel of the settings', 'settings', 'panel', 0],
  ])('gray %s', (_, backdrop, layer, fromHeight) => {
    expect(
      lowestContrast(colors.gray, backdrops[backdrop], layer, fromHeight),
    ).toBeGreaterThanOrEqual(WCAG_AA);
  });

  it.each<[string, Backdrop]>([
    ['the library', 'library'],
    ['a list', 'collection'],
    ['the import report', 'importReport'],
    ['a form', 'form'],
    ['the catalogue', 'catalog'],
    ['the settings', 'settings'],
  ])('alert in a panel of %s', (_, backdrop) => {
    expect(lowestContrast(colors.alert, backdrops[backdrop], 'panel')).toBeGreaterThanOrEqual(
      WCAG_AA,
    );
  });

  it.each(Object.entries(tiles))('gray in the player lit by a %s category', (_, { base }) => {
    expect(lowestContrast(colors.gray, playerBackdrop(base), null, 0.2)).toBeGreaterThanOrEqual(
      WCAG_AA,
    );
  });

  it('the name of the category at the top of the player', () => {
    for (const { base } of Object.values(tiles)) {
      expect(lowestContrast(colors.white, playerBackdrop(base), null)).toBeGreaterThanOrEqual(
        WCAG_AA,
      );
    }
  });

  it.each(Object.entries({ ...tiles, neutral: neutralTile }))(
    'the text of a %s tile, in and out of its light',
    (_, { base, halo, text }) => {
      for (const color of [base, halo]) {
        const background = over([0, 0, 0], color);
        expect(contrast(over(background, text), background)).toBeGreaterThanOrEqual(WCAG_AA);
      }
    },
  );

  it('alert in the notice, which hides what is behind it', () => {
    const bar = over([0, 0, 0], colors.bar);
    expect(contrast(over(bar, colors.alert), bar)).toBeGreaterThanOrEqual(WCAG_AA);
  });
});
