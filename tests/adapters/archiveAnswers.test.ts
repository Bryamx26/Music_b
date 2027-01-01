import { readAlbumAnswer, readSearchAnswer } from '@/adapters/archiveAnswers';

import { ALBUM_ANSWER, SEARCH_ANSWER } from '../fixtures/archiveAnswers';

const LICENSE = 'http://creativecommons.org/licenses/by/4.0/';
const md5 = (number: number) => String(number).padStart(32, '0');

/** An album made of these files only. Each one has a weight and an MD5 unless it says otherwise. */
function readTracks(...files: Record<string, unknown>[]) {
  const complete = files.map((file, index) => ({
    source: 'original',
    size: '1000',
    md5: md5(index + 1),
    ...file,
  }));
  return (
    readAlbumAnswer({ metadata: { title: 'A', licenseurl: LICENSE }, files: complete }, 'album')
      ?.tracks ?? []
  );
}

const namesOf = (tracks: readonly { fileName: string }[]) => tracks.map(({ fileName }) => fileName);

describe('answer to a search', () => {
  const searchWith = (...docs: unknown[]) =>
    readSearchAnswer({ response: { numFound: docs.length, docs } }, 1)?.albums;

  it('reads a real one', () => {
    expect(readSearchAnswer(SEARCH_ANSWER, 1)).toEqual({
      total: 16866,
      isLast: false,
      albums: [
        {
          id: 'NS050',
          title: 'Another Day, Another Way',
          artist: 'No-Source Netlabel',
          year: 2012,
          licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
        },
        {
          id: 'mia049',
          title: 'Aphilas - Instrumentally Ill EP [mia049]',
          artist: null,
          year: null,
          licenseUrl: 'https://creativecommons.org/licenses/by-nd-nc/1.0/',
        },
      ],
    });
  });

  it('accepts a list of artists, and a year written as a text', () => {
    expect(
      searchWith({ identifier: 'a', licenseurl: LICENSE, creator: ['Ada', 'Lou'], year: '1999' }),
    ).toMatchObject([{ title: 'a', artist: 'Ada, Lou', year: 1999 }]);
  });

  it.each([
    ['no license', { identifier: 'a' }],
    ['another license', { identifier: 'a', licenseurl: 'https://example.com/creativecommons.org' }],
    ['an address that is not one', { identifier: 'a', licenseurl: 42 }],
    ['a strange identifier', { identifier: '../a', licenseurl: LICENSE }],
    ['no identifier', { licenseurl: LICENSE }],
    ['nothing', null],
    ['a text', 'album'],
  ])('leaves out an album with %s', (_, doc) => {
    expect(searchWith(doc, { identifier: 'good', licenseurl: LICENSE })).toMatchObject([
      { id: 'good' },
    ]);
  });

  it('knows the last page', () => {
    const page = (numFound: number, pageNumber: number, docs: unknown[] = [{}]) =>
      readSearchAnswer({ response: { numFound, docs } }, pageNumber)?.isLast;
    expect(page(61, 2)).toBe(false);
    expect(page(60, 2)).toBe(true);
    expect(page(61, 3)).toBe(true);
    expect(page(500, 2, [])).toBe(true);
    // Internet Archive gives 10,000 results at most.
    expect(page(16_866, 332)).toBe(false);
    expect(page(16_866, 333)).toBe(true);
  });

  it.each([null, 'text', 12, [], {}, { response: null }, { response: { numFound: '3' } }])(
    'is refused when it is %j',
    (answer) => expect(readSearchAnswer(answer, 1)).toBeNull(),
  );
});

