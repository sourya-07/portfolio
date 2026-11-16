// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let queued: FrameRequestCallback | null = null;
let t = 0;
const step = () => {
  const cb = queued;
  queued = null;
  cb?.((t += 16));
};
let pinned = true;
let reduced = false;

beforeEach(() => {
  vi.resetModules();
  queued = null;
  pinned = true;
  reduced = false;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce") ? reduced : pinned,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  document.documentElement.className = "js";
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  document.body.innerHTML = "";
});

async function setup(tier: "high" | "medium" | "still") {
  const pics = [0, 1, 2].map(() => document.body.appendChild(document.createElement("div")));
  const { createStageStore } = await import("./store");
  const store = createStageStore();
  store.setState({ tier });
  const { startLoop } = await import("./loop.client");
  startLoop(store);
  const { startCardLean } = await import("./cardLean.client");
  const stop = startCardLean(pics, store);
  return { pics, stop };
}

it("leans alternate cards with the scroll speed on High in the pinned layout, then settles flat", async () => {
  const { pics, stop } = await setup("high");
  step();
  expect(pics[0]!.style.transform).toBe("");
  (window as { scrollY: number }).scrollY = 200; // vel 50 -> lean clamps at 4.5
  step();
  expect(pics[0]!.style.transform).toBe("skewY(4.50deg)");
  expect(pics[1]!.style.transform).toBe("skewY(-4.50deg)");
  expect(pics[2]!.style.transform).toBe("skewY(4.50deg)");
  for (let i = 0; i < 60; i++) step(); // the page stands still
  expect(pics.map((p) => p.style.transform)).toEqual(["", "", ""]);
  (window as { scrollY: number }).scrollY = 100; // scrolling up leans the other way
  step();
  expect(pics[0]!.style.transform).toBe("skewY(-2.25deg)");
  stop();
  expect(pics[0]!.style.transform).toBe("");
});

it("never leans on Medium, in the stacked layout, or under reduced motion", async () => {
  for (const c of [{ tier: "medium" as const }, { tier: "high" as const, pinned: false }, { tier: "high" as const, reduced: true }]) {
    vi.resetModules();
    pinned = c.pinned ?? true;
    reduced = c.reduced ?? false;
    (window as { scrollY: number }).scrollY = 0;
    const { pics, stop } = await setup(c.tier);
    step();
    (window as { scrollY: number }).scrollY = 400;
    step();
    expect(pics[0]!.style.transform, JSON.stringify(c)).toBe("");
    stop();
    (await import("./loop.client")).stopLoop();
    document.body.innerHTML = "";
  }
});
