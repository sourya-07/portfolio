// Small pure formulas of the page effects, ported with the demo's numbers (design/demo/src/app.js, tick()).
// Safe on the server and in tests: nothing here touches the DOM.

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Below this (px per frame) the smoothed scroll speed counts as stopped and snaps to 0. */
export const VEL_STOP = 0.05;

/**
 * Next smoothed scroll speed (px per frame): the demo's vel += ((y - lastY) - vel) * 0.25, snapped to 0
 * once it falls below VEL_STOP so effects that follow the speed really settle when the page is still
 * (without the snap it only approaches 0 and the cards would keep a hair of lean).
 */
export function nextVelocity(vel: number, dy: number): number {
  const v = vel + (dy - vel) * 0.25;
  return Math.abs(v) < VEL_STOP ? 0 : v;
}

/** M9: card lean in degrees for a scroll speed, as the demo: clamp(vel * 0.09, -4.5, 4.5). */
export function cardLean(vel: number): number {
  return Math.max(-4.5, Math.min(4.5, vel * 0.09));
}

/** The skewY written on card `i` for a lean (alternating by index, two decimals), or "" for no transform. */
export function leanTransform(lean: number, i: number): string {
  return lean ? `skewY(${(i % 2 ? -lean : lean).toFixed(2)}deg)` : "";
}

/** M7: how much of the ribbon is drawn, from the About section's box: clamp01((H * 0.85 - top) / (height * 0.95)). */
export function ribbonProgress(H: number, top: number, height: number): number {
  return clamp01((H * 0.85 - top) / (height * 0.95));
}

/** The demo's smoothstep (three/math.client.ts `smooth`, copied here so the DOM effects stay free of the 3D modules). */
export function smooth(a: number, b: number, v: number): number {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// ---- M8: the hero token lands in the Experience deck (PLAN 1.1 row M8; lib/deck.ts tokenLook) ----

/** The approach starts when the slot row is this far (px) inside the window's bottom edge, so its first frame is seen. */
export const APPROACH_LEAD = 110;

/**
 * How far the approach to the pin has come, measured from the slot row itself: `rest` is the row's top
 * inside the sticky box (where it stays once pinned). 0 when the row is APPROACH_LEAD px inside the
 * window's bottom edge; 1 exactly when the section pins (top = 0), so the hand-over is unchanged:
 * a = clamp01((H - lead - (top + rest)) / (H - lead - rest)).
 */
export function approachProgress(top: number, rest: number, H: number, lead = APPROACH_LEAD): number {
  const span = H - lead - rest;
  if (span <= 0) return top <= 0 ? 1 : 0; // a window too short for an approach: just the pinned state
  return clamp01((H - lead - (top + rest)) / span);
}

// ---- The run (PLAN 1.1 rows M12–M15; the demo's tick(), design/demo/src/app.js lines 266–302) ----

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Progress through The run: clamp01(-runTop / (runHeight - H)). */
export function runProgress(top: number, height: number, H: number): number {
  return clamp01(-top / (height - H));
}

/** Reduced motion: two held poses, no travel. 1 once the contact section's top is above 0.6 H, else 0.37. */
export function runProgressReduced(contactTop: number, H: number): number {
  return contactTop < H * 0.6 ? 1 : 0.37;
}

/** How far the contact section has come in: clamp01(1 - contactTop / H). */
export function contactProgress(contactTop: number, H: number): number {
  return clamp01(1 - contactTop / H);
}

/** The laptop's bezel (px): the 12 px border of `.laptop`. */
export const LAPTOP_BEZEL = 12;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LaptopZoom {
  /** Zoom amount 0..1: smooth(0, 0.1, p) (1 under reduced motion). */
  z: number;
  /** Scale of the laptop: S^z, where S makes the screen cover the window with 5 % to spare. */
  sc: number;
  /** The laptop's resting centre and its centre now (moves to the window's centre as z goes to 1). */
  bcx: number;
  bcy: number;
  cx: number;
  cy: number;
  /** The scaled screen's size (the dark scene's view). */
  sw: number;
  sh: number;
}

/**
 * M12, the demo's numbers: base = `.laptop-wrap`'s box (a hidden box falls back to W/2 wide, 16:10),
 * B = 12, S = max(W / (bw - 2B), H / (bh - 2B)) * 1.05, sc = S^z, centre lerps from the laptop's centre to
 * the window's centre. Reduced motion: z = 1 and the centre is the window's centre (the demo's rm branch).
 */
export function laptopZoom(p: number, base: Box, W: number, H: number, rm = false): LaptopZoom {
  const z = rm ? 1 : smooth(0, 0.1, p);
  const B = LAPTOP_BEZEL,
    bw = base.width || W * 0.5,
    bh = base.height || bw / 1.6;
  const S = Math.max(W / (bw - 2 * B), H / (bh - 2 * B)) * 1.05;
  const sc = Math.pow(S, z);
  const bcx = rm ? W / 2 : base.left + bw / 2,
    bcy = rm ? H / 2 : base.top + bh / 2;
  return {
    z,
    sc,
    bcx,
    bcy,
    cx: lerp(bcx, W / 2, z),
    cy: lerp(bcy, H / 2, z),
    sw: (bw - 2 * B) * sc,
    sh: (bh - 2 * B) * sc,
  };
}

/** The `.laptop` transform, as the demo writes it. */
export function laptopTransform(l: LaptopZoom): string {
  return `translate(${l.cx - l.bcx}px, ${l.cy - l.bcy}px) rotate(${lerp(-6, 0, l.z)}deg) scale(${l.sc})`;
}

/** The dark scene's view: the scaled screen, and how much of it fills the window (fx, fy). */
export function darkScreen(l: LaptopZoom, W: number, H: number): { rect: { x: number; y: number; w: number; h: number }; fx: number; fy: number } {
  return {
    rect: { x: l.cx - l.sw / 2, y: l.cy - l.sh / 2, w: l.sw, h: l.sh },
    fx: Math.min(1, W / l.sw),
    fy: Math.min(1, H / l.sh),
  };
}

export interface RunLines {
  opacity: number;
  scale: number;
  /** The demo's word-spacing in em (phase 9a: lib/run.client.ts moves each word where this spacing puts it). */
  spacing: number;
}

/**
 * M14, the three lines: opacity smooth(0.3, 0.36, p) * (1 - smooth(0.53, 0.58, p)); with s = smooth(0.42, 0.58, p)
 * they grow by scale(1 + s * s * 10) and spread by word-spacing s * 1.4 em.
 */
export function runLines(p: number): RunLines {
  const s = smooth(0.42, 0.58, p);
  return { opacity: smooth(0.3, 0.36, p) * (1 - smooth(0.53, 0.58, p)), scale: 1 + s * s * 10, spacing: s * 1.4 };
}

/** Header over dark: (p >= 0.1 && runTop <= 70) || contactTop <= 70 (the demo's rule). */
export function darkOnTop(p: number, runTop: number, contactTop: number): boolean {
  return (p >= 0.1 && runTop <= 70) || contactTop <= 70;
}

// "What I do" (the pin, its progress and the arc): lib/areasArc.ts.
