// Phase 9b: a phone's toolbar. On iOS Safari and Chrome Android the address bar collapses and comes back while the page
// scrolls, so innerHeight changes by about 50-110 px with nothing else changing. Scroll maths that divides by the window
// height (the run's progress, the contact's arrival, the Experience pile) would then jump under the reader's finger, and
// the 3D loop would be built again. These rules tell such a toolbar step from a real resize.
// Touch only: a mouse-and-window device has no moving toolbar, and there the pinned layout must follow every resize.

/** The largest height-only change (CSS px) that is taken to be the toolbar, not a resize. */
export const TOOLBAR_BAND = 140;

/**
 * True when a window (w, h) is a toolbar step away from (w0, h0), the size something was built for: same width, height
 * within the band (the same height too: the toolbar went and came back).
 */
export function toolbarStep(w0: number, h0: number, w: number, h: number, touch: boolean): boolean {
  return touch && w === w0 && Math.abs(h - h0) <= TOOLBAR_BAND;
}

export interface Steady {
  /** The width the height below belongs to. */
  w: number;
  /** The height scroll maths uses. */
  h: number;
}

/**
 * The height scroll maths should use. With a touch pointer it holds still through toolbar steps: it starts at the larger
 * of the window and the tall viewport (`tall`, CSS 100lvh: the window with the toolbar collapsed) and only grows within
 * the band; a new width or a change beyond the band starts again. Without touch it is simply the window height.
 */
export function steadyHeight(prev: Steady | null, w: number, h: number, tall: number, touch: boolean): Steady {
  if (!touch) return { w, h };
  if (!prev || prev.w !== w || Math.abs(h - prev.h) > TOOLBAR_BAND) {
    // the tall viewport counts only when it is a toolbar away (it can be anything where lvh is unknown)
    return { w, h: tall > h && tall - h <= TOOLBAR_BAND ? tall : h };
  }
  return h > prev.h ? { w, h } : prev;
}

let held: Steady | null = null;
let tallFor = -1,
  tall = 0;

/** The tall viewport (100lvh, 100vh where lvh is not known) in CSS px, measured once per width. Client only. */
function tallViewport(w: number): number {
  if (w === tallFor) return tall;
  tallFor = w;
  const probe = document.createElement("div");
  // the CSSOM, not a style attribute (the CSP allows none); an unknown unit leaves the 100vh in place
  probe.style.position = "fixed";
  probe.style.visibility = "hidden";
  probe.style.pointerEvents = "none";
  probe.style.height = "100vh";
  probe.style.height = "100lvh";
  document.body.appendChild(probe);
  tall = probe.offsetHeight;
  probe.remove();
  return tall;
}

/** A touch pointer (the devices with a moving toolbar). Client only. */
let coarse: MediaQueryList | null | undefined;
/** True on a touch screen. The MediaQueryList is made once (this runs every run/deck frame). */
export const touchNow = (): boolean => {
  if (coarse === undefined) coarse = typeof matchMedia === "function" ? matchMedia("(pointer: coarse)") : null;
  return !!coarse?.matches;
};

/** The window height for scroll maths this frame (see steadyHeight). Client only. */
export function scrollHeight(w: number = window.innerWidth, h: number = window.innerHeight): number {
  const touch = touchNow();
  held = steadyHeight(held, w, h, touch ? tallViewport(w) : h, touch);
  return held.h;
}

/** Tests only: forget what was held. */
export function resetScrollHeight(): void {
  held = null;
  tallFor = -1;
}

/**
 * The vertical field of view that keeps a scene built for a window `builtH` px high at the same size in pixels in a window
 * `h` px high (a toolbar step: nothing is rebuilt, nothing grows or shrinks).
 */
export function keepScaleFov(fov: number, h: number, builtH: number): number {
  if (h === builtH || builtH <= 0) return fov;
  const half = (fov * Math.PI) / 360;
  return (Math.atan(Math.tan(half) * (h / builtH)) * 360) / Math.PI;
}
