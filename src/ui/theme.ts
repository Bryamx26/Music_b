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
  outline: 'rgba(255,255,255,0.45)',
  separator: 'rgba(255,255,255,0.16)',
  panel: 'rgba(14,14,16,0.5)',
  darkButton: 'rgba(16,16,18,0.55)',
  controlBar: 'rgba(14,14,16,0.62)',
  pressed: 'rgba(8,8,10,0.35)',
  discOutline: 'rgba(255,255,255,0.35)',
  discRim: 'rgba(255,255,255,0.05)',
  playGlow: 'rgba(255,255,255,0.3)',
} as const;

export type Tile = { base: string; halo: string; text: string };

export const tiles = {
  green: { base: '#86C70B', halo: '#C4F04A', text: colors.night },
  orange: { base: '#FF7A45', halo: '#FFB797', text: colors.night },
  blue: { base: '#3E5FDC', halo: '#2B2FA6', text: colors.white },
  pink: { base: '#F48FC4', halo: '#FFC9E4', text: colors.night },
  yellow: { base: '#F0E04A', halo: '#FFF8B0', text: colors.night },
  turquoise: { base: '#35C2B4', halo: '#A5F0E6', text: colors.night },
} as const satisfies Record<string, Tile>;

/** A spot of light. The center is a part of the screen, the radii are in points. */
export type Halo = {
  color: string;
  opacity: number;
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
};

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
  /** Gray halos: a track played outside any category has no color of its own. */
  player: [
    { color: '#9A9CA3', opacity: 0.3, centerX: 0.3, centerY: 0, radiusX: 260, radiusY: 120 },
    { color: '#9A9CA3', opacity: 0.34, centerX: -0.1, centerY: 0.5, radiusX: 130, radiusY: 360 },
    { color: '#C9CBD1', opacity: 0.4, centerX: 1.18, centerY: 0.24, radiusX: 130, radiusY: 420 },
    { color: colors.shadow, opacity: 0.9, centerX: 0.5, centerY: 0.32, radiusX: 215, radiusY: 215 },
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
  screenTitle: { fontFamily: fonts.text, fontSize: 26, lineHeight: 32, letterSpacing: -0.78 },
  trackTitle: { fontFamily: fonts.text, fontSize: 27, lineHeight: 33, letterSpacing: -0.95 },
  sectionTitle: { fontFamily: fonts.text, fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
  choice: { fontFamily: fonts.text, fontSize: 21, lineHeight: 26, letterSpacing: -0.63 },
  body: { fontFamily: fonts.text, fontSize: 16, lineHeight: 21, letterSpacing: -0.16 },
  secondary: { fontFamily: fonts.text, fontSize: 14, lineHeight: 20, letterSpacing: -0.14 },
} as const;

export const spacing = {
  screen: 16,
  tileGap: 8,
} as const;

export const radii = { tile: 30 } as const;

export const MIN_TOUCH_SIZE = 48;
