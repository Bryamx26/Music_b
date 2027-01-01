import { createHash } from 'node:crypto';

import { createArchiveCatalog } from '@/adapters/archiveCatalog';
import { systemTimer } from '@/adapters/systemTimer';
import type { Clock, FileDownloader, FileStore, HttpClient } from '@/domain/ports';
import { fail, ok } from '@/domain/result';

/** A file of an album, with the fields of Internet Archive that the test wants to choose. */
export type FakeFile = { name: string; content: Uint8Array } & Record<string, unknown>;

export type FakeAlbum = {
  id: string;
  /** Besides the title and the license, which are always there. */
  metadata?: Record<string, unknown>;
  files: readonly FakeFile[];
  /** The small picture shown in the lists. */
  thumbnail?: Uint8Array;
};

const ORIGIN = 'https://archive.org';
const LICENSE = 'http://creativecommons.org/licenses/by-nc-sa/4.0/';
const PAGE_SIZE = 30;
const CHUNK_COUNT = 4;

/**
 * Internet Archive in memory: it finds, describes and serves the albums that a test gives it. A test
 * can replace `http.get` and `downloader.download`, or put `beforeChunk` in the way, to make it slow,
 * cut it, or make it lie.
 */
export function createFakeArchive(files: FileStore) {
  const albums = new Map<string, FakeAlbum>();
  const contents = new Map<string, Uint8Array>();
  /** Every address that was asked for, in order. */
  const requests: string[] = [];

  const archive = {
    requests,
    isOffline: false,
    /** Called before each part of a file is received. Throwing cuts the download. */
    beforeChunk: async (_url: string, _receivedBytes: number): Promise<void> => undefined,

    addAlbum(album: FakeAlbum) {
      albums.set(album.id, album);
      for (const { name, content } of album.files) {
        const path = [album.id, ...name.split('/')].map(encodeURIComponent).join('/');
        contents.set(`${ORIGIN}/download/${path}`, content);
      }
      if (album.thumbnail) contents.set(`${ORIGIN}/services/img/${album.id}`, album.thumbnail);
    },

    /** What the album screen asks for, without the network. */
    metadataOf: (albumId: string) => describeAlbum(albums.get(albumId)),

    http: {
      async get(url) {
        requests.push(url);
        if (archive.isOffline) throw new Error('Unable to resolve host "archive.org"');
        const { pathname, searchParams } = new URL(url);
        if (pathname === '/advancedsearch.php') {
          return answer(search([...albums.values()], searchParams));
        }
        return answer(describeAlbum(albums.get(decodeURIComponent(pathname.split('/')[2] ?? ''))));
      },
    } satisfies HttpClient as HttpClient,

    downloader: {
      async download({ url, path, maxBytes, onProgress, signal }) {
        requests.push(url);
        if (archive.isOffline) return fail({ code: 'NETWORK' });
        const content = contents.get(url);
        if (!content) return fail({ code: 'HTTP', status: 404 });
        if (content.length > maxBytes) return fail({ code: 'TOO_LONG' });
        try {
          for (let chunk = 0; chunk < CHUNK_COUNT; chunk += 1) {
            const received = Math.floor((content.length * chunk) / CHUNK_COUNT);
            await files.write(path, content.subarray(0, received));
            onProgress?.(received);
            await archive.beforeChunk(url, received);
            if (signal.aborted) throw new Error('Cancelled');
          }
        } catch {
          files.remove(path);
          return fail({ code: 'NETWORK' });
        }
        await files.write(path, content);
        onProgress?.(content.length);
        return ok(undefined);
      },
    } satisfies FileDownloader as FileDownloader,
  };
  return archive;
}

export type FakeArchive = ReturnType<typeof createFakeArchive>;

/** All that the services need from the network. */
export function createFakeNetwork(files: FileStore, clock: Clock) {
  const archive = createFakeArchive(files);
  const catalog = createArchiveCatalog({
    http: { get: (url, signal) => archive.http.get(url, signal) },
    timer: systemTimer,
    clock,
    userAgent: 'test/1.0',
  });
  const downloader: FileDownloader = {
    download: (request) => archive.downloader.download(request),
  };
  return { archive, catalog, downloader, timer: systemTimer, appVersion: '1.2.3' };
}

function answer(body: unknown) {
  return { status: 200, retryAfter: null, body: JSON.stringify(body) };
}

/** As strict as the real one: most signs, and pages past 10,000 results, give an error. */
function search(albums: readonly FakeAlbum[], parameters: URLSearchParams) {
  const words = /AND \((.*)\)$/.exec(parameters.get('q') ?? '')?.[1] ?? '';
  const page = Number(parameters.get('page'));
  if (/[^\p{L}\p{M}\p{N}' ]|(^| )'|'( |$)/u.test(words)) {
    return { error: '[BACKEND_ERROR] Invalid or no response from Elasticsearch' };
  }
  if (page * PAGE_SIZE > 10_000) return { error: '[DEEP_PAGING]' };
  const found = albums
    .map(({ id, metadata }) => ({
      identifier: id,
      title: id,
      licenseurl: LICENSE,
      ...metadata,
    }))
    .filter((doc) => words.split(' ').every((word) => textOf(doc).includes(word)));
  return {
    responseHeader: { status: 0 },
    response: {
      numFound: found.length,
      start: (page - 1) * PAGE_SIZE,
      docs: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    },
  };
}

function textOf(value: unknown): string {
  return JSON.stringify(value).toLowerCase();
}

function describeAlbum(album: FakeAlbum | undefined) {
  if (!album) return {};
  return {
    metadata: { identifier: album.id, title: album.id, licenseurl: LICENSE, ...album.metadata },
    files: album.files.map(({ content, ...fields }) => ({
      source: 'original',
      size: String(content.length),
      md5: createHash('md5').update(content).digest('hex'),
      ...fields,
    })),
  };
}
