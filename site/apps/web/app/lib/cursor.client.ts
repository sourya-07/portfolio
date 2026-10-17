import { CURSOR_MEDIA, cursorKind, followShare, followStep, type CursorKind } from "./cursor";
import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { stageStore, type StageStore } from "./store";

// The custom cursor (phase 6j; the demo's `cursor`, final-picks snapshot src/extras.js, with its numbers): a dot on the
// pointer and a ring that trails it; over links and buttons the ring grows and the dot shrinks; pressing shrinks the
// ring; over a project (`data-cursor="view"`) the amber "View" disc takes their place; text fields keep the system's
// I-beam; it hides when the pointer leaves the window. Mouse only (CURSOR_MEDIA); reduced motion: the ring does not lag.
// Focus outlines are not touched. One transform each per frame, and only while the pointer or the ring is moving. What
// is under the pointer is read from the pointer event; after the page scrolls under a still pointer it is looked up
// again a few times (read from the frame loop's scroll position: no scroll listener). Returns a function that undoes it.

export interface CursorHandle {
  /** Looks up what is under a still pointer again over the next few frames (after a route change or the card fly). */
  recheck: () => void;
  stop: () => void;
}

/** How many frames recheck() covers (looking every second frame). */
export const RECHECK_FRAMES = 6;

export function startCursor(box: HTMLElement, store: StageStore = stageStore): CursorHandle {
  const html = document.documentElement;
  const dot = box.querySelector<HTMLElement>(".cur-dot"),
    ring = box.querySelector<HTMLElement>(".cur-ring"),
    view = box.querySelector<HTMLElement>(".cur-view");
  if (!dot || !ring || !view) return { recheck: () => {}, stop: () => {} };
  const reduced = initEnv().reducedMotion;
  const fine = matchMedia(CURSOR_MEDIA);
  let on = false,
    moved = false,
    x = -100,
    y = -100,
    rx = -100,
    ry = -100,
    recheck = 0,
    n = 0,
    soon = 0,
    lastY = store.getState().scroll.y,
    lastDot = "",
    lastRing = "",
    kind: CursorKind | null = null;

  const setKind = (k: CursorKind) => {
    if (k !== kind) {
      kind = k;
      box.dataset.k = k;
    }
  };
  const onMove = (e: PointerEvent) => {
    if (!on || e.pointerType !== "mouse") return;
    x = e.clientX;
    y = e.clientY;
    if (!moved) {
      moved = true;
      rx = x;
      ry = y;
      html.classList.add("cur-on");
    }
    box.classList.remove("out");
    setKind(cursorKind(e.target));
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse") box.classList.add("down");
  };
  const onUp = () => box.classList.remove("down");
  const onOut = () => {
    box.classList.add("out");
    box.classList.remove("down");
  };

  function apply() {
    on = fine.matches;
    if (!on) {
      html.classList.remove("cur-on");
      moved = false;
    }
  }

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  html.addEventListener("mouseleave", onOut);
  window.addEventListener("blur", onOut);
  fine.addEventListener("change", apply);
  apply();

  const off = registerTick((f) => {
    if (!on || !moved) return;
    const sy = store.getState().scroll.y;
    if (sy !== lastY) {
      lastY = sy;
      recheck = 2;
    }
    // the page moved under a still pointer
    if (recheck && ++n % 8 === 0) {
      recheck--;
      setKind(cursorKind(document.elementFromPoint(x, y)));
    }
    // the page under a still pointer changed (a route change, the card fly ending)
    if (soon && --soon % 2 === 0) setKind(cursorKind(document.elementFromPoint(x, y)));
    [rx, ry] = followStep(rx, ry, x, y, followShare(f.dt, reduced));
    const d = `translate3d(${x}px, ${y}px, 0)`,
      r = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    if (d !== lastDot) dot.style.transform = lastDot = d;
    if (r !== lastRing) {
      lastRing = r;
      ring.style.transform = r;
      view.style.transform = r;
    }
  });

  const stop = () => {
    off();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    html.removeEventListener("mouseleave", onOut);
    window.removeEventListener("blur", onOut);
    fine.removeEventListener("change", apply);
    html.classList.remove("cur-on");
    box.classList.remove("out", "down");
    delete box.dataset.k;
    for (const el of [dot, ring, view]) el.style.transform = "";
  };
  return {
    recheck: () => {
      soon = RECHECK_FRAMES;
    },
    stop,
  };
}
