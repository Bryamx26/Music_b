import { createArchiveCatalog, parseRetryAfter } from '@/adapters/archiveCatalog';
import { userAgentOf } from '@/adapters/appIdentity';
import { systemTimer } from '@/adapters/systemTimer';
import type { HttpAnswer } from '@/domain/ports';

import { ALBUM_ANSWER, SEARCH_ANSWER } from '../fixtures/archiveAnswers';

const NOW = Date.parse('2027-01-01T12:00:00Z');

type Reply = Partial<HttpAnswer> | 'offline' | 'silent';

describe('requests to Internet Archive', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** A server that gives these replies, one after the other. */
  function openCatalog(...replies: Reply[]) {
    const requestedAt: number[] = [];
    const startedAt = Date.now();
    const aborted: boolean[] = [];
    const catalog = createArchiveCatalog({
      timer: systemTimer,
      clock: { now: () => NOW },
      userAgent: 'test/1.0',
      http: {
        get(_url, signal) {
          const reply = replies[requestedAt.length] ?? replies.at(-1)!;
          const index = requestedAt.push(Date.now() - startedAt) - 1;
          aborted[index] = false;
          signal.addEventListener('abort', () => (aborted[index] = true));
          if (reply === 'silent') return new Promise(() => undefined);
          if (reply === 'offline') return Promise.reject(new Error('Unable to resolve host'));
          return Promise.resolve({ status: 200, retryAfter: null, body: '', ...reply });
        },
      },
    });
    return { catalog, requestedAt, aborted };
  }
  const json = (body: unknown) => ({ body: JSON.stringify(body) });

  async function settle<Value>(promise: Promise<Value>): Promise<Value> {
    await jest.advanceTimersByTimeAsync(60_000);
    return promise;
  }
  const search = (opened: ReturnType<typeof openCatalog>, signal = new AbortController().signal) =>
    settle(opened.catalog.search('jazz', 1, signal));

  it('searches and opens an album', async () => {
    const searched = await search(openCatalog(json(SEARCH_ANSWER)));
    expect(searched).toMatchObject({ ok: true, value: { total: 16866 } });

    const { catalog } = openCatalog(json(ALBUM_ANSWER));
    const opened = await settle(catalog.openAlbum('gv385', new AbortController().signal));
    expect(opened).toMatchObject({ ok: true, value: { tracks: [{ trackNumber: 1 }] } });
  });

  it('says at once that there is no network', async () => {
    const opened = openCatalog('offline');
    expect(await search(opened)).toEqual({ ok: false, problem: { code: 'OFFLINE' } });
    expect(opened.requestedAt).toHaveLength(1);
  });

  it.each<[string, Reply]>([
    ['an error 503', { status: 503 }],
    ['a page instead of JSON', { body: '<html>Slow down</html>' }],
  ])('tries again twice after %s, a little later each time', async (_, reply) => {
    const opened = openCatalog(reply);
    expect(await search(opened)).toEqual({ ok: false, problem: { code: 'NOT_RESPONDING' } });
    expect(opened.requestedAt).toEqual([0, 1_000, 4_000]);
  });

  it('gives up on an answer after 15 seconds, and stops waiting for it', async () => {
    const opened = openCatalog('silent', json(SEARCH_ANSWER));
    expect(await search(opened)).toMatchObject({ ok: true });
    expect(opened.requestedAt).toEqual([0, 16_000]);
    expect(opened.aborted[0]).toBe(true);
  });

  it('passes on how long to wait when there are too many requests', async () => {
    const opened = openCatalog({ status: 429, retryAfter: '12' });
    expect(await search(opened)).toEqual({
      ok: false,
      problem: { code: 'TOO_MANY_REQUESTS', retryAfterMs: 12_000 },
    });
    expect(opened.requestedAt).toHaveLength(1);
  });

  it('stops everything once aborted', async () => {
    const opened = openCatalog({ status: 503 });
    const request = new AbortController();
    const searching = opened.catalog.search('jazz', 1, request.signal);
    await jest.advanceTimersByTimeAsync(500);
    request.abort();
    await settle(searching);
    expect(opened.requestedAt).toHaveLength(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it.each<[string, Reply]>([
    ['unknown', json({})],
    ['dark', json({ is_dark: true, metadata: {}, files: [] })],
    ['answered with a 404', { status: 404 }],
  ])('tells that an album is gone when it is %s, without insisting', async (_, reply) => {
    const { catalog, requestedAt } = openCatalog(reply);
    const opened = await settle(catalog.openAlbum('gone', new AbortController().signal));
    expect(opened).toEqual({ ok: false, problem: { code: 'GONE' } });
    expect(requestedAt).toHaveLength(1);
  });

  it('never asks for an album with a strange identifier', async () => {
    const { catalog, requestedAt } = openCatalog(json(ALBUM_ANSWER));
    const opened = await settle(catalog.openAlbum('../search', new AbortController().signal));
    expect(opened).toEqual({ ok: false, problem: { code: 'GONE' } });
    expect(requestedAt).toHaveLength(0);
  });

  it.each([json({ error: 'bad query' }), json(null), json([1]), { status: 404 }, { status: 400 }])(
    'does not crash on %j',
    async (reply) =>
      expect(await search(openCatalog(reply))).toEqual({
        ok: false,
        problem: { code: 'NOT_RESPONDING' },
      }),
  );

  it('finds nothing for signs alone, without asking', async () => {
    const { catalog, requestedAt } = openCatalog(json(SEARCH_ANSWER));
    const found = await settle(catalog.search('?! <>', 1, new AbortController().signal));
    expect(found).toEqual({ ok: true, value: { total: 0, albums: [], isLast: true } });
    expect(requestedAt).toHaveLength(0);
  });

  it('introduces itself when it asks for a cover', () => {
    expect(openCatalog('offline').catalog.cover('gv385')).toEqual({
      uri: 'https://archive.org/services/img/gv385',
      headers: { 'User-Agent': 'test/1.0' },
    });
  });
});

it.each([
  ['30', 30_000],
  ['Fri, 01 Jan 2027 12:01:00 GMT', 60_000],
  ['Fri, 01 Jan 2027 11:00:00 GMT', 30_000],
  ['soon', 30_000],
  ['0', 30_000],
  [null, 30_000],
])('reads Retry-After: %j', (header, retryAfterMs) =>
  expect(parseRetryAfter(header, NOW)).toBe(retryAfterMs),
);

it.each([
  ['Music', 'Music/1.2.0'],
  ['Été à Mons', 'Ete-a-Mons/1.2.0'],
  ['音楽', 'app/1.2.0'],
  ['Evil\r\nCookie: x', 'Evil-Cookie-x/1.2.0'],
])('introduces an app named %j as %s', (name, userAgent) =>
  expect(userAgentOf(name, '1.2.0')).toBe(userAgent),
);
