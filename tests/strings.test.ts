import {
  STRINGS,
  describeCatalogProblem,
  describeDownload,
  describeDownloadProblem,
  describeSkippedTracks,
  formatCount,
  formatSize,
  licenseName,
  splitFreeSpace,
} from '@/strings';

it.each([
  [['Jam'], '« Jam » est illisible, morceau passé'],
  [['Jam', 'Brume'], '« Jam » et un autre morceau illisible ont été passés'],
  [['Jam', 'Brume', 'Été'], '« Jam » et 2 autres morceaux illisibles ont été passés'],
])('announces the skipped tracks %j in one sentence', (titles, sentence) => {
  expect(describeSkippedTracks(titles)).toBe(sentence);
});

it('uses the messages of the contract with the catalogue', () => {
  expect(describeCatalogProblem({ code: 'OFFLINE' })).toBe(
    'Pas de connexion. Ta musique reste disponible.',
  );
  expect(describeCatalogProblem({ code: 'NOT_RESPONDING' })).toBe(
    'Le catalogue ne répond pas. Réessaie dans un moment.',
  );
  expect(describeCatalogProblem({ code: 'TOO_MANY_REQUESTS', retryAfterMs: 29_100 })).toBe(
    'Trop de demandes. Reprise dans 30 s.',
  );
  expect(describeCatalogProblem({ code: 'TOO_MANY_REQUESTS', retryAfterMs: 601_000 })).toBe(
    'Trop de demandes. Reprise dans 11 min.',
  );
  expect(describeCatalogProblem({ code: 'GONE' })).toBe('Cet album n’est plus disponible.');
  expect(describeDownloadProblem({ code: 'INTERRUPTED' })).toBe('Téléchargement interrompu.');
  expect(describeDownloadProblem({ code: 'INCOMPLETE' })).toBe('Fichier reçu incomplet.');
});

it('tells what a download is doing, and never more than it has received', () => {
  expect(describeDownload({ status: 'queued' }, 8_700_000)).toBe('En attente, 9 Mo');
  expect(describeDownload({ status: 'running', receivedBytes: 8_999_999 }, 14_000_000)).toBe(
    '64 % reçus, 8 Mo sur 14',
  );
  expect(describeDownload({ status: 'paused', retryAfterMs: 30_000 }, 1)).toBe(
    'Trop de demandes. Reprise dans 30 s.',
  );
});

it.each([
  [0, '0 Mo'],
  [850_000_000, '850 Mo'],
  [3_200_000_000, '3,2 Go'],
  [4_000_000_000, '4 Go'],
  [127_600_000_000, '128 Go'],
])('writes the size %i', (bytes, text) => expect(formatSize(bytes)).toBe(text));

it('never promises more free space than there is', () => {
  expect(splitFreeSpace(21_999_999_999)).toEqual({
    value: '21',
    unit: 'Go',
    label: '21 gigaoctets',
  });
  expect(splitFreeSpace(999_999_999)).toEqual({
    value: '999',
    unit: 'Mo',
    label: '999 mégaoctets',
  });
  expect(STRINGS.settings.freeSpaceUnit('Go', 128e9)).toBe('Go sur 128');
  expect(STRINGS.settings.freeSpaceUnit('Mo', 128e9)).toBe('Mo sur 128 Go');
});

it('separates the thousands', () => {
  expect([1, 999, 2953, 1234567].map(formatCount)).toEqual([
    '1',
    '999',
    '2\u00A0953',
    '1\u00A0234\u00A0567',
  ]);
});

it('names a license', () => {
  expect(licenseName('https://creativecommons.org/licenses/by/4.0/')).toBe('CC BY 4.0');
  expect(licenseName('https://creativecommons.org/licenses/')).toBe('Creative Commons');
});
