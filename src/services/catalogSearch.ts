import { createStore, type StoreApi } from 'zustand/vanilla';

import {
  toSearchedText,
  withNewAlbums,
  type CatalogAlbum,
  type CatalogPage,
  type CatalogProblem,
} from '../domain/catalog';
import type { Catalog, Timer } from '../domain/ports';
import { loadPatiently } from './patientLoading';

const TYPING_PAUSE_MS = 400;

export type NextPage =
  { status: 'ready' | 'loading' | 'none' } | { status: 'failed'; problem: CatalogProblem };

export type SearchResults =
  /** Nothing to search yet. */
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'failed'; problem: CatalogProblem }
  | (FoundAlbums & { status: 'found' });

type FoundAlbums = {
  /** What was searched. The user may already be typing something else. */
  searchedText: string;
  total: number;
  albums: readonly CatalogAlbum[];
  pageCount: number;
  nextPage: NextPage;
};

export type CatalogSearchState = {
  /** As it is typed. */
  text: string;
  results: SearchResults;
};

export type CatalogSearch = {
  store: StoreApi<CatalogSearchState>;
  /** Searches once the user pauses. A new text replaces the previous search, even if it is late. */
  type(text: string): void;
  /** Searches at once. */
  search(text: string): void;
  /** Adds the next page to the results, or asks again for the one that has failed. */
  loadMore(): void;
};

export type CatalogSearchDependencies = { catalog: Catalog; timer: Timer };

export function createCatalogSearch({ catalog, timer }: CatalogSearchDependencies): CatalogSearch {
  const store = createStore<CatalogSearchState>(() => ({ text: '', results: { status: 'none' } }));
  let wantedText: string | null = null;
  let current = new AbortController();

  const show = (results: SearchResults) => store.setState({ results });

  /** From there, an answer to the previous request is ignored. */
  function replaceRequest(): AbortSignal {
    current.abort();
    current = new AbortController();
    return current.signal;
  }

  async function searchAfter(pauseMs: number, text: string): Promise<void> {
    const signal = replaceRequest();
    if (pauseMs > 0) await timer.wait(pauseMs, signal);
    const page = await loadPatiently({
      load: () => catalog.search(text, 1, signal),
      onStart: () => show({ status: 'loading' }),
      onProblem: (problem) => show({ status: 'failed', problem }),
      timer,
      signal,
    });
    if (page) show(firstPage(text, page));
  }

  function start(typedText: string, pauseMs: number) {
    store.setState({ text: typedText });
    const text = toSearchedText(typedText);
    const isSameSearch = text === wantedText;
    wantedText = text;
    if (text === null) {
      replaceRequest();
      show({ status: 'none' });
    } else if (!isSameSearch || pauseMs === 0) {
      void searchAfter(pauseMs, text);
    }
  }

  async function addNextPage(results: FoundAlbums): Promise<void> {
    const signal = replaceRequest();
    const showNextPage = (nextPage: NextPage) => show({ status: 'found', ...results, nextPage });
    const page = await loadPatiently({
      load: () => catalog.search(results.searchedText, results.pageCount + 1, signal),
      onStart: () => showNextPage({ status: 'loading' }),
      onProblem: (problem) => showNextPage({ status: 'failed', problem }),
      timer,
      signal,
    });
    if (page) show(withNextPage(results, page));
  }

  return {
    store,
    type: (text) => start(text, TYPING_PAUSE_MS),
    search: (text) => start(text, 0),
    loadMore() {
      const { results } = store.getState();
      if (results.status !== 'found' || results.searchedText !== wantedText) return;
      const { status } = results.nextPage;
      if (status === 'ready' || status === 'failed') void addNextPage(results);
    },
  };
}

function firstPage(searchedText: string, page: CatalogPage): SearchResults {
  return withNextPage({ searchedText, albums: [], pageCount: 0 }, page);
}

function withNextPage(
  { searchedText, albums, pageCount }: Pick<FoundAlbums, 'searchedText' | 'albums' | 'pageCount'>,
  page: CatalogPage,
): SearchResults {
  return {
    status: 'found',
    searchedText,
    total: page.total,
    albums: withNewAlbums(albums, page.albums),
    pageCount: pageCount + 1,
    nextPage: { status: page.isLast ? 'none' : 'ready' },
  };
}
