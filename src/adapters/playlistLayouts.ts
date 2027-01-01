import type { AudioPlaylistStatus } from 'expo-audio';

import type { Slot } from '../domain/playOrder';

type Layout = readonly Slot[];

/** More than enough to read a status that comes late. */
const KEPT_PAST_LAYOUTS = 50;

/**
 * What the native playlist holds, and what it held before each of its last changes. A status only
 * gives an index and a track count, and may have been sent before the last changes: the count tells
 * which layout the index belongs to.
 */
export class PlaylistLayouts {
  private layouts: Layout[];
  /** Layout of the last status. */
  private reportedIndex = 0;

  constructor(firstSlot: Slot) {
    this.layouts = [[firstSlot]];
  }

  get latest(): Layout {
    return this.layouts[this.layouts.length - 1] ?? [];
  }

  /** Must be called before the native playlist is changed. */
  recordInsertion(slot: Slot, index: number) {
    this.layouts.push([...this.latest.slice(0, index), slot, ...this.latest.slice(index)]);
  }

  /** Must be called before the native playlist is changed. */
  recordRemoval(index: number) {
    this.layouts.push(this.latest.filter((_, slotIndex) => slotIndex !== index));
  }

  /** The order has changed. The layouts share their slots: changed in place, each slot changes in all. */
  renumber(newSlotOf: (slot: Slot) => Slot) {
    new Set(this.layouts.flat()).forEach((slot) => Object.assign(slot, newSlotOf(slot)));
  }

  /**
   * The phone sends a status after each change, and each change adds or removes one track. So the
   * next statuses are about the same layout until the count changes, then about the following one.
   */
  findSlot({ trackCount, currentIndex }: AudioPlaylistStatus): Slot | undefined {
    const hasThisCount = ({ length }: Layout) => length === trackCount;
    const aheadCount = this.layouts.slice(this.reportedIndex).findIndex(hasThisCount);
    this.reportedIndex =
      aheadCount >= 0
        ? this.reportedIndex + aheadCount
        : this.layouts.map(hasThisCount).lastIndexOf(true);
    const slot = this.layouts[this.reportedIndex]?.[currentIndex];
    this.forgetOldLayouts();
    return slot;
  }

  private forgetOldLayouts() {
    const forgottenCount = Math.max(0, this.reportedIndex - KEPT_PAST_LAYOUTS);
    this.layouts = this.layouts.slice(forgottenCount);
    this.reportedIndex -= forgottenCount;
  }
}
