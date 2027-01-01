import { useEffect, useState } from 'react';
import { useStore } from 'zustand';

import { useServices } from '@/services/ServicesContext';

/** An album of the catalogue, asked for when its screen opens. */
export function useAlbum(albumId: string) {
  const { catalog } = useServices();
  const [loader] = useState(() => catalog.createAlbumLoader(albumId));

  useEffect(() => {
    loader.load();
    return loader.stop;
  }, [loader]);

  return { state: useStore(loader.store), retry: loader.load };
}
