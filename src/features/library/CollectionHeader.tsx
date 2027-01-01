import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { HEADER_TICK_COUNT, type CollectionDetails } from '@/domain/collection';
import { trackTicksPath } from '@/domain/dial';
import { useScreenMoves } from '@/features/navigation/useScreenMoves';
import { useServices } from '@/services/ServicesContext';
import { STRINGS, collectionName, formatTotalDuration, speakDuration } from '@/strings';
import { IconButton } from '@/ui/Button';
import { DotNumber } from '@/ui/DotNumber';
import { Fade } from '@/ui/Fade';
import { Icon } from '@/ui/Icon';
import { colors, radii, spacing, textStyles, type TileColors } from '@/ui/theme';
import { tileColorsOf } from '@/ui/tileColors';
import { TileLight, type Glow } from '@/ui/TileLight';
import { useFocusOutline } from '@/ui/useFocusOutline';

const TICK_ROW = { height: 44, tickCount: HEADER_TICK_COUNT, strokeWidth: 2 };
const LAUNCH_SIZE = 58;
/** The shade ends a little under the bar, where nobody sees its edge. */
const STATUS_SHADE_RATIO = 2;
const LONGEST_SHORT_NAME = 9;
/** With less room than that next to the number, the name takes the whole width above it. */
const NAME_WIDTH = 150;
/** The name is already larger than any other text: it does not need to double too. */
const LARGEST_NAME_SCALE = 1.3;
const LONGEST_LARGE_COUNT = 99;

const SHADED_CORNER: Glow = {
  color: colors.night,
  opacity: 0.38,
  centerX: 0,
  centerY: 0,
  radiusX: 90,
  radiusY: 46,
};

type CollectionHeaderProps = PropsWithChildren<{ details: CollectionDetails }>;

/** Top of the screen of any set of tracks, in the color of its tile. The children are its actions. */
export function CollectionHeader({ details, children }: CollectionHeaderProps) {
  const { goBack } = useScreenMoves();
  const insets = useSafeAreaInsets();
  const tile = tileColorsOf(details);
  return (
    <View style={[styles.header, { backgroundColor: tile.base, paddingTop: insets.top + 12 }]}>
      <TileLight glows={[haloOf(tile), SHADED_CORNER]} />
      {/* Behind the clock and the icons of Android, which are white. */}
      <View style={[styles.statusBar, { height: insets.top * STATUS_SHADE_RATIO }]}>
        <Fade color={colors.night} from={0.55} to={0} />
      </View>
      <View style={styles.topBar}>
        <IconButton
          icon="back"
          iconSize={18}
          label={STRINGS.back}
          variant="outlined"
          tile={tile}
          onPress={goBack}
        />
        <View style={styles.actions}>{children}</View>
      </View>
      <Summary details={details} tile={tile} />
      {details.trackCount > 0 && (
        <>
          <DurationTicks durationsMs={details.durationsMs} color={tile.text} />
          <LaunchButtons details={details} tile={tile} />
        </>
      )}
    </View>
  );
}

type PartProps = { details: CollectionDetails; tile: TileColors };

function Summary({ details, tile }: PartProps) {
  const { fontScale } = useWindowDimensions();
  const { trackCount, totalDurationMs, artist } = details;
  const name = collectionName(details);
  const color = { color: tile.text };
  const unit = STRINGS.library.trackCountLabel(trackCount);
  return (
    <View style={styles.summary}>
      <View style={[styles.names, { flexBasis: NAME_WIDTH * fontScale }]}>
        <Text
          accessibilityRole="header"
          numberOfLines={3}
          maxFontSizeMultiplier={LARGEST_NAME_SCALE}
          style={[name.length > LONGEST_SHORT_NAME ? styles.longName : styles.name, color]}
        >
          {name}
        </Text>
        {artist && <Text style={[styles.detail, color]}>{artist}</Text>}
        <Text
          style={[styles.detail, color]}
          accessibilityLabel={
            trackCount > 0
              ? `${trackCount} ${unit}, ${speakDuration(totalDurationMs)}`
              : STRINGS.library.noTrack
          }
        >
          {trackCount > 0
            ? `${unit}, ${formatTotalDuration(totalDurationMs)}`
            : STRINGS.library.noTrack}
        </Text>
      </View>
      {trackCount > 0 && (
        <View style={styles.count} importantForAccessibility="no-hide-descendants">
          <DotNumber
            value={String(trackCount)}
            size={trackCount > LONGEST_LARGE_COUNT ? 84 : 104}
            color={tile.text}
          />
        </View>
      )}
    </View>
  );
}

function DurationTicks({ durationsMs, color }: { durationsMs: readonly number[]; color: string }) {
  const { width: screenWidth } = useWindowDimensions();
  const width = screenWidth - 2 * spacing.screen;
  return (
    <Svg width={width} height={TICK_ROW.height} accessible={false}>
      <Path
        d={trackTicksPath(durationsMs, { ...TICK_ROW, width })}
        stroke={color}
        strokeWidth={TICK_ROW.strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function LaunchButtons({ details: { collection, playableCount }, tile }: PartProps) {
  const { launcher } = useServices();
  const focus = useFocusOutline();
  const isDisabled = playableCount === 0;
  return (
    <View style={styles.launch}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={() => launcher.play(collection)}
        {...focus.handlers}
        style={({ pressed }) => [
          styles.play,
          { backgroundColor: tile.button },
          pressed && styles.pressed,
          isDisabled && styles.disabled,
          focus.style,
        ]}
      >
        <Text style={styles.playLabel}>{STRINGS.collection.play[collection.type]}</Text>
        <View style={styles.playIcon}>
          <Icon name="play" size={20} color={colors.night} />
        </View>
      </Pressable>
      <IconButton
        icon="shuffle"
        size={LAUNCH_SIZE}
        iconSize={23}
        label={STRINGS.collection.playShuffled}
        variant="outlined"
        tile={tile}
        disabled={isDisabled}
        onPress={() => launcher.playShuffled(collection)}
      />
    </View>
  );
}

function haloOf({ halo }: TileColors): Glow {
  return { color: halo, opacity: 1, centerX: 74, centerY: 62, radiusX: 49, radiusY: 42 };
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.screen,
    paddingBottom: 18,
    marginBottom: 10,
    borderBottomLeftRadius: radii.header,
    borderBottomRightRadius: radii.header,
    overflow: 'hidden',
    gap: 18,
  },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    columnGap: 12,
    rowGap: 14,
  },
  names: { flexGrow: 1, flexShrink: 1 },
  name: textStyles.collectionTitle,
  longName: textStyles.longCollectionTitle,
  detail: textStyles.body,
  count: { marginLeft: 'auto', paddingBottom: 2 },
  launch: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  play: {
    flex: 1,
    minHeight: LAUNCH_SIZE,
    paddingLeft: 24,
    paddingRight: 5,
    borderRadius: LAUNCH_SIZE / 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  playLabel: { ...textStyles.rowTitle, flexShrink: 1, color: colors.white, paddingVertical: 8 },
  playIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.34 },
});
