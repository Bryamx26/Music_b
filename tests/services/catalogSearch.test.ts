import { systemTimer } from '@/adapters/systemTimer';
import type { CatalogAlbum, CatalogPage, CatalogProblem } from '@/domain/catalog';
import type { Catalog } from '@/domain/ports';
import { fail, ok, type Result } from '@/domain/result';
import { createCatalogAlbumLoader } from '@/services/catalogAlbumLoader';
import { createCatalogSearch } from '@/services/catalogSearch';

import { buildCatalogAlbum } from '../support/buildCatalogTrack';

type Answer<Value> = Result<Value, CatalogProblem>;
type Request<Value> = {
  subject: string;
  signal: AbortSignal;
  answer: (answer: Answer<Value>) => Promise<void>;
};

const TOO_MANY: CatalogProblem = { code: 'TOO_MANY_REQUESTS', retryAfterMs: 12_000 };

const page = (ids: string[], { total = 99, isLast = false } = {}): CatalogPage => ({
  total,
  isLast,
  albums: ids.map((id) => ({ id }) as CatalogAlbum),
});

/** A catalogue that only answers when the test decides so, in any order, even once aborted. */
function createSlowCatalog() {
  const searches: Request<CatalogPage>[] = [];
  const openings: Request<ReturnType<typeof buildCatalogAlbum>>[] = [];
  const request = <Value>(requests: Request<Value>[], subject: string, signal: AbortSignal) =>
    new Promise<Answer<Value>>((resolve) =>
      requests.push({
        subject,
        signal,
        answer: async (answer) => {
          resolve(answer);
          await jest.advanceTimersByTimeAsync(0);
        },
      }),
    );
  const catalog = {
    search: (text, number, signal) => request(searches, `${text} ${number}`, signal),
    openAlbum: (albumId, signal) => request(openings, albumId, signal),
  } as Partial<Catalog> as Catalog;
  return { catalog, searches, openings };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const pass = (durationMs: number) => jest.advanceTimersByTimeAsync(durationMs);

describe('search in the catalogue', () => {
  function openSearch() {
    const { catalog, searches } = createSlowCatalog();
    const search = createCatalogSearch({ catalog, timer: systemTimer });
    return {
      search,
      searches,
      subjects: () => searches.map(({ subject }) => subject),
      results: () => search.store.getState().results,
    };
  }
  async function searchJazz(firstPage = page(['a', 'b'])) {
    const opened = openSearch();
    opened.search.search('jazz');
    await pass(0);
    await opened.searches[0]!.answer(ok(firstPage));
    return opened;
  }

  it('starts 400 ms after the last key, from 2 characters', async () => {
    const { search, subjects, results } = openSearch();
    search.type('j');
    await pass(1_000);
    expect(results()).toEqual({ status: 'none' });

    search.type('ja');
    await pass(399);
    search.type('jazz');
    await pass(399);
    expect(subjects()).toEqual([]);
    await pass(1);
    expect(subjects()).toEqual(['jazz 1']);
    expect(results()).toEqual({ status: 'loading' });
  });

  it('does not search again for a space', async () => {
    const { search, subjects, results } = await searchJazz();
    search.type('jazz ');
    await pass(1_000);
    expect(search.store.getState().text).toBe('jazz ');
    expect(subjects()).toEqual(['jazz 1']);
    expect(results()).toMatchObject({ status: 'found' });
  });

  it('never shows a late answer', async () => {
    const { search, searches, results } = openSearch();
    search.type('jazz');
    await pass(400);
    search.type('rock');
    expect(searches[0]!.signal.aborted).toBe(true);
    await pass(400);
    await searches[1]!.answer(ok(page(['rock'])));
    await searches[0]!.answer(ok(page(['jazz'])));
    expect(results()).toMatchObject({ albums: [{ id: 'rock' }] });
  });

  it('forgets everything when the text is erased', async () => {
    const { search, searches, results } = openSearch();
    search.type('jazz');
    await pass(400);
    search.type('');
    await searches[0]!.answer(ok(page(['jazz'])));
    expect(results()).toEqual({ status: 'none' });
  });

  it('adds the next page once, without the albums already there', async () => {
    const { search, searches, subjects, results } = await searchJazz();
    search.loadMore();
    search.loadMore();
    await pass(0);
    expect(subjects()).toEqual(['jazz 1', 'jazz 2']);
    expect(results()).toMatchObject({ nextPage: { status: 'loading' } });

    await searches[1]!.answer(ok(page(['b', 'c'], { isLast: true })));
    expect(results()).toMatchObject({
      total: 99,
      albums: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      nextPage: { status: 'none' },
    });
    search.loadMore();
    expect(subjects()).toHaveLength(2);
  });

  it('keeps the albums when the next page fails, then tries it again', async () => {
    const { search, searches, subjects, results } = await searchJazz();
    search.loadMore();
    await pass(0);
    await searches[1]!.answer(fail({ code: 'OFFLINE' }));
    expect(results()).toMatchObject({
      albums: [{ id: 'a' }, { id: 'b' }],
      nextPage: { status: 'failed', problem: { code: 'OFFLINE' } },
    });
    search.loadMore();
    await pass(0);
    expect(subjects()).toEqual(['jazz 1', 'jazz 2', 'jazz 2']);
  });

  it('asks for no other page of a search that is being replaced', async () => {
    const { search, subjects } = await searchJazz();
    search.type('rock');
    search.loadMore();
    await pass(400);
    expect(subjects()).toEqual(['jazz 1', 'rock 1']);
  });

  it('waits as long as the catalogue asks, then goes on by itself', async () => {
    const { search, searches, subjects, results } = openSearch();
    search.search('jazz');
    await pass(0);
    await searches[0]!.answer(fail(TOO_MANY));
    expect(results()).toEqual({ status: 'failed', problem: TOO_MANY });
    await pass(11_999);
    expect(subjects()).toHaveLength(1);
    await pass(1);
    await searches[1]!.answer(ok(page(['a'])));
    expect(results()).toMatchObject({ status: 'found' });
  });

  it('does not go on with a search that was replaced in the meantime', async () => {
    const { search, searches, subjects } = openSearch();
    search.search('jazz');
    await pass(0);
    await searches[0]!.answer(fail(TOO_MANY));
    search.type('');
    await pass(60_000);
    expect(subjects()).toHaveLength(1);
  });
});

describe('album of the catalogue', () => {
  function openAlbum() {
    const { catalog, openings } = createSlowCatalog();
    const loader = createCatalogAlbumLoader({ catalog, timer: systemTimer }, 'gv385');
    loader.load();
    return { loader, openings, state: () => loader.store.getState() };
  }

  it('is loaded, or asked for again after a failure', async () => {
    const { loader, openings, state } = openAlbum();
    await openings[0]!.answer(fail({ code: 'OFFLINE' }));
    expect(state()).toEqual({ status: 'failed', problem: { code: 'OFFLINE' } });

    loader.load();
    expect(state()).toEqual({ status: 'loading' });
    const album = buildCatalogAlbum();
    await openings[1]!.answer(ok(album));
    expect(state()).toEqual({ status: 'ready', album });
  });

  it('is not waited for once its screen is closed', async () => {
    const { loader, openings, state } = openAlbum();
    loader.stop();
    expect(openings[0]!.signal.aborted).toBe(true);
    await openings[0]!.answer(ok(buildCatalogAlbum()));
    expect(state()).toEqual({ status: 'loading' });
  });
});
