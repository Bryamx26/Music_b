const SEARCH_FIELD_SEPARATOR = String.fromCharCode(31);

const NUL = '\0';
const REPLACEMENT_CHARACTER = '\uFFFD';

/**
 * Control and format characters, spaces, accents without a letter, and the few letters and symbols
 * that are drawn empty: Hangul fillers and the blank Braille pattern.
 */
const INVISIBLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Z}\p{M}\u115F\u1160\u2800\u3164\uFFA0]/gu;

const AUDIO_EXTENSION = /\.(aac|flac|m4a|m4b|mp3|mp4|mpeg|mpga|wav|wave)$/i;

/** "Été", "été" and " ete " share the same key. */
export function normalizeKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSearchText(...fields: (string | null)[]): string {
  return fields.map((field) => normalizeKey(field ?? '')).join(SEARCH_FIELD_SEPARATOR);
}

/** Trims a tag. A tag that is damaged, or without any visible character, counts as absent. */
export function cleanTag(tag: string | null | undefined): string | null {
  return tag && !isDamaged(tag) ? visibleText(tag) : null;
}

/** Title of a track without tags. `null` when the name has nothing to read. */
export function titleFromFileName(fileName: string): string | null {
  const name = fileName.replaceAll(NUL, '');
  return visibleText(removeExtension(name)) ?? visibleText(name);
}

/** "Vol. 3 - Live" has a dot, but no extension. */
export function removeExtension(fileName: string): string {
  return fileName.replace(AUDIO_EXTENSION, '');
}

/** NUL comes from a broken tag, and the replacement character from bytes that are not text. */
function isDamaged(tag: string): boolean {
  return tag.includes(NUL) || tag.includes(REPLACEMENT_CHARACTER);
}

function visibleText(text: string): string | null {
  return text.replace(INVISIBLE_CHARACTERS, '').length > 0 ? text.trim() : null;
}
