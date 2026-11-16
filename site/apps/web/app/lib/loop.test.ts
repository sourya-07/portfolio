// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// A hand-driven requestAnimationFrame: step(t) runs the frame queued last, at time t.
let queued: FrameRequestCallback | null = null;
const step = (t: number) => {
  const cb = queued;
  queued = null;
  cb?.(t);
};

beforeEach(() => {
  vi.resetModules();
  queued = null;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  vi.restoreAllMocks();
});

it("runs dom ticks before draw ticks, whatever the order they were added", async () => {
  const { registerTick } = await import("./loop.client");
  const order: string[] = [];
  registerTick(() => order.push("draw"), "draw");
  registerTick(() => order.push("dom1"));
  registerTick(() => order.push("dom2"), "dom");
  step(16);
  expect(order).toEqual(["dom1", "dom2", "draw"]);
});

it("smooths scroll speed exactly as the demo: vel += ((y - lastY) - vel) * 0.25", async () => {
  const { startLoop } = await import("./loop.client");
  const { createStageStore } = await import("./store");
  const store = createStageStore();
  startLoop(store);
  let vel = 0,
    last = 0;
  for (const [i, y] of [100, 250, 250, 260].entries()) {
    (window as { scrollY: number }).scrollY = y;
    step(16 * (i + 1));
    vel += (y - last - vel) * 0.25;
    last = y;
    expect(store.getState().scroll.y).toBe(y);
    expect(store.getState().scroll.vel).toBeCloseTo(vel, 10);
  }
});

it("gives dt capped at 0.05 s, ms 0 on the first frame, and pauses while the tab is hidden", async () => {
  const { registerTick } = await import("./loop.client");
  const frames: Array<{ ms: number; dt: number; fresh: boolean }> = [];
  registerTick((f) => frames.push({ ms: f.ms, dt: f.dt, fresh: f.fresh }));
  step(100);
  step(116);
  step(316);
  expect(frames[0]).toEqual({ ms: 0, dt: 0, fresh: true });
  expect(frames[1]!.ms).toBe(16);
  expect(frames[2]!.dt).toBe(0.05);
  Object.defineProperty(document, "hidden", { configurable: true, value: true });
  document.dispatchEvent(new Event("visibilitychange"));
  expect(queued).toBeNull();
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  document.dispatchEvent(new Event("visibilitychange"));
  step(5000);
  expect(frames[3]).toEqual({ ms: 0, dt: 0, fresh: true });
});

it("hands a resize to the ticks once, on the next frame", async () => {
  const { registerTick } = await import("./loop.client");
  const seen: boolean[] = [];
  registerTick((f) => seen.push(f.resized));
  step(16);
  window.dispatchEvent(new Event("resize"));
  window.dispatchEvent(new Event("resize"));
  step(32);
  step(48);
  expect(seen).toEqual([false, true, false]);
});

it("removes a tick that throws and keeps the others running", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { registerTick } = await import("./loop.client");
  let ok = 0;
  registerTick(() => {
    throw new Error("broken");
  });
  registerTick(() => ok++, "draw");
  step(16);
  step(32);
  expect(ok).toBe(2);
  expect(console.error).toHaveBeenCalledTimes(1);
});

it("keeps running when the scroll driver throws, and gives the driver no huge time step after a pause", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { registerTick, setScrollDriver } = await import("./loop.client");
  const times: number[] = [];
  let boom = true;
  const driver = {
    time: 0,
    raf(t: number) {
      times.push(t - driver.time);
      driver.time = t;
      if (boom) {
        boom = false;
        throw new Error("driver failed");
      }
    },
  };
  setScrollDriver(driver);
  let ticks = 0;
  registerTick(() => ticks++);
  expect(() => step(100)).toThrow("driver failed");
  step(116);
  expect(ticks).toBe(1); // the loop survived the throw and ran the next frame
  Object.defineProperty(document, "hidden", { configurable: true, value: true });
  document.dispatchEvent(new Event("visibilitychange"));
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  document.dispatchEvent(new Event("visibilitychange"));
  step(60000);
  expect(times.at(-1)).toBe(0); // fresh frame: the driver's clock was moved to now first
  setScrollDriver(null);
});

it("resetVelocity starts the speed at 0 from the current position (no spike after a restore)", async () => {
  const { startLoop, resetVelocity } = await import("./loop.client");
  const { createStageStore } = await import("./store");
  const store = createStageStore();
  startLoop(store);
  step(16);
  (window as { scrollY: number }).scrollY = 5000; // a restore jumped the page
  resetVelocity();
  step(32);
  expect(store.getState().scroll).toMatchObject({ y: 5000, vel: 0 });
});

it("brings the speed to exactly 0 once the page stops (cards settle flat), after a real scroll", async () => {
  const { startLoop } = await import("./loop.client");
  const { createStageStore } = await import("./store");
  const store = createStageStore();
  startLoop(store);
  let t = 16;
  for (const y of [0, 120, 260, 380, 450, 480]) {
    (window as { scrollY: number }).scrollY = y;
    step((t += 16));
  }
  expect(store.getState().scroll.vel).toBeGreaterThan(1);
  let frames = 0;
  while (store.getState().scroll.vel !== 0 && frames < 200) {
    step((t += 16));
    frames++;
  }
  expect(store.getState().scroll.vel).toBe(0);
  expect(frames).toBeLessThan(40);
});
