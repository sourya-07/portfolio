import { clamp01, lerp, smooth } from "./motion";

// Experience, direction A "Deck" (owner's pick, 6 Dec): the pure maths of the demo's experience.js parts 2 and 3
// (design/demo/src/experience.js: SHARED put()/setTf(), lookA.measure/frame, lookA.measurePile/framePile), with the
// demo's numbers (design/shots/experience/STATUS.md "A: key numbers"). Safe on the server and in tests: no DOM here.
// lib/deck.client.ts reads the page and writes what these return.
//
// deck  (wide screen, mouse, normal motion): the section holds the screen. f runs 0..n over it; story i rests in
//       front while u (the part of its stretch) is under HOLD, and its picture is built by u; from HOLD to 1 it
//       shrinks into slot i (its veil turns to the slot's colour, the slot fills and is ticked) while the pile behind
//       steps forward. The last sheet stays; its slot is ticked as the section lets go.
// pile  (phones, touch): each sheet stays where it stops and the next one slides up over it.
// list  (reduced motion, or a window too short for the deck): every picture complete and still.

/** Screens of scrolling for each story (5 stories + the rests = 5.62 screens). */
export const STEP = 0.86;
/** The part of a story's stretch in which its sheet rests in front; the rest is the hand-over. */
export const HOLD = 0.7;
/** How far a picture is already built when its sheet arrives in front. */
export const PRE = 0.16;

export type DeckMode = "deck" | "pile" | "list";

/** Which layout runs: the list under reduced motion, the deck where the section is held, else the pile. */
export function deckMode(pinned: boolean, reducedMotion: boolean): DeckMode {
  return reducedMotion ? "list" : pinned ? "deck" : "pile";
}

/** Every sheet's words must fit inside it: [what the words need, what the sheet has] per sheet (1 px of slack). */
export function deckFits(report: readonly (readonly [number, number])[]): boolean {
  return !report.some(([need, room]) => need > room + 1);
}

/** How much of a waiting sheet shows above the one in front (px): clamp(20, 0.034 H, 30), rounded. */
export function deckPeek(H: number): number {
  return Math.round(Math.max(20, Math.min(30, H * 0.034)));
}

export interface DeckLayout {
  lead: number;
  tail: number;
  /** The section's height (px): H + lead + n * STEP * H + tail. */
  height: number;
}

export function deckLayout(H: number, n: number): DeckLayout {
  const lead = H * 0.1,
    tail = H * 0.22;
  return { lead, tail, height: Math.round(H + lead + n * STEP * H + tail) };
}

export interface DeckState {
  /** The story whose stretch the scroll is in, and how far through it (0..1). */
  i: number;
  u: number;
  /** Where the pile stands: i while resting, i -> i + 1 over the hand-over (the last sheet stays: i). */
  F: number;
  /** How far the section has come up the screen (0..1), and the waiting sheets' fan, which follows it. */
  enter: number;
  fan: number;
  /** How far the last slot is ticked as the section lets go. */
  end: number;
}

/** The deck's state for the section's box (top, height) in a window H high. */
export function deckState(top: number, height: number, H: number, n: number, lead: number, tail: number): DeckState {
  const span = height - H;
  const p = clamp01((-top - lead) / Math.max(1, span - lead - tail));
  const enter = clamp01((H - top) / H);
  const f = Math.min(n - 1e-4, p * n),
    i = Math.floor(f),
    u = f - i;
  return {
    i,
    u,
    F: i < n - 1 ? i + smooth(HOLD, 1, u) : i,
    enter,
    fan: smooth(0.35, 1, enter),
    end: smooth(0.2, 0.8, clamp01((-top - (span - tail)) / Math.max(1, tail))),
  };
}

