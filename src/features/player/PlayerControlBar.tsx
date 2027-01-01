import { StyleSheet, View } from 'react-native';

import type { RepeatMode } from '@/domain/playOrder';
import { useServices } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { IconButton } from '@/ui/Button';
import type { IconName } from '@/ui/Icon';
import { colors } from '@/ui/theme';

import { PlaybackButtons } from './PlaybackControls';
import { CONTROL_BAR_HEIGHT } from './playerLayout';
import { usePlayback } from './usePlayback';

type Sizes = { play: number; skip: number; option: number; padding: number };

/** Large, for walking and sport. The smaller ones are for narrow screens, where five would not fit. */
const SIZES: readonly [Sizes, ...Sizes[]] = [
  { play: 72, skip: 48, option: 48, padding: 8 },
  { play: 88, skip: 60, option: 48, padding: 8 },
  { play: 88, skip: 60, option: 52, padding: 14 },
];

const OPTION_ICON_SIZE = 23;

const REPEAT_ICONS: Record<RepeatMode, IconName> = {
  off: 'repeat',
  all: 'repeat',
  one: 'repeatOne',
};

export function PlayerControlBar({ width }: { width: number }) {
  const { playback } = useServices();
  const { isShuffled, repeat } = usePlayback((state) => state.mode);
  const { play, skip, option, padding } = largestSizesIn(width);

  return (
    <View style={[styles.bar, { width, paddingHorizontal: padding }]}>
      <IconButton
        icon="shuffle"
        label={STRINGS.player.shuffle}
        size={option}
        iconSize={OPTION_ICON_SIZE}
        variant={isShuffled ? 'on' : 'plain'}
        isChecked={isShuffled}
        onPress={playback.toggleShuffle}
      />
      <PlaybackButtons playSize={play} skipSize={skip} />
      <IconButton
        icon={REPEAT_ICONS[repeat]}
        label={STRINGS.player.repeat[repeat]}
        size={option}
        iconSize={OPTION_ICON_SIZE}
        variant={repeat === 'off' ? 'plain' : 'on'}
        onPress={playback.changeRepeat}
      />
    </View>
  );
}

function largestSizesIn(width: number): Sizes {
  return SIZES.reduce((largest, sizes) => (widthOf(sizes) <= width ? sizes : largest));
}

function widthOf({ play, skip, option, padding }: Sizes): number {
  return play + 2 * (skip + option + padding);
}

const styles = StyleSheet.create({
  bar: {
    height: CONTROL_BAR_HEIGHT,
    borderRadius: CONTROL_BAR_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.controlBar,
  },
});
