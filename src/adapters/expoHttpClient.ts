import type { HttpClient } from '../domain/ports';

/** Uses the `fetch` of Expo. It has no time limit of its own: see `archiveCatalog`. */
export function createExpoHttpClient(userAgent: string): HttpClient {
  return {
    async get(url, signal) {
      const response = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': userAgent },
        // No cookie in, no cookie out: nothing links two searches together.
        credentials: 'omit',
        signal,
      });
      // Android refuses it too, see plugins/withHttpsOnly.ts.
      if (!response.url.startsWith('https://')) throw new Error('The answer is not secure.');
      return {
        status: response.status,
        retryAfter: response.headers.get('Retry-After'),
        body: await response.text(),
      };
    },
  };
}
