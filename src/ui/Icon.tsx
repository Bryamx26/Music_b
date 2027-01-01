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
  plus: { box: 16, stroked: 'M8 2v12M2 8h12' },
  chevronDown: { box: 18, stroked: 'M3 6.5l6 6 6-6' },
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
