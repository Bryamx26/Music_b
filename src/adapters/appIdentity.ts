import Constants from 'expo-constants';

import { APP } from '@config/app';

export const APP_VERSION = Constants.expoConfig?.version ?? '0';

/** How the app introduces itself to Internet Archive. */
export const USER_AGENT = userAgentOf(APP.name, APP_VERSION);

/** "Name/1.2.0". A header only accepts plain ASCII, and the name of the app may change. */
export function userAgentOf(name: string, version: string): string {
  const plainName = name
    .normalize('NFD')
    .replace(/\s+/g, '-')
    .replace(/[^\w.-]/g, '');
  return `${plainName || 'app'}/${version}`;
}
