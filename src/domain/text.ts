const SEARCH_FIELD_SEPARATOR = String.fromCharCode(31);

/**
 * Control and format characters: nobody sees them, but the search and the artist names would.
 * Spared: line breaks, which become spaces, and the joiners that hold emojis and some scripts together.
 */
const STRAY_CHARACTERS = /(?![\t\n\r\u200C\u200D\u{E0020}-\u{E007F}])[\p{Cc}\p{Cf}]/gu;

/**
 * Nothing to read in these: control and format characters, spaces, accents without a letter, the few
 * letters and symbols that are drawn empty (Hangul fillers, blank Braille pattern), and the
 * replacement character, which stands for bytes that are not text.
 */
const UNREADABLE_CHARACTERS = /[\p{Cc}\p{Cf}\p{Z}\p{M}\u115F\u1160\u2800\u3164\uFFA0\uFFFD]/gu;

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

/** What must be found in `search_text`, in any order. */
export function searchWords(text: string): string[] {
  return normalizeKey(cleanTag(text) ?? '')
    .split(' ')
    .filter((word) => word.length > 0);
}

/** Removes the stray characters of a tag. Without anything to read, the tag counts as absent. */
export function cleanTag(tag: string | null | undefined): string | null {
  return tag ? readableText(tag) : null;
}

/** Title of a track without tags. `null` when the name has nothing to read. */
export function titleFromFileName(fileName: string): string | null {
  return readableText(removeExtension(fileName)) ?? readableText(fileName);
}

/** "Vol. 3 - Live" has a dot, but no extension. */
export function removeExtension(fileName: string): string {
  return fileName.replace(AUDIO_EXTENSION, '');
}

function readableText(text: string): string | null {
  const cleaned = text
    .replace(STRAY_CHARACTERS, '')
    .replace(/[\t\n\r]+/g, ' ')
    .trim();
  return cleaned.replace(UNREADABLE_CHARACTERS, '').length > 0 ? cleaned : null;
}
