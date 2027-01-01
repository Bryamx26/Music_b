import type { Unsubscribe } from '../domain/ports';
import type { SqlDatabase } from './sqlDatabase';

/** Writes in the database, then tells those who show what it holds. */
export type ChangeNotifier = {
  /** Cancels everything, and tells nobody, when the work throws. */
  change<Value>(work: () => Value): Value;
  subscribe(listener: () => void): Unsubscribe;
};

export function createChangeNotifier(database: SqlDatabase): ChangeNotifier {
  const listeners = new Set<() => void>();
  return {
    change<Value>(work: () => Value) {
      let result: { value: Value } | null = null;
      database.transaction(() => {
        result = { value: work() };
      });
      listeners.forEach((listener) => listener());
      return result!.value;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
