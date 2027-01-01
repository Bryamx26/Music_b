import type { Timer } from '../domain/ports';

export const systemTimer: Timer = {
  wait(durationMs, signal) {
    return new Promise((resolve) => {
      if (signal.aborted) return resolve();
      const finish = () => {
        clearTimeout(timeout);
        signal.removeEventListener('abort', finish);
        resolve();
      };
      const timeout = setTimeout(finish, durationMs);
      signal.addEventListener('abort', finish);
    });
  },
};