describe('answer about an album', () => {
  it('reads a real one', () => {
    expect(readAlbumAnswer(ALBUM_ANSWER, 'gv385')).toEqual({
      id: 'gv385',
      title: '[GV-385] North hive & Tile shore - Homeworld',
      artist: 'North hive & Tile shore',
      year: 2015,
      licenseUrl: 'https://creativecommons.org/licenses/by-nc-nd/3.0/',
      coverFileName: 'cover.jpg',
      tracks: [
        {
          sourceId: 'gv385/NorthHiveTileShore-Homeworld-01Homeworld.mp3',
          fileName: 'NorthHiveTileShore-Homeworld-01Homeworld.mp3',
          title: 'North hive & Tile shore - Homeworld - 01 Homeworld',
          artist: 'North hive & Tile shore',
          album: 'Homeworld',
          trackNumber: 1,
          durationMs: 1_525_080,
          format: 'mp3',
          sizeBytes: 61_150_718,
          md5: '55beced366c1db833239f9884ea9db11',
        },
      ],
    });
  });

  it.each([
    ['unknown', {}],
    ['empty', { metadata: { licenseurl: LICENSE }, files: [] }],
    ['without a license', { ...ALBUM_ANSWER, metadata: { title: 'A' } }],
    ['a list', []],
    ['nothing', null],
    ['full of surprises', { metadata: [1], files: 'none' }],
  ])('gives no album when it is %s', (_, answer) => {
    expect(readAlbumAnswer(answer, 'gv385')).toBeNull();
  });

  it('chooses one file per track: MP3, then M4A, FLAC and WAV', () => {
    const tracks = readTracks(
      { name: '1.flac', title: 'Un', track: '01', length: '3:58', artist: 'Ada' },
      { name: '1_64kb.mp3', original: '1.flac', source: 'derivative', size: '200' },
      { name: '1_vbr.mp3', original: '1.flac', source: 'derivative', size: '900' },
      { name: '2.wav' },
      { name: '2.flac', original: '2.wav', source: 'derivative' },
      { name: '2.m4a', original: '2.wav', source: 'derivative' },
      { name: '3.wav' },
    );
    expect(namesOf(tracks)).toEqual(['1_vbr.mp3', '2.m4a', '3.wav']);
    // What the original says also holds for the file made from it.
    expect(tracks[0]).toMatchObject({ title: 'Un', trackNumber: 1, durationMs: 238_000 });
  });

  it('prefers the MP3 of the author to a larger one made from another file', () => {
    expect(
      namesOf(
        readTracks(
          { name: 'a.flac' },
          { name: 'a_vbr.mp3', original: 'a.flac', source: 'derivative', size: '9000' },
          { name: 'a.mp3', size: '500' },
        ),
      ),
    ).toEqual(['a.mp3']);
  });

  it('keeps the tracks of two discs apart, in order', () => {
    expect(
      namesOf(
        readTracks(
          { name: 'cd2/01.mp3', track: '1' },
          { name: 'cd1/10.mp3', track: '10/12' },
          { name: 'cd1/9.mp3', track: '9/12' },
          { name: 'cd1/bonus.mp3' },
          { name: 'cd1/bonus 2.mp3' },
        ),
      ),
    ).toEqual(['cd1/9.mp3', 'cd1/10.mp3', 'cd1/bonus 2.mp3', 'cd1/bonus.mp3', 'cd2/01.mp3']);
  });

  it('shows once the same file that lies in two folders', () => {
    expect(
      namesOf(readTracks({ name: 'a/1.mp3', md5: md5(7) }, { name: 'b/1.mp3', md5: md5(7) })),
    ).toEqual(['a/1.mp3']);
  });

  it.each<[string, Record<string, unknown>]>([
    ['private', { private: 'true' }],
    ['without a weight', { size: undefined }],
    ['with a strange weight', { size: '12 Mo' }],
    ['that is empty', { size: '0' }],
    ['without an MD5', { md5: undefined }],
    ['with half an MD5', { md5: 'abc' }],
    ['in ALAC', { name: 'x.m4a', format: 'Apple Lossless Audio' }],
    ['in Ogg', { name: 'x.ogg' }],
    ['whose name leads elsewhere', { name: '../../x.mp3' }],
    ['whose name no address can hold', { name: 'x\uD83C.mp3' }],
    ['without a name', { name: null }],
  ])('leaves out a file %s', (_, fields) => {
    expect(namesOf(readTracks({ name: 'x.mp3', ...fields }, { name: 'good.mp3' }))).toEqual([
      'good.mp3',
    ]);
  });

  it('uses the name of the file, without its folder, when there is no title', () => {
    expect(readTracks({ name: 'cd1/01 - Été #2?.mp3' })).toMatchObject([
      { title: '01 - Été #2?', artist: null, album: null, trackNumber: null, durationMs: null },
    ]);
  });

  it.each([
    ['238.4', 238_400],
    ['3:58', 238_000],
    ['1:02:07', 3_727_000],
    ['0', null],
    ['three minutes', null],
    [undefined, null],
  ])('reads the length %j', (length, durationMs) => {
    expect(readTracks({ name: 'a.mp3', length })).toMatchObject([{ durationMs }]);
  });

  it('prefers a picture that is named like a cover, and never one that is too heavy', () => {
    const coverAmong = (...files: Record<string, unknown>[]) =>
      readAlbumAnswer(
        {
          metadata: { licenseurl: LICENSE },
          files: [
            { name: 'a.mp3', source: 'original', size: '1', md5: md5(1) },
            ...files.map((file) => ({ source: 'original', format: 'JPEG', size: '1000', ...file })),
          ],
        },
        'album',
      )?.coverFileName;

    expect(coverAmong({ name: 'back.jpg' }, { name: 'art/Front.jpg' })).toBe('art/Front.jpg');
    expect(coverAmong({ name: 'back.jpg' })).toBe('back.jpg');
    expect(coverAmong({ name: 'cover.jpg', size: '5000001' })).toBeNull();
    expect(coverAmong({ name: 'cover.jpg', source: 'derivative' })).toBeNull();
    expect(coverAmong({ name: 'cover.png', format: 'PNG' })).toBeNull();
  });
});

describe('any answer', () => {
  const ODD_VALUES = [
    null,
    true,
    0,
    -1,
    1e308,
    '',
    ' ',
    '\u0000',
    '../..',
    [],
    [null],
    {},
    { a: 1 },
  ];

  /** The same answer, with each of its fields replaced in turn by each of these values. */
  function* spoil(value: unknown): Generator<unknown> {
    yield* ODD_VALUES;
    if (typeof value !== 'object' || value === null) return;
    for (const [key, child] of Object.entries(value)) {
      for (const oddChild of spoil(child)) {
        const copy: unknown = Array.isArray(value) ? [...value] : { ...value };
        (copy as Record<string, unknown>)[key] = oddChild;
        yield copy;
      }
    }
  }

  it('never throws, whatever field is strange', () => {
    for (const answer of spoil(SEARCH_ANSWER)) {
      expect(() => readSearchAnswer(answer, 1)).not.toThrow();
    }
    for (const answer of spoil(ALBUM_ANSWER)) {
      const album = readAlbumAnswer(answer, 'gv385');
      for (const { sizeBytes, title, md5: hash } of album?.tracks ?? []) {
        expect([
          Number.isSafeInteger(sizeBytes) && sizeBytes > 0,
          title.length > 0,
          hash.length,
        ]).toEqual([true, true, 32]);
      }
    }
  });
});
