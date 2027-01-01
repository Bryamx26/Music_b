export type TakeTurn = <Value>(work: () => Promise<Value>) => Promise<Value>;

/** Runs the works one after the other, in the order in which they ask. A failure stops nobody else. */
export function createTurns(): TakeTurn {
  let previousWork: Promise<unknown> = Promise.resolve();
  return (work) => {
    const currentWork = previousWork.then(work);
    previousWork = currentWork.catch(() => undefined);
    return currentWork;
  };
}
