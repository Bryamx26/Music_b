import { normalizeKey } from './text';

/** The ways to browse the library. */
export const SECTIONS = ['category', 'genre', 'artist', 'album'] as const;
export type Section = (typeof SECTIONS)[number];

/** A set of tracks that has its own tile, and its own screen. */
export type Collection =
  | { type: 'all' }
  | { type: 'category'; id: number }
  /** Without an id: the tracks that have no genre, no artist or no album. */
  | { type: Exclude<Section, 'category'>; id: number | null };

/** Any list of tracks, in the order in which it is shown and played. */
export type TrackList =
  | Collection
  | { type: 'search'; text: string }
  /** What a category does not hold yet. */
  | { type: 'outside'; categoryId: number; text: string };

/** Part of a list: long ones are read piece by piece. */
export type Page = { offset: number; limit: number };

export type CollectionSummary = {
  collection: Collection;
  /** `null` for all the tracks, and for those that have no genre, no artist or no album. */
  name: string | null;
  /** Who signs an album. `null` for the other collections, or when nobody does. */
  artist: string | null;
  /** Chosen by the user for a category. `null` for the other collections. */
  color: string | null;
  trackCount: number;
  /** Of the first tracks only: each one is drawn as a tick. */
  durationsMs: readonly number[];
};

export type CollectionDetails = CollectionSummary & {
  totalDurationMs: number;
  /** Without the tracks whose file is missing. */
  playableCount: number;
};

/** How many tracks a tile draws, and how many its own screen does. */
export const TILE_TICK_COUNT = 24;
export const HEADER_TICK_COUNT = 42;

const HASH_MULTIPLIER = 31;
const HASH_LIMIT = 1_000_003;

/** A number from 0 (included) to `count` (excluded), always the same for the same name. */
export function numberFromName(name: string, count: number): number {
  const hash = [...normalizeKey(name)].reduce(
    (sum, letter) => (sum * HASH_MULTIPLIER + letter.codePointAt(0)!) % HASH_LIMIT,
    0,
  );
  return hash % count;
}
