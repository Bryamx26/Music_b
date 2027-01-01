import { describeSkippedTracks } from '@/strings';

it.each([
  [['Jam'], '« Jam » est illisible, morceau passé'],
  [['Jam', 'Brume'], '« Jam » et un autre morceau illisible ont été passés'],
  [['Jam', 'Brume', 'Été'], '« Jam » et 2 autres morceaux illisibles ont été passés'],
])('announces the skipped tracks %j in one sentence', (titles, sentence) => {
  expect(describeSkippedTracks(titles)).toBe(sentence);
});
