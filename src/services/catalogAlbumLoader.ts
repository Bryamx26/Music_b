import { createStore, type StoreApi } from 'zustand/vanilla';

import type { CatalogAlbumDetails, CatalogProblem } from '../domain/catalog';
import type { Catalog, Timer } from '../domain/ports';
import { loadPatiently } from './patientLoading';

export type CatalogAlbumState =
  | { status: 'loading' }
  | { status: 'failed'; problem: CatalogProblem }
  | { status: 'ready'; album: CatalogAlbumDetails };

export type CatalogAlbumLoader = {
  store: StoreApi<CatalogAlbumState>;
  /** Also after a failure. */
  load(): void;
  stop(): void;
};

export type CatalogAlbumLoaderDependencies = { catalog: Catalog; timer: Timer };

/** Reads one album of the catalogue, for as long as its screen is open. */
export function createCatalogAlbumLoader(
  { catalog, timer }: CatalogAlbumLoaderDependencies,
  albumId: string,
): CatalogAlbumLoader {
  const store = createStore<CatalogAlbumState>(() => ({ status: 'loading' }));
  let current = new AbortController();

  async function load(signal: AbortSignal): Promise<void> {
    const album = await loadPatiently({
      load: () => catalog.openAlbum(albumId, signal),
      onStart: () => store.setState({ status: 'loading' }, true),
      onProblem: (problem) => store.setState({ status: 'failed', problem }, true),
      timer,
      signal,
    });
    if (album) store.setState({ status: 'ready', album }, true);
  }

  return {
    store,
    load() {
      current.abort();
      current = new AbortController();
      void load(current.signal);
    },
    stop: () => current.abort(),
  };
}
