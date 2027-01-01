import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';

import { useServices } from '@/services/ServicesContext';

/** The search of the screen, which another screen can start by giving a text to its address. */
export function useCatalogSearch() {
  const { catalog } = useServices();
  const [search] = useState(catalog.createSearch);
  const { text: askedText } = useLocalSearchParams<{ text?: string }>();
  const router = useRouter();

  useEffect(() => {
    if (!askedText) return;
    search.search(askedText);
    // Used once: the same text can be asked for again later.
    router.setParams({ text: undefined });
  }, [askedText, router, search]);

  return { search, ...useStore(search.store) };
}
