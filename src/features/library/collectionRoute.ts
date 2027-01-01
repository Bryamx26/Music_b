import type { Href } from 'expo-router';

import type { Collection, Section } from '@/domain/collection';

/** In an address: the tracks that have no genre, no artist or no album. */
const WITHOUT = 'none';
const OWNER_TYPES = ['genre', 'artist', 'album'] as const satisfies readonly Section[];

export function routeOf(collection: Collection): Href {
  switch (collection.type) {
    case 'all':
      return '/collection/all';
    case 'category':
      return `/category/${collection.id}`;
    default:
      return `/collection/${collection.type}/${collection.id ?? WITHOUT}`;
  }
}

/** `null` when the address leads nowhere. */
export function collectionFromRoute(type: string, id: string): Collection | null {
  const ownerType = OWNER_TYPES.find((known) => known === type);
  if (!ownerType) return null;
  if (id === WITHOUT) return { type: ownerType, id: null };
  const ownerId = idFromRoute(id);
  return ownerId === null ? null : { type: ownerType, id: ownerId };
}

export function idFromRoute(id: string | undefined): number | null {
  return id !== undefined && /^\d+$/.test(id) ? Number(id) : null;
}
