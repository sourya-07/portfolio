import { nextVelocity } from "./motion";
import { stageStore, type StageStore } from "./store";

// The one frame loop (brief 4d; the demo's loop() + the top of tick() in design/demo/src/app.js).
// It owns requestAnimationFrame for the whole visit. Each frame, in this order:
//   1. Lenis's raf (when Lenis is on),
//   2. the store's scroll fields: y = scrollY, vel += ((y - lastY) - vel) * 0.25 (the demo's numbers),
//      snapped to 0 below 0.05 px per frame so the page really comes to rest (lib/motion.ts),
//   3. the registered ticks: every "dom" tick (page effects), then every "draw" tick (3D last).
// It pauses while the tab is hidden. Window size is read once per resize, on the next frame
// (a resize burst becomes one remeasure), and handed to the ticks with `resized: true`.
// Phases 6b–6e add their DOM and 3D parts with registerTick(); nothing here changes for them.
// The next frame is requested first, so an exception anywhere in a frame cannot stop the loop.

/** What the loop drives each frame before reading the scroll: Lenis (set by scroll.client.ts), or nothing. */
export interface ScrollDriver {
  raf(time: number): void;
  /** Lenis's own clock (ms). Set to `now` on a fresh frame so a hidden tab does not become one huge time step. */
  time: number;
}

export interface Frame {
  /** rAF timestamp (ms). */
  now: number;
  /** Real time since the previous frame (ms); 0 on the first frame after a start or resume. */
  ms: number;
  /** Seconds since the previous frame, capped at 0.05 like the demo. */
  dt: number;
  /** First frame after the loop started or the tab came back. */
  fresh: boolean;
  /** Viewport size in CSS pixels, measured on load and after each resize. */
  W: number;
  H: number;
  /** The window was resized since the previous frame. */
  resized: boolean;
}

export type Tick = (f: Frame) => void;
export type TickPhase = "dom" | "draw";

const ticks: Record<TickPhase, Set<Tick>> = { dom: new Set(), draw: new Set() };
let store: StageStore = stageStore;
let driver: ScrollDriver | null = null;
let raf = 0,
  prev = 0,
  fresh = true,
  running = false,
  resized = false,
  W = 0,
  H = 0,
  lastY = 0,
  vel = 0;

function measure() {
  W = window.innerWidth;
  H = window.innerHeight;
}

function runTicks(set: Set<Tick>, f: Frame) {
  for (const t of set) {
    try {
      t(f);
    } catch (err) {
      // one broken effect must not stop the others or the loop
      set.delete(t);
      console.error("A frame tick failed and was removed.", err);
    }
  }
}

function frame(now: number) {
  raf = 0;
  if (!running || document.hidden) return;
  raf = requestAnimationFrame(frame);
  const ms = fresh ? 0 : now - prev;
  prev = now;
  const dt = Math.min(0.05, ms / 1000);
  if (driver) {
    if (fresh) driver.time = now;
    driver.raf(now);
  }
  const y = window.scrollY;
  vel = nextVelocity(vel, y - lastY);
  lastY = y;
  store.setState((s) => ({ scroll: { ...s.scroll, y, vel } }));
  const wasResized = resized;
  if (resized) {
    measure();
    resized = false;
  }
  const f: Frame = { now, ms, dt, fresh, W, H, resized: wasResized };
  fresh = false;
  runTicks(ticks.dom, f);
  runTicks(ticks.draw, f);
}

function schedule() {
  if (running && !raf && !document.hidden) {
    fresh = true;
    raf = requestAnimationFrame(frame);
  }
}

const onResize = () => {
  resized = true;
};
const onVisibility = () => {
  if (document.hidden) {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  } else schedule();
};

/** Starts the loop (idempotent). Returns a function that stops it. */
export function startLoop(s: StageStore = stageStore): () => void {
  if (!running) {
    running = true;
    store = s;
    measure();
    lastY = window.scrollY;
    vel = 0;
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    schedule();
  }
  return stopLoop;
}

export function stopLoop(): void {
  if (!running) return;
  running = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  window.removeEventListener("resize", onResize);
  document.removeEventListener("visibilitychange", onVisibility);
}

/**
 * Adds a tick, called every frame in its phase ("dom" first, "draw" last), in the order added.
 * Starts the loop if it is not running. Returns a function that removes the tick.
 */
export function registerTick(fn: Tick, phase: TickPhase = "dom"): () => void {
  ticks[phase].add(fn);
  startLoop();
  return () => {
    ticks[phase].delete(fn);
  };
}

/** Sets (or clears) what the loop drives before reading the scroll each frame. */
export function setScrollDriver(d: ScrollDriver | null): void {
  driver = d;
}

/**
 * Forgets the scroll speed: the next frame starts from the current position at speed 0.
 * Called after a jump that is not the visitor scrolling (route-change restore, in-page link), so
 * effects that follow the speed (card lean, 6b) do not spike on arrival.
 */
export function resetVelocity(): void {
  lastY = window.scrollY;
  vel = 0;
  store.setState((s) => ({ scroll: { ...s.scroll, y: lastY, vel: 0 } }));
}

/** The current viewport size as the loop measured it. */
export function viewport(): { W: number; H: number } {
  return { W, H };
}
