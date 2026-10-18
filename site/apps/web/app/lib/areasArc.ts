import { clamp01, smooth } from "./motion";

// "What I do" on the arc (owner's pick, 6 Dec: the demo's look B, design/demo/src/areas.js parts 2 and 4 and the
// `areas` module in app.js). Pinned layout: the section holds the screen; the paper cards stand on a drum that turns
// with the scroll, the one in front faces the visitor, the ones further round fade into the ground; each card has a
// number with a thin rule, a line drawing the scroll builds (lib/areaScenes.ts) and the marks on its technologies.
// The pill on the heading's line follows the same progress. The list (phones, touch, reduced motion, no JS, a short
// window): the same cards in a column, each drawing built as it comes up the screen. The approved small lean with
// scroll speed stays (a skew in front of the drum's turn).
// Pure maths (no window), shared by lib/areas.client.ts, lib/areasArc.client.ts and the tests. Numbers as the demo's.

/** Screens of scrolling for each card: 4 steps + the rests = about 4 screens, as approved (the demo's STEP). */
export const AREAS_STEP = 0.66;
/** Degrees between two cards on the drum (the demo's TURN). */
export const AREAS_TURN = 38;
/** Air between two neighbouring cards on the drum (px). */
export const AREAS_AIR = 16;

export interface AreasLayout {
  /** The short rests (px of scroll) before the cards start to pass and after the last one arrives. */
  lead: number;
  tail: number;
  /** The section's height (px): H + lead + span + tail, rounded. */
  height: number;
}

/** How far the page scrolls while the cards pass (px): paced by the card, not by the px. */
export function areasSpan(cards: number, H: number): number {
  return (cards - 1) * AREAS_STEP * H;
}

/** The demo's measure(): lead = 0.15 H, tail = 0.2 H, height = H + lead + span + tail. */
export function areasLayout(H: number, cards: number): AreasLayout {
  const lead = H * 0.15,
    tail = H * 0.2;
  return { lead, tail, height: Math.round(H + lead + areasSpan(cards, H) + tail) };
}

/** How far the cards have come, 0..1: clamp01((-top - lead) / max(1, height - H - lead - tail)). */
export function areasProgress(top: number, height: number, H: number, lead: number, tail: number): number {
  return clamp01((-top - lead) / Math.max(1, height - H - lead - tail));
}

/** As the demo writes them: a drawing's build k to 1/400, its rule p to 1/200 (a style is written only on a real change). */
export function roundBuild(k: number, p: number): [number, number] {
  return [Math.round(k * 400) / 400, Math.round(p * 200) / 200];
}

/** The drum's radius so that neighbouring cards of width w stand AREAS_AIR apart. */
export function arcRadius(w: number): number {
  return (w + AREAS_AIR) / ((AREAS_TURN * Math.PI) / 180);
}

/** Card i's fixed place on the drum. */
export function arcCardPlace(i: number, R: number): string {
  return `rotateY(${i * AREAS_TURN}deg) translateZ(${R.toFixed(1)}px)`;
}

/**
 * At progress t: how far the drum has turned, in cards (f; it rests a little at each card, like the pill on each
 * name, so the card in front is flat and sharp while it is read), and the raw progress in cards (fl).
 */
export function arcTurn(t: number, n: number): { f: number; fl: number } {
  const m = n - 1,
    fl = t * m,
    i0 = Math.min(m - 1, Math.floor(fl));
  return { f: i0 + smooth(0.16, 0.84, fl - i0), fl };
}

/** The row's transform: the drum turned by f cards, with the approved lean as a skew in front of it. */
export function arcRow(f: number, R: number, lean = 0): string {
  return (lean ? `skewX(${lean.toFixed(2)}deg) ` : "") + `translateZ(${(-R).toFixed(1)}px) rotateY(${(-f * AREAS_TURN).toFixed(3)}deg)`;
}

/**
 * The cards' lean for this frame (approved in brief 6f, kept on the arc): it eases (x 0.2 a frame) toward
 * clamp(vel * 0.07, -3, 3) degrees when leaning is allowed (High tier), else toward 0, and snaps to 0 below 0.01, so a
 * still page is flat. About 1 deg at a normal wheel speed (14 px a frame).
 */
export function areasLean(lean: number, vel: number, canLean: boolean): number {
  const target = canLean ? Math.max(-3, Math.min(3, vel * 0.07)) : 0;
  const l = lean + (target - lean) * 0.2;
  return Math.abs(l) < 0.01 ? 0 : l;
}

/** One card's state for a frame: veil (dimming, to 1/100), drawing build k, rule fill p, loop running. */
export interface ArcCard {
  dim: number;
  k: number;
  p: number;
  live: boolean;
}

/** Card i when the drum has turned f cards (fl raw): further round, more veiled; the one in front is built and alive. */
export function arcCard(i: number, f: number, fl: number): ArcCard {
  const d = i - f,
    a = Math.abs(d);
  const k = clamp01((0.72 - d) / 0.6);
  return {
    dim: Math.round(Math.min(0.62, smooth(0.15, 1.6, a) * 0.8) * 100) / 100,
    k,
    p: clamp01(0.5 - (i - fl)),
    live: k >= 1 && d > -0.4,
  };
}

/**
 * The list: a drawing is built as it comes up the screen. `y` is the drawing's top on the screen, `h` its height;
 * `cardY` and `cardH` the card's. Returns its build, its rule and its distance from the reading line (only a fully
 * built drawing whose middle is on the screen can be the live one; else Infinity).
 */
export function listCard(y: number, h: number, cardY: number, cardH: number, H: number): { k: number; p: number; off: number } {
  const k = clamp01((H * 0.98 - y) / (H * 0.45));
  const mid = y + h / 2;
  return {
    k,
    p: clamp01((H * 0.6 - cardY) / cardH),
    off: k >= 1 && mid > 0 && mid < H ? Math.abs(mid - H * 0.42) : Infinity,
  };
}
