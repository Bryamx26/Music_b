import type { AudioFormat } from '../domain/audioFormat';
import {
  MAX_COVER_BYTES,
  sourceIdOf,
  type CatalogAlbum,
  type CatalogAlbumDetails,
  type CatalogPage,
  type CatalogTrack,
} from '../domain/catalog';
import { cleanTag, titleFromFileName } from '../domain/text';
import { toLicenseUrl } from '../domain/webLinks';
import { LAST_PAGE, PAGE_SIZE, isAddressable } from './archiveAddresses';

/**
 * Reads the answers of Internet Archive, field by field. Anything can be missing, or have another
 * type than the expected one: what does not fit is left out, and nothing here ever throws.
 */

type Fields = Record<string, unknown>;

/** The identifiers that Internet Archive gives: safe in an address, and in the routes of the app. */
const IDENTIFIER = /^[A-Za-z0-9][\w.-]{0,199}$/;

const MD5 = /^[0-9a-f]{32}$/;

/** One file per track, in this order. */
const FORMATS: readonly AudioFormat[] = ['mp3', 'm4a', 'flac', 'wav'];
/** ALAC, in an M4A file. Android does not read it everywhere. */
const UNREADABLE_FORMAT = /lossless/i;

const COVER_NAME = /cover|front|folder/i;

