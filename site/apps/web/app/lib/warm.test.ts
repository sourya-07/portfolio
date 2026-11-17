import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { warmUp } from "../three/warm";

// Phase 9a: the stage's shader warm-up (three/warm.ts) with a stand-in compile (jsdom has no WebGL). The mount's side,
// holding the first frame until `ready`, is in mount.test.ts.

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A compile that settles when the test says so. */
function deferred() {
  const calls: { v: string; resolve: () => void; reject: (e: Error) => void }[] = [];
  const compile = vi.fn(
    (v: string) =>
      new Promise<void>((resolve, reject) => {
        calls.push({ v, resolve, reject });
      }),
  );
  return { calls, compile };
}

it("starts compiling in a task of its own, not in the caller's (the stage's creation task stays short)", () => {
  const { compile } = deferred();
  const w = warmUp(() => ["corner", "hero", "loop"], compile);
  expect(compile).not.toHaveBeenCalled();
  expect(w.ready).toBe(false);
  vi.advanceTimersByTime(0);
  expect(compile.mock.calls.map((c) => c[0])).toEqual(["corner", "hero", "loop"]);
});

it("is ready only once every view has compiled", async () => {
  const { calls, compile } = deferred();
  const w = warmUp(() => ["corner", "hero", "loop"], compile);
  vi.advanceTimersByTime(0);
  calls[0]!.resolve();
  calls[1]!.resolve();
  await Promise.resolve();
  await Promise.resolve();
  expect(w.ready).toBe(false);
  calls[2]!.resolve();
  await vi.waitFor(() => expect(w.ready).toBe(true));
});

it("a failed compile still opens the gate (the first draw then compiles the programs itself)", async () => {
  const { calls, compile } = deferred();
  const w = warmUp(() => ["corner", "hero"], compile);
  vi.advanceTimersByTime(0);
  calls[0]!.reject(new Error("no parallel compile"));
  await vi.waitFor(() => expect(w.ready).toBe(true));
});

it("a compile that throws at once, or views that throw, open the gate too", () => {
  const a = warmUp(
    () => ["hero"],
    () => {
      throw new Error("lost context");
    },
  );
  const b = warmUp<string>(() => {
    throw new Error("half-built scene");
  }, vi.fn());
  vi.advanceTimersByTime(0);
  expect(a.ready).toBe(true);
  expect(b.ready).toBe(true);
});

it("reads the views when its task runs: none left (the stage was disposed) means ready, with nothing compiled", () => {
  const compile = vi.fn(() => Promise.resolve());
  const w = warmUp<string>(() => null, compile);
  vi.advanceTimersByTime(0);
  expect(compile).not.toHaveBeenCalled();
  expect(w.ready).toBe(true);
});

it("cancel() before its task runs compiles nothing (dispose() clears the timer)", () => {
  const compile = vi.fn(() => Promise.resolve());
  const views = vi.fn(() => ["hero"]);
  const w = warmUp(views, compile);
  w.cancel();
  vi.advanceTimersByTime(10);
  expect(views).not.toHaveBeenCalled();
  expect(compile).not.toHaveBeenCalled();
  expect(w.ready).toBe(false);
});
