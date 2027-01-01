import { useServices } from '@/services/ServicesContext';
import { STRINGS, speakPosition } from '@/strings';
import { CircularDial, LinearDial } from '@/ui/Dial';

import { usePlayedTime } from './usePlayback';

const ACCESSIBLE_STEP_MS = 5000;

export function PlaybackLinearDial({ width }: { width: number }) {
  const { fraction, positionMs, durationMs } = usePlayedTime();
  return (
    <LinearDial
      fraction={fraction}
      width={width}
      label={`${STRINGS.player.position} : ${speakPosition(positionMs, durationMs)}`}
    />
  );
}

export function PlaybackCircularDial({ size }: { size: number }) {
  const { playback } = useServices();
  const { fraction, positionMs, durationMs } = usePlayedTime();

  const step = (direction: -1 | 1) => {
    const target = positionMs + direction * ACCESSIBLE_STEP_MS;
    playback.seekTo(Math.min(durationMs, Math.max(0, target)));
  };

  return (
    <CircularDial
      fraction={fraction}
      size={size}
      label={STRINGS.player.position}
      valueText={speakPosition(positionMs, durationMs)}
      onSeek={(target) => playback.seekTo(target * durationMs)}
      onStep={step}
    />
  );
}
