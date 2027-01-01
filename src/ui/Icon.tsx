import Svg, { Path } from 'react-native-svg';

const ICON_PATHS = {
  play: { box: 28, filled: 'M9 4.5l14 9.5-14 9.5z' },
  pause: { box: 28, filled: 'M7 5h4.5v18H7zM16.5 5H21v18h-4.5z' },
  previous: {
    box: 26,
    filled:
      'M5.2 5a1.2 1.2 0 0 1 1.2 1.2v13.6a1.2 1.2 0 0 1-2.4 0V6.2A1.2 1.2 0 0 1 5.2 5zM21 6.2v13.6a1 1 0 0 1-1.6.8L10 13.8a1 1 0 0 1 0-1.6l9.4-6.8a1 1 0 0 1 1.6.8z',
  },
  next: {
    box: 26,
    filled:
      'M20.8 5a1.2 1.2 0 0 1 1.2 1.2v13.6a1.2 1.2 0 0 1-2.4 0V6.2A1.2 1.2 0 0 1 20.8 5zM5 6.2v13.6a1 1 0 0 0 1.6.8l9.4-6.8a1 1 0 0 0 0-1.6L6.6 5.4A1 1 0 0 0 5 6.2z',
  },
  shuffle: {
    box: 24,
    stroked: 'M3 7h3.5l9 10H21M3 17h3.5l2.5-2.8M13 9.8L15.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3',
  },
  repeat: {
    box: 24,
    stroked: 'M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3',
  },
  repeatOne: {
    box: 24,
    stroked:
      'M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3M11 10.4l1.5-.9v5',
  },
  plus: { box: 16, stroked: 'M8 2v12M2 8h12' },
  chevronDown: { box: 18, stroked: 'M3 6.5l6 6 6-6' },
  forward: { box: 18, stroked: 'M7 4l5 5-5 5' },
  download: { box: 18, stroked: 'M9 2v10M4.5 8L9 12.5 13.5 8M3 16h12' },
  back: { box: 18, stroked: 'M15 9H3M8 4L3 9l5 5' },
  close: { box: 18, stroked: 'M4 4l10 10M14 4L4 14' },
  check: { box: 20, stroked: 'M4 10.5l4.2 4.2L16 6' },
  search: { box: 20, stroked: 'M15 9A6 6 0 1 1 3 9a6 6 0 1 1 12 0zM13.5 13.5L18 18' },
  more: {
    box: 18,
    filled:
      'M1.4 9a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0zM7.4 9a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0zM13.4 9a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0z',
  },
  edit: {
    box: 20,
    stroked:
      'M3.5 16.5l.9-3.8 9-9a1.7 1.7 0 0 1 2.4 0l.5.5a1.7 1.7 0 0 1 0 2.4l-9 9zM12 5.1l2.9 2.9',
  },
  leave: { box: 20, stroked: 'M17.5 10a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0zM6.8 10h6.4' },
  delete: {
    box: 20,
    stroked:
      'M3.5 5.5h13M7.5 5.5V4a1.2 1.2 0 0 1 1.2-1.2h2.6A1.2 1.2 0 0 1 12.5 4v1.5M5 5.5l.8 10.2a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L15 5.5M8.4 9v4.6M11.6 9v4.6',
  },
} as const;

export type IconName = keyof typeof ICON_PATHS;

type IconProps = { name: IconName; size: number; color: string };

/** Decorative: the button around the icon carries the label. */
export function Icon({ name, size, color }: IconProps) {
  const icon = ICON_PATHS[name];
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${icon.box} ${icon.box}`} accessible={false}>
      {'filled' in icon ? (
        <Path d={icon.filled} fill={color} />
      ) : (
        <Path
          d={icon.stroked}
          stroke={color}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
    </Svg>
  );
}