/** Where a sheet goes to file itself: its slot's centre minus the sheet's centre (x), top minus top (y), and the size ratio. */
export interface SlotPath {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The way from the sheet's box to its slot's box (lookA.measure). */
export function slotPath(sheet: Box, slot: Box): SlotPath {
  return {
    x: slot.left + slot.width / 2 - (sheet.left + sheet.width / 2),
    y: slot.top - sheet.top,
    sx: slot.width / sheet.width,
    sy: slot.height / sheet.height,
  };
}

export interface SheetLook {
  /** The transform, or null: keep the one written last (a sheet that has filed itself stays where it went). */
  tf: string | null;
  op: string;
  /** The veil's strength (0..1): the page's ground over a waiting sheet, the slot's colour over a leaving one. */
  dim: number;
  z: string;
  /** Leaving (its veil takes the slot's colour). */
  out: boolean;
  /** How far its slot is filled and ticked by this sheet (0..1). */
  done: number;
}

/** Sheet j for the pile standing at F (d = j - F): waiting (d >= 0), leaving for its slot (-1 < d < 0), or filed (d <= -1). */
export function deckSheet(j: number, F: number, i: number, peek: number, fan: number, g: SlotPath): SheetLook {
  const d = j - F;
  if (d <= -1) return { tf: null, op: "0", dim: 0, z: "1", out: true, done: j < i ? 1 : 0 };
  if (d < 0) {
    const e = -d,
      ex = smooth(0, 1, e),
      ey = 1 - (1 - e) * (1 - e);
    // it stays a small copy of itself until it is nearly in its slot
    return {
      tf: `translate3d(${(g.x * ex).toFixed(1)}px, ${(g.y * ey).toFixed(1)}px, 0) rotate(${(-5 * Math.sin(Math.PI * e)).toFixed(2)}deg) scale(${lerp(1, g.sx, ex).toFixed(4)}, ${lerp(1, g.sy, ex).toFixed(4)})`,
      op: (1 - smooth(0.86, 1, e)).toFixed(2),
      dim: smooth(0.72, 0.95, e),
      z: "20",
      out: true,
      done: smooth(0.82, 1, e),
    };
  }
  return {
    tf: `translate3d(0, ${(-peek * d * fan).toFixed(1)}px, 0) scale(${(1 - 0.06 * d).toFixed(4)})`,
    op: d > 2.6 ? "0" : d > 1.6 ? (2.6 - d).toFixed(2) : "1",
    dim: Math.min(0.8, d * 0.36),
    z: String(10 - j),
    out: false,
    done: j < i ? 1 : 0,
  };
}

export interface SlotLook {
  /** Fill and tick, in steps of 1/50. */
  done: number;
  cls: "" | "cur" | "done";
  /** The thin line along the current slot's foot (0..1, in steps of 1/100). */
  u: number;
}

/** Slot j: its fill comes from its sheet (the last one from `end`), the current one is round(F), its foot line follows u. */
export function deckSlot(j: number, s: DeckState, n: number, sheetDone: number): SlotLook {
  const done = Math.round((j === n - 1 ? s.end : sheetDone) * 50) / 50;
  const cls = done > 0.5 ? "done" : j === Math.round(s.F) ? "cur" : "";
  const u = j === s.i ? Math.round(clamp01(s.i === n - 1 ? s.u / 0.9 : s.u / HOLD) * 100) / 100 : 0;
  return { done, cls, u };
}

/**
 * Story j's picture: k = how far it is built (0..1), live = its small loop runs. Built while its sheet is in front
 * (the first one starts as the section comes up the screen, the next one a little during the hand-over, so a screen is
 * never empty in front); passed ones complete. The loop runs from u 0.53 to just past the rest (the last: to the end).
 */
export function deckPicture(j: number, s: DeckState, n: number): { k: number; live: boolean } {
  const { i, u, enter } = s;
  const k =
    j < i ? 1 : j > i + 1 ? 0 : j === i + 1 ? smooth(HOLD, 1, u) * PRE : Math.max(clamp01((u - 0.03) / 0.5), j ? PRE : smooth(0.5, 1, enter) * 0.3);
  return { k, live: j === i && u >= 0.53 && (u < HOLD + 0.06 || i === n - 1) };
}

/** A picture's k as written: rounded to 1/400, so a still page writes nothing. */
export function roundK(k: number): number {
  return Math.round(k * 400) / 400;
}

/** The page position at which story i rests in front of the deck (p = (i + 0.35) / n): where its slot button goes. */
export function storyRestY(sectionTop: number, height: number, H: number, i: number, n: number, lead: number, tail: number): number {
  const span = height - H;
  return Math.round(sectionTop + lead + ((i + 0.35) / n) * Math.max(1, span - lead - tail));
}

// ---- pile (phones, touch) ----

/** Where sheet i sticks (px from the window's top): base + 9 i, but a sheet taller than the screen sticks higher, so its last line can be read. */
export function pileTop(H: number, i: number, h: number): number {
  const base = Math.min(84, Math.max(56, H * 0.09));
  return Math.min(base + i * 9, H - h - 14);
}

/** Sheet j of the pile, from where it sticks (top, h), where it is now (now) and where the next one is (next; null for the last). */
export function pileSheet(H: number, top: number, h: number, now: number, next: number | null): { tf: string; dim: number; k: number; live: boolean } {
  const cover = next === null ? 0 : clamp01((top + h - next) / (h * 0.9));
  const sc = 1 - 0.05 * smooth(0, 1, cover);
  const k = clamp01((H * 0.96 - now) / (H * 0.5));
  return { tf: sc < 0.9995 ? `scale(${sc.toFixed(4)})` : "", dim: cover * 0.55, k, live: k >= 1 && cover < 0.3 && now + h > H * 0.3 };
}

// ---- M8 for the deck: the hero token lands in the deck (PLAN 1.1 row M8; open question to the owner, 6 Dec) ----

/**
 * Where the token lands. "slot" (recommended, built): in the first slot, top right, whose button row the old track's
 * gates were. "sheet": in the first sheet's tag instead. The one line to change if the owner picks the other.
 */
export const TOKEN_LANDS_IN: "slot" | "sheet" = "slot";

export const TOKEN_START_SCALE = 2.6;
export const TOKEN_START_TURN = 45;

export interface TokenLook {
  /** Offset (px) from the landing point, scale, turn (deg) and opacity. */
  x: number;
  y: number;
  scale: number;
  rot: number;
  op: number;
}

/**
 * The token for approach progress a (motion.ts approachProgress: 0 when the slots are 110 px inside the window, 1
 * when the section is held). It starts big and turned at `from` (offset from the landing point: the middle of the
 * slot row, as the old token started at the middle of its track) and travels to the landing point on smooth(0, 1, a),
 * growing small and straight; over the last part it sinks into the slot (scale 1 -> 0.55, fading out), so at a = 1
 * nothing of it is left and the deck's first step is exactly the demo's.
 */
export function tokenLook(a: number, from: { x: number; y: number }): TokenLook {
  const e = smooth(0, 1, a),
    sink = smooth(0.82, 1, a);
  return {
    x: from.x * (1 - e),
    y: from.y * (1 - e),
    scale: (1 + (TOKEN_START_SCALE - 1) * (1 - e)) * lerp(1, 0.55, sink),
    rot: TOKEN_START_TURN * (1 - e),
    op: 1 - sink,
  };
}

export function tokenTransform(t: TokenLook): string {
  return `translate3d(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px, 0) rotate(${t.rot.toFixed(2)}deg) scale(${t.scale.toFixed(4)})`;
}
