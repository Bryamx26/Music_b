import { createExpoHttpClient } from '@/adapters/expoHttpClient';

describe('requests over HTTPS', () => {
  const { signal } = new AbortController();
  const url = 'https://archive.org/metadata/gv385';
  const originalFetch = global.fetch;
  afterEach(() => {
    global.fetch = originalFetch;
  });

  function answerFrom(finalUrl: string) {
    const fetchMock = jest.fn(async (_url: string, _options: RequestInit) => ({
      url: finalUrl,
      status: 429,
      headers: { get: (name: string) => (name === 'Retry-After' ? '12' : null) },
      text: async () => 'slow down',
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
    return fetchMock;
  }

  it('introduce the app, send no cookie, and follow a secure redirection', async () => {
    const fetchMock = answerFrom('https://ia800500.us.archive.org/metadata/gv385');
    expect(await createExpoHttpClient('test/1.0').get(url, signal)).toEqual({
      status: 429,
      retryAfter: '12',
      body: 'slow down',
    });
    expect(fetchMock.mock.calls[0]).toMatchObject([
      url,
      { credentials: 'omit', signal, headers: { 'User-Agent': 'test/1.0' } },
    ]);
  });

  it('refuse an answer that left HTTPS on the way', async () => {
    answerFrom('http://ia800500.us.archive.org/metadata/gv385');
    await expect(createExpoHttpClient('test/1.0').get(url, signal)).rejects.toThrow('not secure');
  });
});
