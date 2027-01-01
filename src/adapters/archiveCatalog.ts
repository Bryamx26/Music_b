import type { CatalogProblem } from '../domain/catalog';
import type { Catalog, Clock, HttpAnswer, HttpClient, Timer } from '../domain/ports';
import { fail, ok, type Result } from '../domain/result';
import {
  albumCoverUrl,
  albumFileUrl,
  albumPageUrl,
  metadataUrl,
  searchUrl,
} from './archiveAddresses';
import { isArchiveIdentifier, readAlbumAnswer, readSearchAnswer } from './archiveAnswers';

const ANSWER_LIMIT_MS = 15_000;
/** Before the second try, then before the third one, which is the last. */
const RETRY_PAUSES_MS = [1_000, 3_000];

const DEFAULT_RETRY_AFTER_MS = 30_000;

/** Signs alone are no search: Internet Archive would answer with an error. */
const SOMETHING_TO_FIND = /[\p{L}\p{N}]/u;

export type ArchiveCatalogDependencies = {
  http: HttpClient;
  timer: Timer;
  clock: Clock;
  userAgent: string;
};

/** Internet Archive, without any account: docs/07-contrat-catalogue.md. */
export function createArchiveCatalog(dependencies: ArchiveCatalogDependencies): Catalog {
  const { http, timer, clock, userAgent } = dependencies;

  /** Tries again, a little later, as long as Internet Archive fails to give a proper answer. */
  async function request(
    url: string,
    signal: AbortSignal,
  ): Promise<Result<unknown, CatalogProblem>> {
    let result = await requestOnce(url, signal);
    for (const pauseMs of RETRY_PAUSES_MS) {
      if (result.ok || result.problem.code !== 'NOT_RESPONDING') break;
      await timer.wait(pauseMs, signal);
      result = await requestOnce(url, signal);
    }
    return result;
  }

  async function requestOnce(
    url: string,
    signal: AbortSignal,
  ): Promise<Result<unknown, CatalogProblem>> {
    if (signal.aborted) return fail({ code: 'OFFLINE' });
    const attempt = new AbortController();
    const stop = () => attempt.abort();
    signal.addEventListener('abort', stop);
    try {
      const answer = await Promise.race([
        http.get(url, attempt.signal),
        timer.wait(ANSWER_LIMIT_MS, attempt.signal),
      ]);
      return answer ? readAnswer(answer, clock.now()) : fail({ code: 'NOT_RESPONDING' });
    } catch {
      return fail({ code: 'OFFLINE' });
    } finally {
      signal.removeEventListener('abort', stop);
      // Stops the one that has lost the race: the request, or its time limit.
      stop();
    }
  }

  return {
    async search(text, pageNumber, signal) {
      if (!SOMETHING_TO_FIND.test(text)) return ok({ total: 0, albums: [], isLast: true });
      const answer = await request(searchUrl(text, pageNumber), signal);
      if (!answer.ok && answer.problem.code !== 'GONE') return answer;
      const page = answer.ok ? readSearchAnswer(answer.value, pageNumber) : null;
      return page ? ok(page) : fail({ code: 'NOT_RESPONDING' });
    },

    async openAlbum(albumId, signal) {
      if (!isArchiveIdentifier(albumId)) return fail({ code: 'GONE' });
      const answer = await request(metadataUrl(albumId), signal);
      if (!answer.ok) return answer;
      const album = readAlbumAnswer(answer.value, albumId);
      return album ? ok(album) : fail({ code: 'GONE' });
    },

    fileUrl: albumFileUrl,
    cover: (albumId) => ({ uri: albumCoverUrl(albumId), headers: { 'User-Agent': userAgent } }),
    pageUrl: albumPageUrl,
  };
}

function readAnswer(answer: HttpAnswer, now: number): Result<unknown, CatalogProblem> {
  switch (answer.status) {
    case 200:
      return parseJson(answer.body);
    case 404:
      return fail({ code: 'GONE' });
    case 429:
      return fail({
        code: 'TOO_MANY_REQUESTS',
        retryAfterMs: parseRetryAfter(answer.retryAfter, now),
      });
    default:
      return fail({ code: 'NOT_RESPONDING' });
  }
}

/** Instead of JSON, a server in trouble can send a page for browsers. */
function parseJson(text: string): Result<unknown, CatalogProblem> {
  try {
    return ok(JSON.parse(text) as unknown);
  } catch {
    return fail({ code: 'NOT_RESPONDING' });
  }
}

/** A number of seconds, or a date. */
export function parseRetryAfter(header: string | null, now: number): number {
  const value = header?.trim() ?? '';
  const retryAfterMs = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - now;
  return retryAfterMs > 0 && Number.isFinite(retryAfterMs) ? retryAfterMs : DEFAULT_RETRY_AFTER_MS;
}
