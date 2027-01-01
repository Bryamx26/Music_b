const CREATIVE_COMMONS = /^https?:\/\/(?:www\.)?creativecommons\.org\/([\w+./-]+)$/i;

/** The only sites that the app opens. The address must stop right after the name, or go on with "/". */
const ALLOWED_SITE = /^https:\/\/(?:www\.)?(?:creativecommons|archive)\.org(?:\/\S*)?$/;

/** The secure address of a Creative Commons license, or `null` for anything else. */
export function toLicenseUrl(address: string): string | null {
  const path = CREATIVE_COMMONS.exec(address.trim())?.[1];
  return path ? `https://creativecommons.org/${path}` : null;
}

/** "CC BY-NC-SA 4.0". `null` for the rare licenses that have another kind of address. */
export function licenseCode(licenseUrl: string): string | null {
  const path = CREATIVE_COMMONS.exec(licenseUrl)?.[1]?.toLowerCase() ?? '';
  const zero = /^publicdomain\/zero\/(\d\.\d)/.exec(path);
  if (zero) return `CC0 ${zero[1]}`;
  const license = /^licenses\/([a-z+-]+)\/(\d\.\d)(?:\/([a-z]{2})(?:\/|$))?/.exec(path);
  if (!license) return null;
  const [, terms = '', version, country] = license;
  return ['CC', terms.toUpperCase(), version, country?.toUpperCase()].filter(Boolean).join(' ');
}

export function isAllowedLink(address: string): boolean {
  return ALLOWED_SITE.test(address);
}
