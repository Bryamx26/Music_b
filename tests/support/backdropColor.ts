import { colors, type Halo } from '@/ui/theme';

type Rgb = readonly [number, number, number];
type Size = { width: number; height: number };
type Point = { x: number; y: number };

/** Where src/ui/Backdrop.tsx makes a halo vanish, as a part of its radii. */
const HALO_END = 0.74;

/** "#RRGGBB" or "rgba(r,g,b,a)", put over an opaque color. */
export function over(background: Rgb, color: string): Rgb {
  const hex = /^#(..)(..)(..)$/.exec(color);
  if (hex) return hex.slice(1).map((part) => parseInt(part, 16)) as unknown as Rgb;
  const [red = 0, green = 0, blue = 0, alpha = 1] = color.match(/[\d.]+/g)!.map(Number);
  return mix(background, [red, green, blue], alpha);
}

/** Color of src/ui/Backdrop.tsx at a point of the screen, without drawing it. */
export function backdropColorAt(halos: readonly Halo[], { x, y }: Point, size: Size): Rgb {
  const fraction = y / size.height;
  const [top, middle, bottom] = [colors.smokeTop, colors.smokeMiddle, colors.smokeBottom].map(
    (color) => over([0, 0, 0], color),
  ) as [Rgb, Rgb, Rgb];
  const smoke =
    fraction < 0.5 ? mix(top, middle, fraction * 2) : mix(middle, bottom, fraction * 2 - 1);

  return halos.reduce<Rgb>((color, halo) => {
    const distance = Math.hypot(
      (x - halo.centerX * size.width) / halo.radiusX,
      (y - halo.centerY * size.height) / halo.radiusY,
    );
    const opacity = halo.opacity * Math.max(0, 1 - distance / HALO_END);
    return mix(color, over(color, halo.color), opacity);
  }, smoke);
}

/** WCAG 2 contrast ratio, from 1 to 21. */
export function contrast(first: Rgb, second: Rgb): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (light + 0.05) / (dark + 0.05);
}

function luminance(color: Rgb): number {
  const [red, green, blue] = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function mix(from: Rgb, to: Rgb, share: number): Rgb {
  return from.map((value, index) => value + (to[index]! - value) * share) as unknown as Rgb;
}
