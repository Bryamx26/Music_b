/** Addresses of Internet Archive: docs/07-contrat-catalogue.md. */

const ARCHIVE = 'https://archive.org';
export const PAGE_SIZE = 30;

const ALBUMS_OF_FREE_MUSIC =
  'collection:netlabels AND mediatype:audio AND licenseurl:*creativecommons*';

const SEARCH_PARAMETERS = {
  'fl[]': 'identifier,title,creator,licenseurl,year',
  'sort[]': 'downloads desc',
  rows: String(PAGE_SIZE),
  output: 'json',
};

/** They have a meaning in a query, unless they follow a backslash. */
const SPECIAL_CHARACTERS = /[+\-&|!(){}[\]^"~*?:\\/=]/g;
/** These two have no escaped form. */
const FORBIDDEN_CHARACTERS = /[<>]/g;
/** Half of an emoji, which no address can hold. */
const LONE_SURROGATES = /[\uD800-\uDFFF]/gu;

export function searchUrl(text: string, pageNumber: number): string {
  const parameters = {
    q: `${ALBUMS_OF_FREE_MUSIC} AND (${escapeQuery(text)})`,
    ...SEARCH_PARAMETERS,
    page: String(pageNumber),
  };
  const query = Object.entries(parameters)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');
  return `${ARCHIVE}/advancedsearch.php?${query}`;
}

/** The text becomes plain words. In lower case, "and", "or" and "not" are words too. */
export function escapeQuery(text: string): string {
  return text
    .replace(LONE_SURROGATES, '')
    .replace(FORBIDDEN_CHARACTERS, ' ')
    .toLowerCase()
    .replace(SPECIAL_CHARACTERS, '\\$&')
    .trim();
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
