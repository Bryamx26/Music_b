import { leastUsedColor } from '@/domain/category';
import { numberFromName } from '@/domain/collection';
import { searchWords } from '@/domain/text';

describe('the color of a new category', () => {
  const PALETTE = ['green', 'orange', 'blue'] as const;

  it.each([
    [[], 'green'],
    [['green'], 'orange'],
    [['green', 'orange', 'blue'], 'green'],
    [['green', 'orange', 'blue', 'green', 'blue'], 'orange'],
  ])('with %j already used, is %s', (used, expected) => {
    expect(leastUsedColor(PALETTE, used)).toBe(expected);
  });
});

describe('a number taken from a name', () => {
  it('is always the same, whatever the case and the accents', () => {
    expect(numberFromName('Électro', 6)).toBe(numberFromName('electro', 6));
  });

  it('shares the names fairly between the colors', () => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (let index = 0; index < 6000; index += 1) {
      counts[numberFromName(`Artiste ${index}`, 6)]! += 1;
    }
    counts.forEach((count) => expect(Math.abs(count - 1000)).toBeLessThan(200));
  });
});

it.each([
  ['  Été   INDIEN ', ['ete', 'indien']],
  ['100 % _', ['100', '%', '_']],
  [' \u200b ', []],
])('looks for the words of "%s"', (text, words) => {
  expect(searchWords(text)).toEqual(words);
});
