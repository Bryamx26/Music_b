/** Values of design.md. No color, font or size scale is written anywhere else. */

export const colors = {
  smokeTop: '#55565B',
  smokeMiddle: '#434448',
  smokeBottom: '#2A2B2E',
  shadow: '#08080A',
  night: '#141518',
  bar: '#151517',
  white: '#FFFFFF',
  gray: '#D6D7DB',
  needle: '#DDFB4B',
  alert: '#FFB59C',
  /** Light of a track played outside any category, which has no color of its own. */
  noCategory: '#C9CBD1',
  outline: 'rgba(255,255,255,0.45)',
  separator: 'rgba(255,255,255,0.16)',
  panel: 'rgba(14,14,16,0.5)',
  darkButton: 'rgba(16,16,18,0.55)',
  controlBar: 'rgba(14,14,16,0.62)',
  pressed: 'rgba(8,8,10,0.35)',
  field: 'rgba(14,14,16,0.55)',
  softButton: 'rgba(255,255,255,0.13)',
  scrim: 'rgba(8,8,10,0.62)',
  discOutline: 'rgba(255,255,255,0.35)',
  discRim: 'rgba(255,255,255,0.05)',
  coverRing: 'rgba(255,255,255,0.22)',
  playGlow: 'rgba(255,255,255,0.3)',
} as const;

export type TileColors = {
  base: string;
  halo: string;
  text: string;
  outline: string;
  /** Background of the main button, whose text is white. */
  button: string;
};

const darkInk = { text: colors.night, outline: 'rgba(20,21,24,0.6)', button: colors.night };
const lightInk = { text: colors.white, outline: colors.outline, button: colors.night };

export const tiles = {
  green: { base: '#86C70B', halo: '#C4F04A', ...darkInk },
  orange: { base: '#FF7A45', halo: '#FFB797', ...darkInk },
  blue: { base: '#3E5FDC', halo: '#2B2FA6', ...lightInk },
  pink: { base: '#F48FC4', halo: '#FFC9E4', ...darkInk },
  yellow: { base: '#F0E04A', halo: '#FFF8B0', ...darkInk },
  turquoise: { base: '#35C2B4', halo: '#A5F0E6', ...darkInk },
} as const satisfies Record<string, TileColors>;

/** For all the tracks, and for those that have no genre, no artist or no album. */
export const neutralTile: TileColors = {
  base: colors.bar,
  halo: '#37383D',
  ...lightInk,
  button: colors.softButton,
};

/** A spot of light. The center is a part of the screen, the radii are in points. */
export type Halo = {
  color: string;
  opacity: number;
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
};

/** The color of the category lights the player from the right, and more softly from the left. */
export function playerBackdrop(color: string): readonly Halo[] {
  return [
    { color: '#9A9CA3', opacity: 0.3, centerX: 0.3, centerY: 0, radiusX: 260, radiusY: 120 },
    { color, opacity: 0.26, centerX: -0.1, centerY: 0.5, radiusX: 130, radiusY: 360 },
    { color, opacity: 0.4, centerX: 1.18, centerY: 0.24, radiusX: 130, radiusY: 420 },
    { color: colors.shadow, opacity: 0.9, centerX: 0.5, centerY: 0.32, radiusX: 215, radiusY: 215 },
  ];
}

/**
 * The last halo is drawn on top. The dark one sits behind the main number or the dial. The colored
 * ones are centered outside the screen: gray text stays readable (4.5:1) up to the side margins.
 */
export const backdrops = {
  library: [
    { color: '#96B21E', opacity: 0.42, centerX: -0.12, centerY: 0.44, radiusX: 170, radiusY: 260 },
    { color: '#3A7A80', opacity: 0.55, centerX: -0.14, centerY: 0.06, radiusX: 190, radiusY: 260 },
    {
      color: colors.shadow,
      opacity: 0.92,
      centerX: 0.52,
      centerY: 0.36,
      radiusX: 210,
      radiusY: 190,
    },
  ],
  player: playerBackdrop(colors.noCategory),
  collection: [
    { color: '#3A7A80', opacity: 0.5, centerX: 1.14, centerY: 0.62, radiusX: 190, radiusY: 260 },
  ],
  form: [
    { color: '#3A7A80', opacity: 0.5, centerX: -0.14, centerY: 0.04, radiusX: 200, radiusY: 260 },
    { color: '#9A9CA3', opacity: 0.3, centerX: 1.18, centerY: 0.7, radiusX: 130, radiusY: 300 },
  ],
  catalog: [
    { color: '#3A7A80', opacity: 0.55, centerX: 1.12, centerY: -0.1, radiusX: 240, radiusY: 200 },
    {
      color: tiles.blue.base,
      opacity: 0.34,
      centerX: -0.06,
      centerY: 0.76,
      radiusX: 160,
      radiusY: 260,
    },
  ],
  settings: [
    {
      color: tiles.blue.base,
      opacity: 0.42,
      centerX: -0.06,
      centerY: 0.3,
      radiusX: 170,
      radiusY: 260,
    },
    {
      color: tiles.yellow.base,
      opacity: 0.3,
      centerX: 1.23,
      centerY: 0.22,
      radiusX: 170,
      radiusY: 300,
    },
    {
      color: colors.shadow,
      opacity: 0.9,
      centerX: 0.5,
      centerY: 0.25,
      radiusX: 210,
      radiusY: 180,
    },
  ],
  importReport: [
    {
      color: tiles.orange.base,
      opacity: 0.3,
      centerX: 1,
      centerY: 0.7,
      radiusX: 200,
      radiusY: 260,
    },
    {
      color: tiles.green.base,
      opacity: 0.36,
      centerX: -0.2,
      centerY: -0.15,
      radiusX: 200,
      radiusY: 220,
    },
  ],
} as const satisfies Record<string, readonly Halo[]>;

export const fonts = {
  text: 'Geist_400Regular',
  /** Digits only: see assets/fonts/README.md. */
  dots: 'DotoRound-ExtraBold',
} as const;

export const textStyles = {
  collectionTitle: { fontFamily: fonts.text, fontSize: 46, lineHeight: 50, letterSpacing: -2.07 },
  longCollectionTitle: {
    fontFamily: fonts.text,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -1.05,
  },
  albumTitle: { fontFamily: fonts.text, fontSize: 24, lineHeight: 29, letterSpacing: -0.72 },
  tileCount: { fontFamily: fonts.text, fontSize: 32, lineHeight: 34, letterSpacing: -1.28 },
  screenTitle: { fontFamily: fonts.text, fontSize: 26, lineHeight: 32, letterSpacing: -0.78 },
  trackTitle: { fontFamily: fonts.text, fontSize: 27, lineHeight: 33, letterSpacing: -0.95 },
  sectionTitle: { fontFamily: fonts.text, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  choice: { fontFamily: fonts.text, fontSize: 21, lineHeight: 26, letterSpacing: -0.63 },
  rowTitle: { fontFamily: fonts.text, fontSize: 17, lineHeight: 23, letterSpacing: -0.17 },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 21, letterSpacing: -0.16 },
  label: { fontFamily: fonts.text, fontSize: 15, lineHeight: 20, letterSpacing: -0.15 },
  secondary: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, letterSpacing: -0.14 },
  /** The same, where there is little room: on a tile, and in the bottom bar. */
  tightSecondary: { fontFamily: fonts.text, fontSize: 14, lineHeight: 18, letterSpacing: -0.14 },
} as const;

export const spacing = {
  screen: 16,
  tileGap: 8,
} as const;

export const radii = { tile: 30, bar: 36, header: 40 } as const;

export const MIN_TOUCH_SIZE = 48;
