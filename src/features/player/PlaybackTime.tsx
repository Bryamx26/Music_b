import { formatClock } from '@/domain/time';
import { speakDuration } from '@/strings';
import { DotNumber } from '@/ui/DotNumber';

import { usePlayedTime } from './usePlayback';

const LONGEST_FULL_SIZE_TIME = '59:59'.length;
const SIZE_FROM_ONE_HOUR = 84;

export function PlaybackTime({ size }: { size: number }) {
  const { positionMs } = usePlayedTime();
  const time = formatClock(positionMs);
  return (
    <DotNumber
      value={time}
      size={time.length > LONGEST_FULL_SIZE_TIME ? SIZE_FROM_ONE_HOUR : size}
      label={speakDuration(positionMs)}
    />
  );
}
