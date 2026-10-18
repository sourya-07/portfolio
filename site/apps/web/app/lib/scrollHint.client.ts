import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { stageStore, type StageStore } from "./store";

// The hero's scroll hint (phase 6g idea 7, the demo's scrollHint): a tiny token slides down a short line three
// times (CSS, `.go`), then rests. It starts once the page is uncovered (800 ms after the loader's wipe began,
// the demo's 1.9 s from the start; 500 ms after start when there is no loader) and stops at the first scroll
// past 8 px. Read from the frame loop: no scroll listener. Never under reduced motion; small phones hide it (CSS).

/** ms after the loader's wipe began, and after start without a loader. */
export const HINT_AFTER_WIPE_MS = 800;
export const HINT_NO_LOADER_MS = 500;

export function startScrollHint(el: HTMLElement, store: StageStore = stageStore): () => void {
  if (initEnv().reducedMotion) return () => {};
  const loader = document.getElementById("loader");
  const waitsForWipe = !!loader && getComputedStyle(loader).display !== "none" && !store.getState().loaderWipe;
  let t0 = 0,
    going = false,
    off: (() => void) | null = null;
  const stop = () => {
    off?.();
    off = null;
    el.classList.remove("go");
  };
  off = registerTick((f) => {
    const s = store.getState();
    if (s.scroll.y > 8) return stop();
    if (going) return;
    if (!t0) {
      if (waitsForWipe && !s.loaderWipe) return;
      t0 = waitsForWipe ? s.loaderWipe + HINT_AFTER_WIPE_MS : f.now + HINT_NO_LOADER_MS;
    }
    if (f.now >= t0) {
      going = true;
      el.classList.add("go");
    }
  });
  return stop;
}
