import type { TrackList } from '../domain/collection';
import type { Random } from '../domain/playOrder';
import type { LibraryReader } from '../domain/ports';
import type { PlaybackController } from './playbackController';

/** Starts a whole list of the library. The screens may only know its first tracks. */
export type ListLauncher = {
  /** From its first track, in its order. */
  play(list: TrackList): void;
  playShuffled(list: TrackList): void;
  /** From one of its tracks. The shuffle stays as it is. */
  playFrom(list: TrackList, firstTrackId: number): void;
};

export function createListLauncher(
  library: LibraryReader,
  playback: PlaybackController,
  random: Random = Math.random,
): ListLauncher {
  function start(
    list: TrackList,
    chooseFirst: (trackIds: readonly number[]) => number | undefined,
  ) {
    const tracks = library.listTracks(list).filter(({ isMissing }) => !isMissing);
    const firstTrackId = chooseFirst(tracks.map(({ id }) => id));
    if (firstTrackId === undefined) return;
    playback.playList(tracks, firstTrackId, list.type === 'category' ? list.id : null);
  }

  return {
    play(list) {
      playback.setShuffled(false);
      start(list, ([firstId]) => firstId);
    },
    playShuffled(list) {
      playback.setShuffled(true);
      start(list, (trackIds) => trackIds[Math.floor(random() * trackIds.length)]);
    },
    playFrom: (list, firstTrackId) => start(list, () => firstTrackId),
  };
}
