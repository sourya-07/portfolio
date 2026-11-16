// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// The 3D mount's draw tick with a stand-in stage (jsdom has no WebGL): what is drawn each frame,
// the tier steps, and the error paths. The frame loop runs on a hand-driven requestAnimationFrame.

const stage = { rebuild: vi.fn(), rebuildDark: vi.fn(), applyPalette: vi.fn(), resize: vi.fn(), frame: vi.fn(), cheer: vi.fn(), endCheer: vi.fn(), handoff: vi.fn(), mailInput: vi.fn(), mailWantsBoxes: vi.fn(() => true), dispose: vi.fn() };
// the glass's reduced-motion dip (stage.fading): a getter, kept out of Object.values so the mockReset loop skips it
let fading = false;
Object.defineProperty(stage, "fading", { get: () => fading, enumerable: false });
// phase 9a: the first frame's shader programs are compiled (stage.ready), a getter like `fading`
let ready = true;
Object.defineProperty(stage, "ready", { get: () => ready, enumerable: false });
vi.mock("../three/stage.client", () => ({ createStage: () => stage }));

let queued: FrameRequestCallback | null = null;
let now = 0;
const step = (ms = 16) => {
  now += ms;
  const cb = queued;
  queued = null;
  cb?.(now);
};
let heroTop = 100;

beforeEach(() => {
  vi.resetModules();
  for (const f of Object.values(stage)) f.mockReset();
  queued = null;
  now = 0;
  heroTop = 100;
  fading = false;
  ready = true;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  document.body.className = "";
  document.documentElement.className = "js";
  document.body.innerHTML = `<div id="heroWindow"></div>`;
  const hero = document.getElementById("heroWindow")!;
  hero.getBoundingClientRect = () => ({ left: 72, top: heroTop, width: 1296, height: 810, right: 1368, bottom: heroTop + 810 }) as DOMRect;
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 900 });
});

/** Every mount a test starts; afterEach unmounts what the test left, so no listener leaks into the next test. */
const mounted: (() => void)[] = [];

