import { createPlaybackController } from '@/services/playbackController';
import { reconcileLibrary } from '@/services/reconciliationService';

import { createFakeAudioPlayer } from '../support/fakeAudioPlayer';
import { createTestLibrary, type TestLibrary } from '../support/testLibrary';

const TRACK_COUNT = 10_000;

/** Targets of docs/03-exigences.md. They are for the phone: a computer must be far below. */
const OPENING_LIMIT_MS = 1000;
const LAUNCH_LIMIT_MS = 500;

const elapsedMs = (work: () => void) => {
  const startedAt = performance.now();
  work();
  return performance.now() - startedAt;
};

describe('a library of 10,000 tracks', () => {
  let library: TestLibrary;

  beforeAll(async () => {
    library = createTestLibrary();
    library.database.transaction = (work) => work();
    library.database.execute('BEGIN');
    for (let index = 0; index < TRACK_COUNT; index += 1) {
      const contentHash = index.toString(16).padStart(32, '0');
      library.tracks.insert({
        title: `Morceau ${index}`,
        artist: `Artiste ${index % 800}`,
        album: `Album ${index % 1500}`,
        albumArtist: null,
        genre: 'Jazz',
        trackNumber: null,
        durationMs: 200_000,
        format: 'mp3',
        sizeBytes: 5_000_000,
        filePath: `music/${contentHash}.mp3`,
        artworkPath: null,
        contentHash,
        addedAt: index,
      });
      await library.files.write(`music/${contentHash}.mp3`, new Uint8Array(1));
    }
    library.database.execute('COMMIT');
  });
  afterAll(() => library.remove());

  it('is repaired and read in less than a second, without marking any track as missing', () => {
    let trackCount = 0;
    const openingMs = elapsedMs(() => {
      reconcileLibrary(library);
      trackCount = library.tracks.listAll().filter(({ isMissing }) => !isMissing).length;
    });

    expect(trackCount).toBe(TRACK_COUNT);
    expect(openingMs).toBeLessThan(OPENING_LIMIT_MS);
  });

  it('starts any track in less than half a second', () => {
    const playback = createPlaybackController(
      createFakeAudioPlayer(),
      library.files,
      library.settings,
    );
    const tracks = library.tracks.listAll();
    const launchMs = elapsedMs(() => playback.playList(tracks, tracks[7000]!.id));

    expect(playback.store.getState()).toMatchObject({ index: 7000, isPlaying: true });
    expect(launchMs).toBeLessThan(LAUNCH_LIMIT_MS);
  });
});
