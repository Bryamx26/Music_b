import type { Category, CategoryChoice, CategoryDraft } from './category';
import type {
  Collection,
  CollectionDetails,
  CollectionSummary,
  Page,
  Section,
  TrackList,
} from './collection';
import type { PickedFile } from './importReport';
import type { FileInspection } from './importLimits';
import type { PlaybackState, QueueTrack } from './playback';
import type { PlayMode } from './playOrder';
import type { ArtworkExtension, Folder } from './storage';
import type {
  KnownTrack,
  NewTrack,
  Track,
  TrackDetails,
  TrackFiles,
  TrackFilesRow,
  TrackTags,
} from './track';

/** Interfaces of everything that lives outside the app. `src/data` and `src/adapters` implement them. */

export type Unsubscribe = () => void;

/**
 * What the screens show. Each reading takes a fixed number of queries, whatever the size of the
 * library: the number of tiles or of tracks does not count.
 */
export interface LibraryReader {
  countTracks(): number;
  /** Categories by age, the others by name, and at the end the tracks that have none. */
  listSection(section: Section): CollectionSummary[];
  /** `null` once it has lost its last track, or once the category is deleted. */
  findCollection(collection: Collection): CollectionDetails | null;
  /** By title, except an album, which follows its track numbers. */
  listTracks(list: TrackList, page?: Page): Track[];
  findTrack(trackId: number): (Track & TrackTags) | null;
  findCategory(categoryId: number): Category | null;
  /** All the categories, and whether they hold these tracks. */
  listCategories(trackIds: readonly number[]): CategoryChoice[];
}

/** Changes of the tracks. Each one is done entirely, or not at all. */
export interface TrackRepository {
  /** All tracks, by title. */
  listAll(): Track[];
  listFiles(): TrackFilesRow[];
  findByHash(contentHash: string): KnownTrack | null;
  /** Returns the id of the track. */
  insert(track: NewTrack): number;
  /** Changes this track only: the others keep their artist, their album and their genre. */
  correct(trackId: number, tags: TrackTags): void;
  /** Takes the track out of the library, and returns the files that it leaves behind. */
  remove(trackId: number): TrackFiles | null;
  /** Gives its files back to a track marked as missing. Its tags and categories stay as they were. */
  revive(trackId: number, files: TrackFiles): void;
  setMissing(trackIds: readonly number[], isMissing: boolean): void;
  /** Called after each change of the library. */
  subscribe(listener: () => void): Unsubscribe;
}

/** Changes of the categories. None of them touches the tracks themselves. */
export interface CategoryRepository {
  /** Whatever the case and the accents. */
  findByName(name: string): Category | null;
  /** Returns the id of the category. */
  insert(category: CategoryDraft, createdAt: number): number;
  update(categoryId: number, category: CategoryDraft): void;
  remove(categoryId: number): void;
  /** The tracks that it already holds stay as they are. */
  addTracks(categoryId: number, trackIds: readonly number[], addedAt: number): void;
  removeTracks(categoryId: number, trackIds: readonly number[]): void;
  removeAllTracks(categoryId: number): void;
  /** Called after each change. */
  subscribe(listener: () => void): Unsubscribe;
}

/** Each reading falls back to the default value when nothing valid is stored. */
export interface SettingRepository {
  maxFileBytes(): number;
  saveMaxFileBytes(maxFileBytes: number): void;
  playMode(): PlayMode;
  savePlayMode(mode: PlayMode): void;
}

/** Files of the app. Paths are relative to its document folder; URIs are absolute. */
export interface FileStore {
  prepareFolders(): void;
  freeBytes(): number;
  /** Looks at a file without copying it. */
  inspect(uri: string): Promise<FileInspection>;
  /** Returns the path of the copy, in `tmp/`. */
  copyToTmp(sourceUri: string): Promise<string>;
  /** MD5 of the content. */
  hash(path: string): Promise<string>;
  /** Replaces the destination when it exists. */
  move(fromPath: string, toPath: string): Promise<void>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  /** Does nothing when the file is already gone. */
  remove(path: string): void;
  exists(path: string): boolean;
  listPaths(folder: Folder): string[];
  toUri(path: string): string;
}

export type Artwork = {
  bytes: Uint8Array;
  extension: ArtworkExtension;
};

export type AudioMetadata = Omit<TrackDetails, 'title'> & {
  title: string | null;
  artwork: Artwork | null;
  /** How the sound is compressed, in lower case: "mp3", "aac", "alac"… */
  codec: string | null;
};

export interface MetadataReader {
  /** Returns `null` when the file holds no readable audio. */
  read(uri: string): Promise<AudioMetadata | null>;
}

export interface FilePicker {
  /** Returns an empty list when the user gives up. */
  pickAudioFiles(): Promise<PickedFile[]>;
}

export type PlaybackListener = {
  onStateChange(state: PlaybackState): void;
  /** The track could not be read and has left the queue. */
  onTrackSkipped(track: QueueTrack): void;
};

export interface AudioPlayer {
  /** Replaces the queue and starts playing. */
  load(queue: readonly QueueTrack[], startIndex: number): void;
  play(): void;
  pause(): void;
  next(): void;
  /** Starts the track again once it has been played for a few seconds. */
  previous(): void;
  seekTo(positionMs: number): void;
  /** For this queue and the next ones. Never interrupts the current track. */
  setMode(mode: PlayMode): void;
  /**
   * The next track takes the place of the current one. Any other one leaves the queue unnoticed.
   * Without any track left, the player stops.
   */
  removeTrack(trackId: number): void;
  /** Changes what is written about a track of the queue, without touching the sound. */
  updateTrack(track: QueueTrack): void;
  subscribe(listener: PlaybackListener): Unsubscribe;
}

export interface Clock {
  /** Milliseconds since 1970. */
  now(): number;
}
