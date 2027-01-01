import { albumFileUrl, isAddressable, searchUrl, toPlainWords } from '@/adapters/archiveAddresses';

it('searches the free albums of the netlabels, by popularity', () => {
  const url = new URL(searchUrl('jazz', 2));
  expect(url.origin + url.pathname).toBe('https://archive.org/advancedsearch.php');
  expect(Object.fromEntries(url.searchParams)).toEqual({
    q: 'collection:netlabels AND mediatype:audio AND licenseurl:*creativecommons* AND (jazz)',
    'fl[]': 'identifier,title,creator,licenseurl,year',
    'sort[]': 'downloads desc',
    rows: '30',
    page: '2',
    output: 'json',
  });
});

it.each([
  ['hip-hop', 'hip hop'],
  ['AC/DC: "live" (1979)?', 'ac dc live 1979'],
  ['rock AND NOT pop', 'rock and not pop'],
  ['a\\b && c || d', 'a b c d'],
  ['[x] {y} ^z~ *+!=', 'x y z'],
  ['#1, 100% vol. 2; @ $ _', '1 100 vol 2'],
  ["don't", "don't"],
  ['L’Été', "l'été"],
  ["rock 'n' roll", 'rock n roll'],
  ['e\u0301te\u0301', 'e\u0301te\u0301'],
  ['日本', '日本'],
  ['été 🎵', 'été'],
  ['half \uD83C', 'half'],
])('makes plain words of %j', (text, query) => {
  expect(toPlainWords(text)).toBe(query);
});

it('encodes each part of the name of a file', () => {
  expect(albumFileUrl('gv385', 'cd 1/100% été #2?.mp3')).toBe(
    'https://archive.org/download/gv385/cd%201/100%25%20%C3%A9t%C3%A9%20%232%3F.mp3',
  );
});

it.each(['../a.mp3', 'a/../b.mp3', './a.mp3', '/a.mp3', 'a//b.mp3', 'a/', '', 'a\uDC00.mp3'])(
  'has no address for %j',
  (name) => expect(isAddressable(name)).toBe(false),
);

it.each(['a.mp3', 'cd 1/a.mp3', '..a.mp3', '🎵.mp3'])('has one for %j', (name) =>
  expect(isAddressable(name)).toBe(true),
);
