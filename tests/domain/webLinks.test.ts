import { isAllowedLink, licenseCode, toLicenseUrl } from '@/domain/webLinks';

it.each([
  ['http://creativecommons.org/licenses/by-nc-sa/4.0/', 'CC BY-NC-SA 4.0'],
  ['https://www.creativecommons.org/licenses/by-nd-nc/1.0/', 'CC BY-ND-NC 1.0'],
  ['http://creativecommons.org/licenses/by-nc/2.5/es/', 'CC BY-NC 2.5 ES'],
  ['http://creativecommons.org/licenses/by/3.0/deed.fr', 'CC BY 3.0'],
  ['http://creativecommons.org/licenses/sampling+/1.0/', 'CC SAMPLING+ 1.0'],
  ['http://creativecommons.org/publicdomain/zero/1.0/', 'CC0 1.0'],
  ['http://creativecommons.org/publicdomain/mark/1.0/', null],
])('recognises %s', (address, code) => {
  const licenseUrl = toLicenseUrl(address);
  expect(licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//);
  expect(licenseCode(licenseUrl!)).toBe(code);
});

it.each([
  'https://creativecommons.org.evil.com/licenses/by/4.0/',
  'https://evil.com/?creativecommons.org/licenses/by/4.0/',
  'https://creativecommons.org@evil.com/licenses/by/4.0/',
  'javascript:creativecommons.org/licenses/by/4.0/',
  'https://creativecommons.org/licenses/by/4.0/?next=https://evil.com',
  'https://creativecommons.org/',
  '',
])('finds no license in %j', (address) => expect(toLicenseUrl(address)).toBeNull());

it.each([
  'https://creativecommons.org/licenses/by/4.0/',
  'https://archive.org/details/gv385',
  'https://archive.org',
])('opens %s', (address) => expect(isAllowedLink(address)).toBe(true));

it.each([
  'http://archive.org/details/gv385',
  'https://archive.org.evil.com/',
  'https://archive.org@evil.com/',
  'https://archive.org\\@evil.com/',
  'https://evil.com/archive.org/',
  'https://archive.org:8080/',
  'intent://archive.org/#Intent;end',
  ' https://archive.org/',
])('does not open %j', (address) => expect(isAllowedLink(address)).toBe(false));
