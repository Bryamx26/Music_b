import type { FileStore, LibraryReader, TrackRepository } from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import { cleanTag } from '../domain/text';
import type { TrackFiles, TrackTags } from '../domain/track';
import type { PlaybackController } from './playbackController';

/** What the user has typed in each field. */
export type TypedTags = Record<keyof TrackTags, string>;

export type TrackEditor = {
  /** Except the title, a field left empty means that the track has none. */
  correct(trackId: number, typedTags: TypedTags): Result<void, 'EMPTY_TITLE'>;
  /** Erases the files of the track too. The file that it was imported from is not in the app. */
  remove(trackId: number): void;
};

export type TrackEditorDependencies = {
  library: LibraryReader;
  tracks: TrackRepository;
  files: FileStore;
  playback: PlaybackController;
};

export function createTrackEditor(dependencies: TrackEditorDependencies): TrackEditor {
  const { library, tracks, files, playback } = dependencies;

  function erase({ filePath, artworkPath }: TrackFiles) {
    try {
      files.remove(filePath);
      if (artworkPath) files.remove(artworkPath);
    } catch {
      // Without a row, a file that is left is erased when the app starts: `reconcileLibrary`.
    }
  }

  return {
    correct(trackId, typedTags) {
      const title = cleanTag(typedTags.title);
      if (title === null) return fail('EMPTY_TITLE');

      tracks.correct(trackId, {
        title,
        artist: cleanTag(typedTags.artist),
        album: cleanTag(typedTags.album),
        genre: cleanTag(typedTags.genre),
      });
      const corrected = library.findTrack(trackId);
      if (corrected) playback.updateTrack(corrected);
      return ok(undefined);
    },

    /** The row goes first. The other way round, a cut would leave a track that has no file. */
    remove(trackId) {
      const trackFiles = tracks.remove(trackId);
      playback.removeTrack(trackId);
      if (trackFiles) erase(trackFiles);
    },
  };
}
