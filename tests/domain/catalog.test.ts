import { toSearchedText, withNewAlbums, type CatalogAlbum } from '@/domain/catalog';
import {
  canBeRetried,
  isPending,
  tracksToDownload,
  type DownloadConditions,
} from '@/domain/download';
import { detectPicture } from '@/domain/picture';

import { buildCatalogTrack } from '../support/buildCatalogTrack';

it.each([
  ['', null],
  [' a ', null],
  ['🎵', null],
  ['ab', 'ab'],
  ['  dub   techno ', 'dub techno'],
])('searches %j as %j', (typed, searched) => expect(toSearchedText(typed)).toBe(searched));

it('adds the new albums of a page, each of them once', () => {
  const album = (id: string, title = id) => ({ id, title }) as CatalogAlbum;
  const albums = withNewAlbums(
    [album('a'), album('b')],
    [album('b', 'again'), album('c'), album('c')],
  );
  expect(albums).toEqual([album('a'), album('b'), album('c')]);
});

describe('tracks of an album to download', () => {
  const tracks = ['there', 'heavy', 'coming', 'failed', 'free'].map((name) =>
    buildCatalogTrack({ sourceId: name, sizeBytes: name === 'heavy' ? 101 : 100 }),
  );
  const conditions: DownloadConditions = {
    isKnown: (sourceId) => sourceId === 'there',
    limitBytes: 100,
    downloads: {
      coming: { status: 'queued' },
      failed: { status: 'failed', problem: { code: 'INTERRUPTED' } },
    },
  };

  it('are neither there, nor too heavy, nor on their way', () => {
    expect(tracksToDownload(tracks, conditions).map(({ sourceId }) => sourceId)).toEqual([
      'failed',
      'free',
    ]);
  });
});

it('tells a download under way from one that has failed', () => {
  expect(isPending(undefined)).toBe(false);
  expect(isPending({ status: 'failed', problem: { code: 'OFFLINE' } })).toBe(false);
  expect(isPending({ status: 'paused', retryAfterMs: 1 })).toBe(true);
});

it('offers a new try when it can change something', () => {
  expect(canBeRetried({ code: 'INTERRUPTED' })).toBe(true);
  expect(canBeRetried({ code: 'NO_SPACE' })).toBe(true);
  expect(canBeRetried({ code: 'DAMAGED' })).toBe(false);
});

it.each([
  ['jpg', [0xff, 0xd8, 0xff, 0xe0]],
  ['png', [0x89, 0x50, 0x4e, 0x47, 0x0d]],
  ['webp', [...Buffer.from('RIFF1234WEBPVP8')]],
  [null, [...Buffer.from('<html>')]],
  [null, []],
])('recognises a picture: %j', (extension, bytes) => {
  expect(detectPicture(Uint8Array.from(bytes))).toBe(extension);
});