afterEach(async () => {
  while (mounted.length) mounted.pop()!();
  (await import("./loop.client")).stopLoop();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

async function start(search: string, before: { loaderWipe?: number } = {}) {
  window.history.replaceState(null, "", `/${search}`);
  const { mount } = await import("../three/mount.client");
  const { createStageStore } = await import("./store");
  const store = createStageStore();
  store.setState(before);
  const stop = mount(store);
  let done = false;
  const unmount = () => {
    if (done) return;
    done = true;
    stop();
  };
  mounted.push(unmount);
  return { store, unmount };
}

it("phase 9a: the first frame waits, canvas hidden, while its shader programs compile in the background, then draws", async () => {
  ready = false;
  await start("?tier=high");
  step();
  step();
  expect(stage.frame).not.toHaveBeenCalled();
  expect(document.getElementById("gl")!.style.visibility).toBe("hidden");
  expect(document.documentElement.classList.contains("scene")).toBe(false);
  ready = true;
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  expect(document.getElementById("gl")!.style.visibility).toBe("");
});

it("phase 9a: the wait has a limit (1 s after creation): the first frame then draws anyway", async () => {
  ready = false;
  let t = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => t);
  await start("?tier=high");
  t += 999;
  step();
  expect(stage.frame).not.toHaveBeenCalled();
  t += 1;
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
});

it("phase 9a: once a frame is drawn the wait never holds a frame again (a later rebuild compiles at its own draw)", async () => {
  await start("?tier=high");
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  ready = false;
  step();
  step();
  expect(stage.frame).toHaveBeenCalledTimes(3);
});

it("draws every frame from the rects measured in that frame, and skips only the draw while the hero is off screen", async () => {
  await start("?tier=high");
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  heroTop = -810; // bottom exactly at 0: off screen
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  expect(document.getElementById("gl")!.style.visibility).toBe("hidden");
  heroTop = -809; // one pixel back on screen: drawn in this same frame
  step();
  expect(stage.frame).toHaveBeenCalledTimes(2);
  expect(stage.frame.mock.calls[1]![1]).toEqual({ x: 72, y: -809, w: 1296, h: 810 });
  expect(document.getElementById("gl")!.style.visibility).toBe("");
});

it("under reduced motion redraws only when the hero box moved (or the window was resized)", async () => {
  await start("?tier=high&motion=reduced");
  step();
  step();
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  expect(stage.frame.mock.calls[0]![0]).toBe(0); // frozen: dt 0
  heroTop = 96; // e.g. the web font swapped in and moved the window
  step();
  expect(stage.frame).toHaveBeenCalledTimes(2);
  window.dispatchEvent(new Event("resize"));
  step();
  expect(stage.resize).toHaveBeenCalledTimes(1);
  expect(stage.frame).toHaveBeenCalledTimes(3);
});

it("under reduced motion keeps drawing while the glass's dip through the dark runs, then holds again", async () => {
  await start("?tier=high&motion=reduced");
  step();
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  fading = true; // the page crossed p 0.9: the 520 ms dip plays on the clock, nothing else moved
  step();
  step();
  expect(stage.frame).toHaveBeenCalledTimes(3);
  expect(stage.frame.mock.calls[2]![0]).toBe(0); // still frozen: dt 0
  fading = false; // the dip ended (its last frame was drawn above)
  step();
  step();
  expect(stage.frame).toHaveBeenCalledTimes(3);
});

it("dark mode (K5): a themechange sets the stage's colours in place and redraws a frozen page once; unmount stops listening", async () => {
  const { unmount } = await start("?tier=high&motion=reduced");
  step();
  step();
  expect(stage.frame).toHaveBeenCalledTimes(1);
  const f0 = stage.frame.mock.calls.length;
  document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: "dark" } }));
  const all = stage.applyPalette.mock.calls.length;
  expect(all).toBe(1); // only this test's mount listens
  expect(stage.rebuild).not.toHaveBeenCalled(); // never a rebuild for a flip
  // drawn at once, inside the event (the view transition's update): the fade's new picture has the new 3D colours
  const f1 = stage.frame.mock.calls.length;
  expect(f1).toBeGreaterThan(f0);
  expect(stage.frame.mock.calls.at(-1)![7]).toBe(true); // marked as a redraw: the loop keeps its scroll pace
  expect(stage.frame.mock.calls[f0 - 1]![7]).toBe(false); // a frame of the loop is not
  expect(stage.frame.mock.invocationCallOrder.at(-1)).toBeGreaterThan(stage.applyPalette.mock.invocationCallOrder[0]!);
  step();
  step();
  expect(stage.frame.mock.calls.length).toBe(f1); // frozen: that was the one still redraw
  unmount();
  document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: "light" } }));
  expect(stage.applyPalette.mock.calls.length).toBe(all); // nobody listens any more
});

it("steps 2 → 1.5 (resize only), → Medium (dark scene + resize, hero kept), → Still (teardown); never back up", async () => {
  const { store } = await start("?tier=high");
  expect(store.getState()).toMatchObject({ tier: "high", pixelRatio: 2 });
  /** Runs frames of `ms` until the tier/pixel ratio changes; checks the step's resize is drawn over in that same frame. */
  const runUntilStep = (ms: number, max: number) => {
    const was = `${store.getState().tier}@${store.getState().pixelRatio}`;
    for (let i = 0; i < max; i++) {
      stage.resize.mockClear();
      stage.frame.mockClear();
      step(ms);
      if (`${store.getState().tier}@${store.getState().pixelRatio}` !== was) {
        if (store.getState().tier !== "still") {
          // the resize clears the canvas, so a draw must follow it in the same frame (no blank frame)
          expect(stage.resize).toHaveBeenCalledTimes(1);
          expect(stage.frame.mock.invocationCallOrder[0]).toBeGreaterThan(stage.resize.mock.invocationCallOrder[0]!);
        }
        return i + 1;
      }
    }
    return null;
  };
  expect(runUntilStep(40, 200)).toBeGreaterThan(150); // 25 fps: three 2 s windows
  expect(store.getState()).toMatchObject({ tier: "high", pixelRatio: 1.5 });
  expect(stage.rebuildDark).not.toHaveBeenCalled();
  expect(runUntilStep(40, 200)).not.toBeNull();
  expect(store.getState()).toMatchObject({ tier: "medium", pixelRatio: 1.25 });
  expect(stage.rebuildDark).toHaveBeenCalledTimes(1);
  expect(stage.rebuild).not.toHaveBeenCalled();
  expect(runUntilStep(40, 200)).toBeNull(); // 25 fps is fine for Medium
  expect(runUntilStep(50, 200)).not.toBeNull(); // 20 fps
  expect(store.getState()).toMatchObject({ tier: "still", frozen: true });
  expect(document.getElementById("gl")).toBeNull();
  expect(stage.dispose).toHaveBeenCalledTimes(1);
  // the floor holds for the next mount in this visit (e.g. back on "/" after a project page)
  const again = await import("../three/mount.client");
  const { createStageStore } = await import("./store");
  const s2 = createStageStore();
  again.mount(s2);
  expect(s2.getState().tier).toBe("still");
});

