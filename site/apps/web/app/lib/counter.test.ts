import { describe, expect, it, vi } from "vitest";
import type { LikeState, SiteStats } from "@portfolio/shared/limits";
import {
  counterView,
  createCounter,
  fmtCount,
  initialCounter,
  nextRequest,
  reduceCounter,
  rollValue,
  type CounterApi,
  type CounterEvent,
  type CounterState,
} from "./counter";

// The hero counter's state machine (phase 6j): hidden until the first numbers, optimistic presses, one request at a
// time, a silent return to the last good numbers on any failure.

const STATS: SiteStats = { visitors: 1284, likes: 312, liked: false };
const run = (events: CounterEvent[], from: CounterState = initialCounter) => events.reduce(reduceCounter, from);

describe("reduceCounter / counterView", () => {
  it("shows nothing before the first numbers, and a press then does nothing", () => {
    expect(counterView(initialCounter)).toBeNull();
    expect(run([{ type: "press" }])).toEqual(initialCounter);
    expect(nextRequest(initialCounter)).toBeNull();
  });

  it("shows the server's numbers", () => {
    expect(counterView(run([{ type: "stats", stats: STATS }]))).toEqual({ visitors: 1284, likes: 312, liked: false });
  });

  it("a like is shown at once (heart filled, +1) and asks for PUT", () => {
    const s = run([{ type: "stats", stats: STATS }, { type: "press" }]);
    expect(counterView(s)).toEqual({ visitors: 1284, likes: 313, liked: true });
    expect(nextRequest(s)).toBe(true);
  });

  it("the server's answer is the truth", () => {
    const s = run([{ type: "stats", stats: STATS }, { type: "press" }, { type: "sent" }, { type: "liked", state: { likes: 320, liked: true } }]);
    expect(counterView(s)).toEqual({ visitors: 1284, likes: 320, liked: true });
    expect(s.want).toBeNull();
    expect(nextRequest(s)).toBeNull();
  });

  it("a second press takes the like back (DELETE)", () => {
    const s = run([{ type: "stats", stats: { ...STATS, likes: 313, liked: true } }, { type: "press" }]);
    expect(counterView(s)).toEqual({ visitors: 1284, likes: 312, liked: false });
    expect(nextRequest(s)).toBe(false);
  });

  it("only one request at a time; a change of mind while it is on its way is sent after its answer", () => {
    let s = run([{ type: "stats", stats: STATS }, { type: "press" }, { type: "sent" }]);
    expect(nextRequest(s)).toBeNull(); // busy
    s = reduceCounter(s, { type: "press" }); // undo while the PUT is on its way
    expect(counterView(s)).toEqual({ visitors: 1284, likes: 312, liked: false });
    s = reduceCounter(s, { type: "liked", state: { likes: 313, liked: true } });
    expect(counterView(s)!.liked).toBe(false); // still what the visitor asked for
    expect(nextRequest(s)).toBe(false); // so the DELETE goes next
  });

  it("a failure goes back to the last good numbers, silently", () => {
    const s = run([{ type: "stats", stats: STATS }, { type: "press" }, { type: "sent" }, { type: "failed" }]);
    expect(counterView(s)).toEqual({ visitors: 1284, likes: 312, liked: false });
    expect(s).toEqual({ server: STATS, want: null, busy: false });
  });

  it("fresh numbers keep a pending press", () => {
    const s = run([{ type: "stats", stats: STATS }, { type: "press" }, { type: "sent" }, { type: "stats", stats: { ...STATS, visitors: 1290 } }]);
    expect(counterView(s)).toEqual({ visitors: 1290, likes: 313, liked: true });
  });

  it("never shows a negative count", () => {
    const s = run([{ type: "stats", stats: { visitors: 1, likes: 0, liked: true } }, { type: "press" }]);
    expect(counterView(s)!.likes).toBe(0);
  });
});

describe("format and count-up", () => {
  it("writes thousands with commas", () => {
    expect(fmtCount(1284)).toBe("1,284");
    expect(fmtCount(0)).toBe("0");
  });
  it("rises from 0 to the number over 1.2 s, ease-out cubic", () => {
    expect(rollValue(1284, 1000, 1000)).toBe(0);
    expect(rollValue(1284, 900, 1000)).toBe(0);
    expect(rollValue(1284, 1600, 1000)).toBe(Math.round(1284 * (1 - 0.5 ** 3)));
    expect(rollValue(1284, 2200, 1000)).toBe(1284);
    expect(rollValue(1284, 9999, 1000)).toBe(1284);
  });
});

