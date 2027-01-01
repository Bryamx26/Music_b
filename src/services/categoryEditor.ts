import type { CategoryDraft, CategoryNameProblem } from '../domain/category';
import type { CategoryRepository, Clock } from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import { cleanTag } from '../domain/text';
import type { PlaybackController } from './playbackController';

/** None of these changes touches the tracks themselves, nor the music that plays. */
export type CategoryEditor = {
  /** Returns the id of the category, which holds these tracks from the start. */
  create(draft: CategoryDraft, trackIds: readonly number[]): Result<number, CategoryNameProblem>;
  update(categoryId: number, draft: CategoryDraft): Result<void, CategoryNameProblem>;
  remove(categoryId: number): void;
  addTracks(categoryId: number, trackIds: readonly number[]): void;
  removeTracks(categoryId: number, trackIds: readonly number[]): void;
  removeAllTracks(categoryId: number): void;
};

export type CategoryEditorDependencies = {
  categories: CategoryRepository;
  clock: Clock;
  playback: PlaybackController;
};

export function createCategoryEditor(dependencies: CategoryEditorDependencies): CategoryEditor {
  const { categories, clock, playback } = dependencies;

  /** A category can keep its own name, or change its case. */
  function checkName(typedName: string, ownId?: number): Result<string, CategoryNameProblem> {
    const name = cleanTag(typedName);
    if (name === null) return fail('EMPTY_NAME');
    const sameName = categories.findByName(name);
    return sameName && sameName.id !== ownId ? fail('NAME_TAKEN') : ok(name);
  }

  return {
    create({ name, color }, trackIds) {
      const checked = checkName(name);
      if (!checked.ok) return checked;
      const categoryId = categories.insert({ name: checked.value, color }, clock.now());
      if (trackIds.length > 0) categories.addTracks(categoryId, trackIds, clock.now());
      return ok(categoryId);
    },

    update(categoryId, { name, color }) {
      const checked = checkName(name, categoryId);
      if (!checked.ok) return checked;
      categories.update(categoryId, { name: checked.value, color });
      return ok(undefined);
    },

    remove(categoryId) {
      categories.remove(categoryId);
      playback.forgetCategory(categoryId);
    },

    addTracks: (categoryId, trackIds) => categories.addTracks(categoryId, trackIds, clock.now()),
    removeTracks: categories.removeTracks,
    removeAllTracks: categories.removeAllTracks,
  };
}
