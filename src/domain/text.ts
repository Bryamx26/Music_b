const SEARCH_FIELD_SEPARATOR = String.fromCharCode(31);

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

/** Trims a tag, and treats a tag without any visible character as absent. */
export function cleanTag(tag: string | null | undefined): string | null {
  const trimmed = tag?.trim() ?? '';
  return normalizeKey(trimmed).length > 0 ? trimmed : null;
}

export function removeExtension(fileName: string): string {
  return fileName.replace(/\.[^.]*$/, '');
}