describe("createCounter", () => {
  const deferred = <T,>() => {
    let resolve!: (v: T) => void;
    const promise = new Promise<T>((r) => (resolve = r));
    return { promise, resolve };
  };

  it("counts the visit once per page load, then reads the numbers on every load", async () => {
    const api: CounterApi = { visit: vi.fn(() => Promise.resolve()), stats: vi.fn(() => Promise.resolve(STATS)), like: vi.fn() };
    const c = createCounter(api);
    const seen = vi.fn();
    c.subscribe(seen);
    await c.load();
    await c.load();
    expect(api.visit).toHaveBeenCalledTimes(1);
    expect(api.stats).toHaveBeenCalledTimes(2);
    expect(counterView(c.get())).toEqual({ visitors: 1284, likes: 312, liked: false });
    expect(seen).toHaveBeenCalled();
  });

  it("reads the numbers only after the visit has finished", async () => {
    const v = deferred<void>();
    const api: CounterApi = { visit: vi.fn(() => v.promise), stats: vi.fn(() => Promise.resolve(STATS)), like: vi.fn() };
    const c = createCounter(api);
    const loading = c.load();
    await Promise.resolve();
    expect(api.stats).not.toHaveBeenCalled();
    v.resolve();
    await loading;
    expect(api.stats).toHaveBeenCalledTimes(1);
  });

  it("stays hidden when the numbers cannot be read (no made-up number)", async () => {
    const api: CounterApi = { visit: () => Promise.reject(new Error("down")), stats: () => Promise.resolve(null), like: vi.fn() };
    const c = createCounter(api);
    await c.load();
    expect(counterView(c.get())).toBeNull();
  });

  it("sends one request at a time and follows the visitor's last press", async () => {
    const answers: { liked: boolean; d: ReturnType<typeof deferred<LikeState | null>> }[] = [];
    const api: CounterApi = {
      visit: () => Promise.resolve(),
      stats: () => Promise.resolve(STATS),
      like: vi.fn((liked: boolean) => {
        const d = deferred<LikeState | null>();
        answers.push({ liked, d });
        return d.promise;
      }),
    };
    const c = createCounter(api);
    await c.load();
    c.press(); // like
    c.press(); // undo, while the PUT is on its way
    expect(api.like).toHaveBeenCalledTimes(1);
    expect(counterView(c.get())).toEqual({ visitors: 1284, likes: 312, liked: false });
    answers[0]!.d.resolve({ likes: 313, liked: true });
    await answers[0]!.d.promise;
    await Promise.resolve();
    expect(api.like).toHaveBeenCalledTimes(2);
    expect(answers[1]!.liked).toBe(false);
    answers[1]!.d.resolve({ likes: 312, liked: false });
    await answers[1]!.d.promise;
    await Promise.resolve();
    expect(c.get()).toEqual({ server: STATS, want: null, busy: false });
  });

  it("a numbers read that began before a like was answered does not undo the like", async () => {
    const like = deferred<LikeState | null>();
    const late = deferred<SiteStats | null>();
    let reads = 0;
    const api: CounterApi = {
      visit: () => Promise.resolve(),
      stats: () => (++reads === 1 ? Promise.resolve(STATS) : late.promise),
      like: () => like.promise,
    };
    const c = createCounter(api);
    await c.load();
    c.press();
    const loading = c.load(); // the read goes out while the like is on its way
    await Promise.resolve();
    await Promise.resolve();
    like.resolve({ likes: 313, liked: true });
    await like.promise;
    await Promise.resolve();
    late.resolve({ ...STATS, visitors: 1290 }); // read before the like landed: likes 312, not liked
    await loading;
    expect(counterView(c.get())).toEqual({ visitors: 1290, likes: 313, liked: true });
  });

  it("a refused like (409, 429 or no answer) puts the last good numbers back", async () => {
    const api: CounterApi = { visit: () => Promise.resolve(), stats: () => Promise.resolve(STATS), like: () => Promise.resolve(null) };
    const c = createCounter(api);
    await c.load();
    c.press();
    expect(counterView(c.get())!.liked).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(counterView(c.get())).toEqual({ visitors: 1284, likes: 312, liked: false });
  });

  it("asks only once when the server ignores a like (answers liked: false): no request loop", async () => {
    const like = vi.fn(() => Promise.resolve({ likes: 312, liked: false }));
    const api: CounterApi = { visit: vi.fn(() => Promise.resolve()), stats: vi.fn(() => Promise.resolve(STATS)), like };
    const c = createCounter(api);
    await c.load();
    c.press();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(like).toHaveBeenCalledTimes(1);
    expect(counterView(c.get())).toEqual({ visitors: 1284, likes: 312, liked: false });
  });
});
