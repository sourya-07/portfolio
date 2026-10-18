// Phase 9a: the stage's shader warm-up, kept apart from three.js so it can be tested without WebGL (lib/warm.test.ts).
// three/stage.client.ts hands it the views the first frame draws and renderer.compileAsync; three/mount.client.ts holds
// the very first frame (canvas still hidden) until `ready`, or a time limit.

export interface WarmUp {
  /** Every view's programs are compiled, or compiling failed, or there was nothing left to compile. Only turns true. */
  readonly ready: boolean;
  /** Stops a warm-up that has not started yet (the stage is being disposed). */
  cancel(): void;
}

/**
 * Starts `compile` for each of `views()` in a task of its own. Not in the caller's task: compileAsync still writes the
 * programs' source on the main thread (about 20 ms on a phone-speed CPU), and added to the stage's creation task it
 * made that one long task longer (measured 104 -> 126 ms). `views()` is read when the task runs; null means the stage
 * is gone (nothing left to compile). A failure only means the first draw compiles the programs itself, as before.
 */
export function warmUp<V>(views: () => readonly V[] | null, compile: (v: V) => Promise<unknown>): WarmUp {
  let ready = false;
  const done = () => {
    ready = true;
  };
  const timer = setTimeout(() => {
    try {
      const list = views();
      if (list) void Promise.all(list.map(compile)).then(done, done);
      else done();
    } catch {
      done();
    }
  }, 0);
  return {
    get ready() {
      return ready;
    },
    cancel() {
      clearTimeout(timer);
    },
  };
}
