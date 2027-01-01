export type Category = {
  id: number;
  name: string;
  /** "#RRGGBB", among the colors of the tiles. */
  color: string;
};

export type CategoryDraft = Omit<Category, 'id'>;

export type CategoryNameProblem = 'EMPTY_NAME' | 'NAME_TAKEN';

/** A category in which some tracks can be put. */
export type CategoryChoice = Category & {
  /** True when it already holds all of them. */
  isHoldingAll: boolean;
};

/** Between colors used as much as each other, the first one of the palette. */
export function leastUsedColor<Color extends string>(
  palette: readonly [Color, ...Color[]],
  usedColors: readonly string[],
): Color {
  const useCount = (color: string) => usedColors.filter((used) => used === color).length;
  return palette.reduce((least, color) => (useCount(color) < useCount(least) ? color : least));
}
