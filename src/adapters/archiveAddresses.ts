/** Addresses of Internet Archive: docs/07-contrat-catalogue.md. */

const ARCHIVE = 'https://archive.org';
export const PAGE_SIZE = 30;
/** Past its first 10,000 results, Internet Archive answers with an error. */
export const LAST_PAGE = Math.floor(10_000 / PAGE_SIZE);

const ALBUMS_OF_FREE_MUSIC =
  'collection:netlabels AND mediatype:audio AND licenseurl:*creativecommons*';

const SEARCH_PARAMETERS = {
  'fl[]': 'identifier,title,creator,licenseurl,year',
  'sort[]': 'downloads desc',
  rows: String(PAGE_SIZE),
  output: 'json',
};

/** Letters and digits, with the apostrophes that stand between them: "don't". */
const WORDS = /[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}\p{N}]+)*/gu;
const CURLY_APOSTROPHES = /[\u2018\u2019\u02BC]/g;
/** Half of an emoji, which no address can hold. */
const LONE_SURROGATES = /[\uD800-\uDFFF]/gu;

export function searchUrl(text: string, pageNumber: number): string {
  const parameters = {
    q: `${ALBUMS_OF_FREE_MUSIC} AND (${toPlainWords(text)})`,
    ...SEARCH_PARAMETERS,
    page: String(pageNumber),
  };
  const query = Object.entries(parameters)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${ARCHIVE}/advancedsearch.php?${query}`;
}

/**
 * Internet Archive answers with an error to most signs, even after a backslash: only words are sent.
 * In lower case, "and", "or" and "not" are words too.
 */
export function toPlainWords(text: string): string {
  const words = text.toLowerCase().replace(CURLY_APOSTROPHES, "'").match(WORDS);
  return words?.join(' ') ?? '';
}

export function metadataUrl(albumId: string): string {
  return `${ARCHIVE}/metadata/${encodeURIComponent(albumId)}`;
}

export function albumPageUrl(albumId: string): string {
  return `${ARCHIVE}/details/${encodeURIComponent(albumId)}`;
}

export function albumCoverUrl(albumId: string): string {
  return `${ARCHIVE}/services/img/${encodeURIComponent(albumId)}`;
}

/** The name can hold folders: only its "/" stay as they are. */
export function albumFileUrl(albumId: string, fileName: string): string {
  const path = [albumId, ...fileName.split('/')].map(encodeURIComponent).join('/');
  return `${ARCHIVE}/download/${path}`;
}

/** False for a name that no address can hold, or that would lead out of its album. */
export function isAddressable(fileName: string): boolean {
  const hasStrangeFolder = fileName
    .split('/')
    .some((folder) => folder === '' || folder === '.' || folder === '..');
  return !hasStrangeFolder && fileName.replace(LONE_SURROGATES, '') === fileName;
}
