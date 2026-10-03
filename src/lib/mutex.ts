/**
 * A tiny async mutex: serialises operations so two concurrent apply/export
 * requests (double-click, two popups, popup reopened mid-flight) can never
 * interleave their clear/set cycles.
 */
export function createMutex() {
  let tail: Promise<unknown> = Promise.resolve();
  return function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
    const run = tail.then(fn, fn);
    // keep the chain alive even if fn rejects, but don't leak the rejection
    tail = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}
