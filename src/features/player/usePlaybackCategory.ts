import { useCallback } from 'react';

import type { Category } from '@/domain/category';
import type { LibraryReader } from '@/domain/ports';
import { useLibraryReading } from '@/features/library/useLibraryReading';
import { colors } from '@/ui/theme';

import { usePlayback } from './usePlayback';

/** The category that the list comes from, as it is now. `null` without one, or once it is deleted. */
export function usePlaybackCategory(): Category | null {
  const categoryId = usePlayback((state) => state.categoryId);
  return useLibraryReading(
    useCallback(
      (library: LibraryReader) => (categoryId === null ? null : library.findCategory(categoryId)),
      [categoryId],
    ),
  );
}

/** What lights the player: the color of the category, or gray. */
export function lightOf(category: Category | null): string {
  return category?.color ?? colors.noCategory;
}
