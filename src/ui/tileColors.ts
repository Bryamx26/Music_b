import { numberFromName, type CollectionSummary } from '../domain/collection';
import { neutralTile, tiles, type TileColors } from './theme';

const TILE_LIST: readonly TileColors[] = Object.values(tiles);

/** The colors that a category can take. */
export const TILE_PALETTE: readonly [string, ...string[]] = [
  tiles.green.base,
  ...TILE_LIST.slice(1).map(({ base }) => base),
];

/** Colors of a category come from the user. The others always get the same one for the same name. */
export function tileColorsOf({
  name,
  color,
}: Pick<CollectionSummary, 'name' | 'color'>): TileColors {
  if (color !== null) return tileColorsFrom(color);
  if (name === null) return neutralTile;
  return TILE_LIST[numberFromName(name, TILE_LIST.length)] ?? neutralTile;
}

/** From the color stored with a category. */
export function tileColorsFrom(base: string): TileColors {
  return TILE_LIST.find((tile) => tile.base === base) ?? neutralTile;
}
