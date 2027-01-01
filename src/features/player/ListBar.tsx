import type { ReactElement } from 'react';

import { TabRow, type Tab } from '@/features/navigation/TabRow';
import { BottomBar } from '@/ui/BottomBar';

import { MiniPlayer } from './MiniPlayer';
import { useCurrentTrack } from './usePlayback';

type ListBarProps = {
  /** False while the current track already shows at the top of the screen. */
  isPlayerShown?: boolean;
  /** The tab that the screen belongs to. Without it, the screen has no tabs: it is a task to end. */
  tab?: Tab;
  /** Main button of the screen. */
  action?: ReactElement;
  /** Space to leave at the end of the list. */
  onHeightChange: (height: number) => void;
};

/** Bottom bar of every screen, except the player and the forms. */
export function ListBar({ isPlayerShown = true, tab, action, onHeightChange }: ListBarProps) {
  const hasCurrentTrack = useCurrentTrack() !== null;
  return (
    <BottomBar onHeightChange={onHeightChange}>
      {isPlayerShown && hasCurrentTrack && <MiniPlayer />}
      {action}
      {tab && <TabRow tab={tab} />}
    </BottomBar>
  );
}
