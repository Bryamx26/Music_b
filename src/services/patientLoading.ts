import type { CatalogProblem } from '../domain/catalog';
import type { Timer } from '../domain/ports';
import type { Result } from '../domain/result';

type PatientLoading<Value> = {
  load: () => Promise<Result<Value, CatalogProblem>>;
  onStart: () => void;
  onProblem: (problem: CatalogProblem) => void;
  timer: Timer;
  signal: AbortSignal;
};

/**
 * Loads something from the catalogue. When the catalogue asks to wait, says it, waits, then tries
 * again by itself. `null` when it is not there in the end, or not wanted any more.
 */
export async function loadPatiently<Value>(loading: PatientLoading<Value>): Promise<Value | null> {
  const { load, onStart, onProblem, timer, signal } = loading;
  while (!signal.aborted) {
    onStart();
    const result = await load();
    if (signal.aborted) return null;
    if (result.ok) return result.value;
    onProblem(result.problem);
    if (result.problem.code !== 'TOO_MANY_REQUESTS') return null;
    await timer.wait(result.problem.retryAfterMs, signal);
  }
  return null;
}
