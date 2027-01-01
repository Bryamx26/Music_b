import { memo, useMemo, useRef, useState } from 'react';
import {
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type ViewProps,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import {
  CIRCULAR_DIAL_SIZE,
  RING_DIAL_SIZE,
  circularDialPaths,
  followDrag,
  fractionAtPoint,
  isOnDialRing,
  linearDialPaths,
  ringDialPaths,
} from '../domain/dial';
import { colors } from './theme';

const LINEAR_HEIGHT = 46;
const RING_DISC_RADIUS = 14;

type LinearDialProps = {
  /** From 0 to 1, or `null` when the dial is off. */
  fraction: number | null;
  width: number;
  /** Omitted when the dial only decorates a value already written next to it. */
  label?: string;
};

/** Straight dial: shows a position, cannot be touched. */
export const LinearDial = memo(function LinearDial({ fraction, width, label }: LinearDialProps) {
  const paths = useMemo(() => linearDialPaths(fraction, width, LINEAR_HEIGHT), [fraction, width]);
  return (
    <View accessible={label !== undefined} accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={width} height={LINEAR_HEIGHT}>
        <Path d={paths.passed} stroke={colors.white} strokeOpacity={0.8} strokeWidth={1.4} />
        <Path d={paths.remaining} stroke={colors.white} strokeOpacity={0.34} strokeWidth={1.4} />
        <Path d={paths.needle} stroke={colors.needle} strokeWidth={3} strokeLinecap="round" />
      </Svg>
    </View>
  );
});

type CircularDialProps = {
  /** From 0 to 1. */
  fraction: number;
  size: number;
  label: string;
  /** What a screen reader says for the current position. */
  valueText: string;
  /** Called once, when the finger leaves the dial. */
  onSeek: (fraction: number) => void;
  /** One step backwards or forwards, asked by a screen reader. */
  onStep: (direction: -1 | 1) => void;
};

/** Round dial: turn a finger around it to move the needle. */
export function CircularDial(props: CircularDialProps) {
  const { fraction, size, label, valueText, onSeek, onStep } = props;
  const { draggedFraction, responders } = useRingDrag(size, onSeek);
  const shownFraction = draggedFraction ?? fraction;
  const paths = useMemo(() => circularDialPaths(shownFraction), [shownFraction]);

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: valueText }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) =>
        onStep(nativeEvent.actionName === 'increment' ? 1 : -1)
      }
      {...responders}
    >
      <Svg
        width={size}
        height={size}
        viewBox={`0 0 ${CIRCULAR_DIAL_SIZE} ${CIRCULAR_DIAL_SIZE}`}
        pointerEvents="none"
      >
        <Path
          d={paths.remaining}
          stroke={colors.white}
          strokeOpacity={0.36}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        <Path d={paths.passed} stroke={colors.white} strokeWidth={1.8} strokeLinecap="round" />
        <Path d={paths.needle} stroke={colors.needle} strokeWidth={3.4} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

function useRingDrag(size: number, onSeek: (fraction: number) => void) {
  const [draggedFraction, setDraggedFraction] = useState<number | null>(null);
  // The release event may come before React has drawn the last move.
  const latestFraction = useRef(0);

  const moveTo = (fraction: number) => {
    latestFraction.current = fraction;
    setDraggedFraction(fraction);
  };

  const responders: ViewProps = {
    onStartShouldSetResponder: (event) => isOnDialRing(touchPoint(event), size),
    onResponderTerminationRequest: () => false,
    onResponderGrant: (event) => moveTo(fractionAtPoint(touchPoint(event), size)),
    onResponderMove: (event) =>
      moveTo(followDrag(latestFraction.current, fractionAtPoint(touchPoint(event), size))),
    onResponderRelease: () => {
      onSeek(latestFraction.current);
      setDraggedFraction(null);
    },
    onResponderTerminate: () => setDraggedFraction(null),
  };
  return { draggedFraction, responders };
}

function touchPoint({ nativeEvent }: GestureResponderEvent) {
  return { x: nativeEvent.locationX, y: nativeEvent.locationY };
}

type RingDialProps = {
  /** From 0 to 1, or `null` when the ring is off. */
  fraction: number | null;
  /** Color of the disc in the middle, when there is one. */
  color?: string;
  size?: number;
};

/** Small ring, around a disc or a sign. Decorative: what it measures is written next to it. */
export const RingDial = memo(function RingDial(props: RingDialProps) {
  const { fraction, color, size = RING_DIAL_SIZE } = props;
  const paths = useMemo(() => ringDialPaths(fraction), [fraction]);
  const center = RING_DIAL_SIZE / 2;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${RING_DIAL_SIZE} ${RING_DIAL_SIZE}`}
      accessible={false}
    >
      {color && <Circle cx={center} cy={center} r={RING_DISC_RADIUS} fill={color} />}
      <Path d={paths.remaining} stroke={colors.white} strokeOpacity={0.35} strokeWidth={1.4} />
      <Path d={paths.passed} stroke={colors.needle} strokeWidth={1.8} />
    </Svg>
  );
});
