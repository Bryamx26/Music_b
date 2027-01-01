import { fitsInFreeSpace, parseMaxFileBytes } from '@/domain/importLimits';
import { windowAround } from '@/domain/playback';
import { planReconciliation } from '@/domain/storage';
import {
  buildSearchText,
  cleanTag,
  normalizeKey,
  removeExtension,
  titleFromFileName,
} from '@/domain/text';
import { formatClock } from '@/domain/time';

describe('text', () => {
  it('gives the same key to names that only differ by case, accents or spaces', () => {
    expect(['Été', ' été ', 'ETE', 'e\u0301te\u0301'].map(normalizeKey)).toEqual(
      Array(4).fill('ete'),
    );
    expect(normalizeKey('Les  Grues\tmécaniques')).toBe('les grues mecaniques');
  });

  it('treats a tag without visible character as absent', () => {
    expect([' Ada ', '   ', '\u0301', undefined].map(cleanTag)).toEqual(['Ada', null, null, null]);
  });

  it.each([
    ['NUL characters only', '\0\0'],
    ['bytes that are not text only', '\uFFFD \uFFFD'],
    ['control characters only', '\u0001\u0085'],
    ['zero-width characters only', '\u200b\u200e\uFEFF'],
    ['letters that are drawn empty', '\u3164\u2800'],
  ])('treats a tag with %s as absent', (_, tag) => {
    expect(cleanTag(tag)).toBeNull();
  });

  it.each([
    ['NUL characters', '\0In\0tro\0', 'Intro'],
    ['zero-width and direction marks', '\u200eIn\u200btro\u202c', 'Intro'],
    ['line breaks', 'Face A\r\nFace B', 'Face A Face B'],
    ['bytes that are not text', 'Caf\uFFFD del Mar', 'Caf\uFFFD del Mar'],
  ])('keeps what can be read around %s', (_, tag, expected) => {
    expect(cleanTag(tag)).toBe(expected);
  });

  it.each(['👩\u200d🎤', '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'])(
    'keeps the emoji %s, made of several characters',
    (emoji) => {
      expect(cleanTag(` ${emoji} `)).toBe(emoji);
    },
  );

  it('joins the search fields with a character that nobody types', () => {
    expect(buildSearchText('Été', null, 'Marée')).toBe('ete\u001f\u001fmaree');
  });

  it('only removes the last extension', () => {
    expect(removeExtension('01. Mr. Blue.mp3')).toBe('01. Mr. Blue');
  });

  it.each(['Vol. 3 - Live', 'Vol.3', 'Mr. T'])('keeps "%s", which has no extension', (name) => {
    expect(removeExtension(name)).toBe(name);
  });

  it('finds a title in a file name that holds strange characters', () => {
    expect(titleFromFileName('\0Caf\uFFFD.MP3')).toBe('Caf\uFFFD');
    expect(titleFromFileName('.wav')).toBe('.wav');
    expect(titleFromFileName('\u200b.wav')).toBe('.wav');
    expect(titleFromFileName('\u200b')).toBeNull();
  });
});

describe('limits', () => {
  it('keeps one billion bytes free', () => {
    expect(fitsInFreeSpace(100, 1_000_000_100)).toBe(true);
    expect(fitsInFreeSpace(101, 1_000_000_100)).toBe(false);
  });

  it('falls back to 100 MB when the setting is unreadable', () => {
    expect(['200000000', 'abc', '', '-5', null].map(parseMaxFileBytes)).toEqual([
      200_000_000, 100_000_000, 100_000_000, 100_000_000, 100_000_000,
    ]);
  });
});

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [91_900, '1:31'],
    [3_599_000, '59:59'],
    [3_727_000, '1:02:07'],
  ])('writes %i ms as %s', (durationMs, text) => {
    expect(formatClock(durationMs)).toBe(text);
  });
});

describe('windowAround', () => {
  it('stays inside the queue', () => {
    expect(windowAround(0, 3)).toEqual({ start: 0, end: 3 });
    expect(windowAround(500, 10_000)).toEqual({ start: 490, end: 511 });
  });
});

describe('planReconciliation', () => {
  it('deletes only the files without row, and marks rows both ways', () => {
    const row = { artworkPath: null, isMissing: false };
    const plan = planReconciliation(
      [
        { ...row, id: 1, filePath: 'music/present.mp3', artworkPath: 'artwork/present.jpg' },
        { ...row, id: 2, filePath: 'music/lost.mp3' },
        { ...row, id: 3, filePath: 'music/back.mp3', isMissing: true },
        { ...row, id: 4, filePath: 'music/still-lost.mp3', isMissing: true },
      ],
      ['music/present.mp3', 'music/back.mp3', 'music/orphan.mp3', 'artwork/present.jpg'],
    );

    expect(plan).toEqual({
      orphanPaths: ['music/orphan.mp3'],
      lostTrackIds: [2],
      recoveredTrackIds: [3],
    });
  });
});
