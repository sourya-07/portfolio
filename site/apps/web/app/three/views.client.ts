import type { Rect } from "./hero.client";

// Views: the page rectangles the stage draws into. Rects are read in the frame tick only (once per
// frame per element), never in scroll handlers. Rule from the demo's tick(): a box is drawn while
// any part of it is on screen (bottom > 0 && top < H).

export type { Rect };

/** On-screen rect of `el` in CSS pixels from the top-left, or null when it is off screen. */
export function viewRect(el: Element | null, H: number = window.innerHeight): Rect | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < H ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
}

/** Everything stage.frame() needs for the dark scene (laptop screen → The run → contact). */
export interface DarkView {
  rect: Rect;
  /** Progress through The run, 0..1. */
  p: number;
  /** How far the contact section has come in, 0..1. */
  c: number;
  /** min(1, W / screen width) and min(1, H / screen height): how much of the screen fills the window. */
  fx: number;
  fy: number;
}

/**
 * Hook for the dark scene's view. Phase 6d-1 computes it each frame from the laptop transform
 * (the demo's tick: cx, cy, sw, sh) and registers it here; until then nothing dark is drawn.
 * The source is called once per frame inside the draw tick and returns null while The run is not entered.
 */
export type DarkViewSource = () => DarkView | null;

let darkSource: DarkViewSource | null = null;

/** Registers the dark view source; returns a function that removes it again. */
export function setDarkView(source: DarkViewSource): () => void {
  darkSource = source;
  return () => {
    if (darkSource === source) darkSource = null;
  };
}

export function darkView(): DarkView | null {
  return darkSource ? darkSource() : null;
}

/** True when two rects are equal (a frozen scene is redrawn only when its box moved). */
export function sameRect(a: Rect | null, b: Rect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}