export function isArchiveIdentifier(value: unknown): value is string {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

/** `null` when the answer is not one to a search. */
export function readSearchAnswer(answer: unknown, pageNumber: number): CatalogPage | null {
  const response = fieldsOf(fieldsOf(answer).response);
  const { numFound, docs } = response;
  if (typeof numFound !== 'number' || !Array.isArray(docs)) return null;
  return {
    total: Math.max(0, Math.floor(numFound)),
    albums: docs.map(readAlbum).filter((album) => album !== null),
    isLast: docs.length === 0 || pageNumber >= LAST_PAGE || pageNumber * PAGE_SIZE >= numFound,
  };
}

/** `null` for an album that is gone, without a free license, or without any track to download. */
export function readAlbumAnswer(answer: unknown, albumId: string): CatalogAlbumDetails | null {
  const { metadata, files } = fieldsOf(answer);
  const album = readAlbum({ ...fieldsOf(metadata), identifier: albumId });
  const fileList = listOf(files).map(fieldsOf);
  const tracks = readTracks(fileList, albumId);
  return album && tracks.length > 0
    ? { ...album, tracks, coverFileName: findCover(fileList) }
    : null;
}

function readAlbum(value: unknown): CatalogAlbum | null {
  const { identifier, title, creator, licenseurl, year, date } = fieldsOf(value);
  const licenseUrl = textsOf(licenseurl).map(toLicenseUrl).find(Boolean);
  if (!isArchiveIdentifier(identifier) || !licenseUrl) return null;
  return {
    id: identifier,
    title: textsOf(title)[0] ?? identifier,
    artist: textsOf(creator).join(', ') || null,
    year: readYear(year) ?? readYear(date),
    licenseUrl,
  };
}

/** 2012, "2012" or "2012-03-16". */
function readYear(value: unknown): number | null {
  const year = typeof value === 'number' ? String(value) : textsOf(value)[0];
  const digits = year && /^\d{4}(?!\d)/.exec(year)?.[0];
  return digits ? Number(digits) : null;
}

type AudioFile = { track: CatalogTrack; isOriginal: boolean };

function readTracks(files: readonly Fields[], albumId: string): CatalogTrack[] {
  const filesByName = new Map(files.map((file) => [file.name, file]));
  const versions = new Map<string, AudioFile[]>();
  for (const file of files) {
    // A file made from another one names it. Two files of the same name are the same track too.
    const originalName = typeof file.original === 'string' ? file.original : String(file.name);
    const audioFile = readAudioFile(file, filesByName.get(originalName) ?? file, albumId);
    if (!audioFile) continue;
    const trackName = withoutExtension(originalName);
    versions.set(trackName, [...(versions.get(trackName) ?? []), audioFile]);
  }
  return withoutCopies([...versions.values()].map(chooseFile).sort(compareTracks));
}

/** Some albums hold the same file twice, in two folders. */
function withoutCopies(tracks: readonly CatalogTrack[]): CatalogTrack[] {
  const contents = new Set<string>();
  return tracks.filter(({ md5 }) => {
    const isCopy = contents.has(md5);
    contents.add(md5);
    return !isCopy;
  });
}

/** `null` unless it is a file that the app can download, check and play. */
function readAudioFile(file: Fields, source: Fields, albumId: string): AudioFile | null {
  const { name } = file;
  if (typeof name !== 'string' || !isAddressable(name) || String(file.private) === 'true') {
    return null;
  }
  const format = formatOf(name);
  const sizeBytes = readPositiveInteger(file.size);
  const md5 = textsOf(file.md5)[0]?.toLowerCase() ?? '';
  if (!format || sizeBytes === null || !MD5.test(md5)) return null;
  if (textsOf(file.format).some((label) => UNREADABLE_FORMAT.test(label))) return null;

  // A file made from another one often has no information of its own.
  const read = (field: string) => textsOf(file[field])[0] ?? textsOf(source[field])[0] ?? null;
  return {
    isOriginal: file.source === 'original',
    track: {
      sourceId: sourceIdOf(albumId, name),
      fileName: name,
      title: read('title') ?? titleFromFileName(baseName(name)) ?? name,
      artist: read('artist') ?? read('creator'),
      album: read('album'),
      trackNumber: readPositiveInteger(read('track')?.split('/')[0]),
      durationMs: readDuration(read('length')),
      format,
      sizeBytes,
      md5,
    },
  };
}

/** Among the files of the best format: the one of the author, otherwise the heaviest one. */
function chooseFile(files: readonly AudioFile[]): CatalogTrack {
  const rank = ({ track, isOriginal }: AudioFile) =>
    [FORMATS.indexOf(track.format), isOriginal ? 0 : 1, -track.sizeBytes] as const;
  return files.reduce((best, file) => (compareLists(rank(file), rank(best)) < 0 ? file : best))
    .track;
}

/** Each folder, such as a disc, has its own numbers. */
function compareTracks(first: CatalogTrack, second: CatalogTrack): number {
  const rank = ({ fileName, trackNumber }: CatalogTrack) => [
    sortable(fileName.slice(0, -baseName(fileName).length)),
    trackNumber ?? Infinity,
    sortable(baseName(fileName)),
  ];
  return compareLists(rank(first), rank(second));
}

function compareLists<Item extends string | number>(
  first: readonly Item[],
  second: readonly Item[],
): number {
  const index = first.findIndex((item, place) => item !== second[place]);
  return index < 0 ? 0 : first[index]! < second[index]! ? -1 : 1;
}

/** "Track 10" comes after "Track 9". */
function sortable(name: string): string {
  return name.toLowerCase().replace(/\d+/g, (digits) => digits.padStart(9, '0'));
}

function findCover(files: readonly Fields[]): string | null {
  const pictures = files
    .filter(({ format, source }) => format === 'JPEG' && source === 'original')
    .filter(({ size }) => (readPositiveInteger(size) ?? Infinity) <= MAX_COVER_BYTES)
    .map(({ name }) => name)
    .filter((name) => typeof name === 'string')
    .filter(isAddressable);
  return pictures.find((name) => COVER_NAME.test(baseName(name))) ?? pictures[0] ?? null;
}

function formatOf(fileName: string): AudioFormat | undefined {
  return FORMATS.find((format) => fileName.toLowerCase().endsWith(`.${format}`));
}

/** "238.4", "3:58" or "1:02:07". */
function readDuration(length: string | null): number | null {
  if (!length || !/^(\d+:){0,2}\d+(\.\d+)?$/.test(length)) return null;
  const seconds = length.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  return seconds > 0 && Number.isFinite(seconds) ? Math.round(seconds * 1000) : null;
}

/** Internet Archive writes its numbers as texts. */
function readPositiveInteger(value: unknown): number | null {
  const text = typeof value === 'number' ? String(value) : textsOf(value)[0];
  const number = text && /^\d+$/.test(text) ? Number(text) : 0;
  return number > 0 && Number.isSafeInteger(number) ? number : null;
}

function baseName(fileName: string): string {
  return fileName.slice(fileName.lastIndexOf('/') + 1);
}

function withoutExtension(fileName: string): string {
  return fileName.replace(/\.[^./]+$/, '');
}

/** A field that is repeated comes as a list, otherwise as a text. */
function textsOf(value: unknown): string[] {
  return (Array.isArray(value) ? value : [value])
    .filter((item) => typeof item === 'string')
    .map(cleanTag)
    .filter((text) => text !== null);
}

function listOf(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function fieldsOf(value: unknown): Fields {
  return typeof value === 'object' && value !== null ? (value as Fields) : {};
}
