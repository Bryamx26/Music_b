export type ClockTime = {
  hours: number;
  minutes: number;
  seconds: number;
};

const MS_PER_SECOND = 1000;

export function toClockTime(durationMs: number): ClockTime {
  const totalSeconds = Math.floor(Math.max(0, durationMs) / MS_PER_SECOND);
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

/** "3:58", or "1:02:07" from one hour. */
export function formatClock(durationMs: number): string {
  const { hours, minutes, seconds } = toClockTime(durationMs);
  const padded = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${hours}:${padded(minutes)}:${padded(seconds)}`
    : `${minutes}:${padded(seconds)}`;
}