it("an error in resize drops to Still with body.no3d", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { store } = await start("?tier=high");
  step();
  stage.resize.mockImplementation(() => {
    throw new Error("context lost");
  });
  window.dispatchEvent(new Event("resize"));
  step();
  expect(document.body.classList.contains("no3d")).toBe(true);
  expect(document.getElementById("gl")).toBeNull();
  expect(store.getState().tier).toBe("still");
  expect(console.warn).toHaveBeenCalledTimes(1);
});

it("phase 6h: a lost WebGL context drops to Still, and the page's grounds come back (html.loop-on goes)", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  Object.defineProperty(stage, "painting", { configurable: true, get: () => true });
  try {
    const { store } = await start("?tier=high");
    step();
    expect(document.documentElement.classList.contains("loop-on")).toBe(true);
    document.getElementById("gl")!.dispatchEvent(new Event("webglcontextlost"));
    expect(document.documentElement.classList.contains("loop-on")).toBe(false);
    expect(document.documentElement.dataset.loop).toBeUndefined();
    expect(document.body.classList.contains("no3d")).toBe(true);
    expect(document.getElementById("gl")).toBeNull();
    expect(store.getState().tier).toBe("still");
    step();
    expect(stage.frame).toHaveBeenCalledTimes(1); // nothing is drawn after the loss
  } finally {
    delete (stage as { painting?: boolean }).painting;
  }
});

it("phase 6h: no 3D on the first mount (creation fails) takes the glass flag back; once something was drawn it stays", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  document.documentElement.dataset.glass = "on";
  await start("?tier=high&debug=throw");
  expect(document.body.classList.contains("no3d")).toBe(true);
  expect(document.documentElement.dataset.glass).toBeUndefined();

  vi.resetModules();
  document.body.classList.remove("no3d");
  document.body.innerHTML = `<div id="heroWindow"></div>`;
  document.getElementById("heroWindow")!.getBoundingClientRect = () => ({ left: 72, top: 100, width: 1296, height: 810, right: 1368, bottom: 910 }) as DOMRect;
  document.documentElement.dataset.glass = "on";
  await start("?tier=high");
  step();
  stage.resize.mockImplementation(() => {
    throw new Error("lost");
  });
  window.dispatchEvent(new Event("resize"));
  step();
  expect(document.body.classList.contains("no3d")).toBe(true);
  expect(document.documentElement.dataset.glass).toBe("on"); // drawn already: the run keeps its height
  delete document.documentElement.dataset.glass;
});

it("phase 6h: a reduced-motion change mid-visit freezes the 3D through the store, and lets it move again", async () => {
  let onChange: ((e: { matches: boolean }) => void) | null = null;
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => {
      if (q.includes("reduced-motion")) onChange = fn;
    },
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  window.history.replaceState(null, "", "/?tier=high");
  const { initEnv, reducedMotionNow } = await import("./env.client");
  const { stageStore } = await import("./store");
  initEnv();
  stageStore.setState({ tier: "high", frozen: false });
  expect(onChange).not.toBeNull();
  onChange!({ matches: true });
  expect(stageStore.getState().frozen).toBe(true);
  expect(reducedMotionNow()).toBe(true);
  onChange!({ matches: false });
  expect(stageStore.getState().frozen).toBe(false);
  stageStore.setState({ tier: "still" });
  onChange!({ matches: false });
  expect(stageStore.getState().frozen).toBe(true); // the Still tier stays frozen
});

