import type { ReactElement } from 'react';

import { BottomBar } from '@/ui/BottomBar';

import { MiniPlayer } from './MiniPlayer';
import { useCurrentTrack } from './usePlayback';

type ListBarProps = {
  /** False while the current track already shows at the top of the screen. */
  isPlayerShown?: boolean;
  /** Main button of the screen. */
  action?: ReactElement;
  /** Space to leave at the end of the list. */
  onHeightChange: (height: number) => void;
};

/** Bottom bar of every screen with a list. The tabs will be one more row. */
export function ListBar({ isPlayerShown = true, action, onHeightChange }: ListBarProps) {
  const hasCurrentTrack = useCurrentTrack() !== null;
  return (
    <BottomBar onHeightChange={onHeightChange}>
      {isPlayerShown && hasCurrentTrack && <MiniPlayer />}
      {action}
    </BottomBar>
  );
}