it("the loader's wipe starts the hero hand-off once, only while the hero window is on screen and the wipe is fresh", async () => {
  const { store } = await start("?tier=high");
  step();
  store.setState({ loaderWipe: performance.now() });
  expect(stage.handoff).toHaveBeenCalledTimes(1);
  expect(stage.handoff.mock.calls[0]![0]).toBeLessThan(0.05); // age in seconds
  store.setState({ loaderWipe: performance.now() - 500 }); // too old: skipped
  expect(stage.handoff).toHaveBeenCalledTimes(1);
  heroTop = -900;
  store.setState({ loaderWipe: performance.now() });
  expect(stage.handoff).toHaveBeenCalledTimes(1);
});

it("a wipe that began up to 200 ms before the stage existed still plays, with its age; an older one does not", async () => {
  await start("?tier=high", { loaderWipe: performance.now() - 80 });
  expect(stage.handoff).toHaveBeenCalledTimes(1);
  expect(stage.handoff.mock.calls[0]![0]).toBeGreaterThanOrEqual(0.08);
  expect(stage.handoff.mock.calls[0]![0]).toBeLessThan(0.2);
  (await import("./loop.client")).stopLoop();
  stage.handoff.mockReset();
  vi.resetModules();
  await start("?tier=high", { loaderWipe: performance.now() - 400 });
  expect(stage.handoff).not.toHaveBeenCalled();
});

it("never starts the hand-off while frozen (reduced motion)", async () => {
  const { store } = await start("?tier=high&motion=reduced", { loaderWipe: performance.now() });
  store.setState({ loaderWipe: performance.now() + 1 });
  expect(stage.handoff).not.toHaveBeenCalled();
});

it("the pointer leaving the page (pointerleave on the root element) clears it", async () => {
  const { store } = await start("?tier=high");
  store.setState({ pointer: { x: 500, y: 400 } });
  document.documentElement.dispatchEvent(new Event("pointerleave"));
  expect(store.getState().pointer.x).toBe(-9999);
});

it("touch: a drag moves the pointer through passive listeners; lifting the last finger lets it go", async () => {
  const { store } = await start("?tier=high");
  const touch = (type: string, pts: { clientX: number; clientY: number }[]) => {
    const e = new Event(type) as Event & { touches: unknown };
    Object.defineProperty(e, "touches", { value: pts });
    window.dispatchEvent(e);
  };
  touch("touchstart", [{ clientX: 300, clientY: 400 }]);
  expect(store.getState().pointer).toEqual({ x: 300, y: 400 });
  touch("touchmove", [{ clientX: 320, clientY: 380 }]);
  expect(store.getState().pointer).toEqual({ x: 320, y: 380 });
  touch("touchend", []);
  expect(store.getState().pointer.x).toBe(-9999);
});

it("cheer() reaches the stage once per call and never waits for it; the stage's clock ends it", async () => {
  const { cheer } = await import("./cheer");
  const { store } = await start("?tier=high");
  cheer(store);
  expect(stage.cheer).toHaveBeenCalledTimes(1);
  cheer(store);
  expect(stage.cheer).toHaveBeenCalledTimes(2);
  expect(stage.endCheer).not.toHaveBeenCalled();
});

it("frozen (reduced motion): the cheer pose is one still redraw, ended after 4 s by a second one; teardown clears the timer", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  try {
    const { cheer } = await import("./cheer");
    const { store, unmount } = await start("?tier=high&motion=reduced");
    step();
    step();
    expect(stage.frame).toHaveBeenCalledTimes(1); // frozen: nothing new to draw
    cheer(store);
    expect(stage.cheer).toHaveBeenCalledTimes(1);
    step();
    expect(stage.frame).toHaveBeenCalledTimes(2); // the cheer pose, drawn once
    step();
    expect(stage.frame).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(3999);
    expect(stage.endCheer).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(stage.endCheer).toHaveBeenCalledTimes(1);
    step();
    expect(stage.frame).toHaveBeenCalledTimes(3); // back to the wave, drawn once
    step();
    expect(stage.frame).toHaveBeenCalledTimes(3);
    cheer(store);
    unmount();
    vi.advanceTimersByTime(5000);
    expect(stage.endCheer).toHaveBeenCalledTimes(1); // the timer died with the stage
  } finally {
    vi.useRealTimers();
  }
});

it("cheer() with no stage (Still tier) only writes the store", async () => {
  const { cheer } = await import("./cheer");
  const { store } = await start("?tier=still");
  cheer(store);
  expect(store.getState().cheerAt).toBeGreaterThan(0);
  expect(stage.cheer).not.toHaveBeenCalled();
});
