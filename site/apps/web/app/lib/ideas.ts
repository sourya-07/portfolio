// The picked reference ideas (phase 6g): their small pure formulas, ported with the demo's numbers from the
// snapshot of the owner's picks (scratchpad ideas-picked/src/app.js). Safe on the server and in tests:
// nothing here touches the DOM. The client modules (lib/*.client.ts) read the page and write the styles.

import { clamp01, lerp, smooth, type LaptopZoom, LAPTOP_BEZEL } from "./motion";

// ---- 1. The job log in The run (demo `jobLog.frame`) ----

export interface JobLog {
  /** The card is shown (from p >= 0.585, a little before the first gate). */
  on: boolean;
  /** The line being typed, or -1. */
  cur: number;
  /** Letters of that line shown so far (at least 1 while typing). */
  letters: number;
  /** Lines ticked (the first `done` lines). */
  done: number;
  /** The one line a small phone shows: the one being typed, else the last ticked. */
  show: number;
}

/**
 * The four gate words type themselves over u = (p - 0.6) / 0.31: in gate g's stretch the letters shown are
 * ceil(clamp01(local / 0.6) * length) (at least 1), so scrolling back un-types; the tick lands at local >= 0.72.
 * Reduced motion and the Still tier (`frozen`): all four ticked (the card shows under reduced motion at once).
 */
export function jobLogState(p: number, lengths: readonly number[], frozen: boolean, rm: boolean): JobLog {
  const n = lengths.length,
    u = (p - 0.6) / 0.31;
  let on = p >= 0.585,
    cur = -1,
    letters = 0,
    done = 0;
  if (frozen) {
    on = rm || on;
    done = n;
  } else if (u >= 1) done = n;
  else if (u >= 0) {
    const g = Math.min(n - 1, Math.floor(u * n)),
      local = u * n - g;
    done = g + (local >= 0.72 ? 1 : 0);
    if (done === g) {
      cur = g;
      letters = Math.max(1, Math.ceil(clamp01(local / 0.6) * (lengths[g] ?? 0)));
    }
  }
  return { on, cur, letters, done, show: cur >= 0 ? cur : Math.max(0, done - 1) };
}

// ---- 2. The area names with the sliding pill (demo `areas.placePill`) ----

export interface Pill {
  /** Left edge of the pill and its gap to the row's right edge (px), for clip-path: inset(0 r 0 l). */
  l: number;
  r: number;
  /** The current card (the name marked with aria-current). */
  cur: number;
}

/**
 * The pill sits on the current card's name. Between two names its front edge leaves first
 * (smooth(0.26, 0.62, k)) and its back edge follows (smooth(0.38, 0.74, k)), so it stretches and then closes
 * on the next. `t` is the row's progress (0..1), `boxes` each name's [left, right] in the row, `width` the row's.
 */
export function pillPlace(t: number, boxes: readonly (readonly [number, number])[], width: number): Pill {
  const n = boxes.length - 1;
  if (n < 1) return { l: boxes[0]?.[0] ?? 0, r: width - (boxes[0]?.[1] ?? width), cur: 0 };
  const f = clamp01(t) * n,
    i = Math.min(n - 1, Math.floor(f)),
    k = f - i;
  const front = smooth(0.26, 0.62, k),
    back = smooth(0.38, 0.74, k);
  const a = boxes[i]!,
    b = boxes[i + 1]!;
  return { l: lerp(a[0], b[0], back), r: width - lerp(a[1], b[1], front), cur: Math.round(f) };
}

// ---- 3. The step rail (demo `steps`) ----

/** How long the rail's label stays out after a new step is reached (ms). */
export const RAIL_LABEL_MS = 1500;

/**
 * Where each step counts as reached (page px): a section's top a quarter of the way down the screen (its
 * heading near the middle), the first at 0, clamped to the page's end and kept strictly increasing.
 */
export function stepMarks(sectionTops: readonly number[], H: number, max: number): number[] {
  const at = sectionTops.map((top, i) => (i ? Math.min(max, Math.max(0, top - H * 0.25)) : 0));
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i]!, at[i - 1]! + 1);
  return at;
}

/** The step the scroll is in: the last mark at or above y. */
export function stepIndex(y: number, at: readonly number[]): number {
  let i = at.length - 1;
  while (i > 0 && y < at[i]!) i--;
  return i;
}

/** The token's place on the rail, 0..1: from one dot to the next while that section goes by. */
export function railPlace(y: number, at: readonly number[], i: number): number {
  const N = at.length;
  if (N < 2) return 0;
  const f = i < N - 1 ? i + clamp01((y - at[i]!) / (at[i + 1]! - at[i]!)) : i;
  return f / (N - 1);
}

/** The phone's top line, 0..1: grows with the page; under reduced motion it moves in eight steps, never glides. */
export function topLine(y: number, max: number, i: number, N: number, rm: boolean): number {
  return rm ? i / Math.max(1, N - 1) : clamp01(y / Math.max(1, max));
}

/** The label is out while less than RAIL_LABEL_MS has passed since it was shown (frame-loop time, ms). */
export function railLabelOut(shownAt: number, now: number): boolean {
  return now - shownAt < RAIL_LABEL_MS;
}

/**
 * The rail turns light as the laptop's dark frame grows over the right margin (and stays light while the dark
 * screen covers it): the frame's right edge reaches the rail (half the side margin in, less 10 px) and the screen
 * spans the middle half of the window's height. Never under reduced motion (the run is one cross-fade there).
 */
export function railDarkFor(l: LaptopZoom, p: number, W: number, H: number, rm: boolean): boolean {
  if (rm || p <= 0) return false;
  const B = LAPTOP_BEZEL * l.sc;
  return l.cx + l.sw / 2 + B >= W - Math.max(W * 0.05, 24) / 2 - 10 && l.cy - l.sh / 2 <= H * 0.24 && l.cy + l.sh / 2 >= H * 0.76;
}

// ---- 4. The footer name fills in (demo `footFill`) ----

/**
 * `left` = page px still below the screen, `h` = the footer's height. The fill is 0 when the footer's top meets
 * the bottom of the screen and full at the very end of the page, a little past the last letter so the amber edge
 * leaves it (106 %). The token with the tick lands at p > 0.985.
 */
export function footFill(left: number, h: number): { fp: string; done: boolean } {
  const p = clamp01(1 - left / Math.max(1, h));
  return { fp: `${(clamp01(p / 0.94) * 106).toFixed(1)}%`, done: p > 0.985 };
}

// ---- 5. Markers and counting numbers (demo `marks`) ----

export interface TextPart {
  text: string;
  mark: boolean;
}

/** Splits `text` into plain and marked parts, each phrase marked at its first place after the previous one. */
export function markedParts(text: string, marks: readonly string[]): TextPart[] {
  const parts: TextPart[] = [];
  let at = 0;
  for (const m of marks) {
    const i = m ? text.indexOf(m, at) : -1;
    if (i < 0) continue;
    if (i > at) parts.push({ text: text.slice(at, i), mark: false });
    parts.push({ text: m, mark: true });
    at = i + m.length;
  }
  if (at < text.length) parts.push({ text: text.slice(at), mark: false });
  return parts;
}

/**
 * Each stroke grows as the paragraph comes up to the middle of the screen, one after another:
 * t = clamp01((0.84 H - paragraph middle) / 0.36 H); stroke i = clamp01((t * (n + 0.6) - i) / 1.6), 3 decimals.
 */
export function markStrokes(H: number, top: number, height: number, n: number): string[] {
  const t = clamp01((H * 0.84 - (top + height / 2)) / (H * 0.36));
  return Array.from({ length: n }, (_, i) => clamp01((t * (n + 0.6) - i) / 1.6).toFixed(3));
}

/** The numbers roll for this long (ms), each one 90 ms after the one before. */
export const COUNT_MS = 1100;
export const COUNT_STAGGER_MS = 90;

export const easeOutCubic = (k: number): number => 1 - Math.pow(1 - clamp01(k), 3);

/** A number's text part way through its roll (e = 0..1, eased): every run of digits scales, commas kept. */
export function countUpText(full: string, e: number): string {
  return full
    .split(/(\d[\d,]*)/)
    .map((s, i) => {
      if (i % 2 === 0) return s;
      const v = Math.round(Number(s.replace(/,/g, "")) * e);
      return s.includes(",") ? v.toLocaleString("en-US") : String(v);
    })
    .join("");
}

// ---- 7. The local time in the footer ----

const IST = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "HH:MM" in India (Asia/Kolkata), 24-hour. */
export function istTime(d: Date): string {
  return IST.format(d);
}

/** ms until just after the next minute turns (40 ms late, so the new minute is surely there). */
export function msToNextMinute(d: Date): number {
  return 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 40;
}

// ---- 8. Background A "Daylight" (demo `backdrop`, the A branch) ----

export interface Field {
  /** mint or warm */
  kind: "mint" | "warm";
  /** Resting centre as a share of the light sections' width and height. */
  x: number;
  y: number;
  /** How much slower than the page it moves (0..1: the share of the scroll it keeps up with is 1 - s). */
  s: number;
  /** Sideways drift (px per 1000 px of scroll). */
  dx: number;
}

/** The demo's nine fields, top to bottom (alternating sides). Phones show every second one (CSS). */
export const DAYLIGHT_FIELDS: readonly Field[] = [
  { kind: "mint", x: 0.86, y: 0.035, s: 0.55, dx: -60 },
  { kind: "warm", x: 0.1, y: 0.125, s: 0.5, dx: 70 },
  { kind: "mint", x: 0.92, y: 0.25, s: 0.6, dx: -90 },
  { kind: "warm", x: 0.16, y: 0.375, s: 0.5, dx: 80 },
  { kind: "mint", x: 0.84, y: 0.5, s: 0.55, dx: -70 },
  { kind: "warm", x: 0.08, y: 0.625, s: 0.5, dx: 90 },
  { kind: "mint", x: 0.9, y: 0.75, s: 0.6, dx: -80 },
  { kind: "warm", x: 0.14, y: 0.86, s: 0.5, dx: 60 },
  { kind: "mint", x: 0.8, y: 0.955, s: 0.55, dx: -50 },
];

/** A field's drawn size (px): 80 % of the width, between 560 and 1180. Each field is a 300 px disc, scaled. */
export function fieldSize(w: number): number {
  return Math.max(560, Math.min(1180, w * 0.8));
}

/**
 * A field's transform for the screen's middle `mid` (px from the top of the light sections), or null when it is
 * far from the screen (`placed`: it was drawn once already, so it may stay where it is). It moves at (1 - s) of the
 * page's speed and a little sideways, and never crosses the ends of the light sections. `moving` false (phones,
 * touch, reduced motion): placed at rest, once.
 */
export function fieldTransform(f: Field, mid: number, h: number, w: number, H: number, moving: boolean, placed: boolean): string | null {
  const D = fieldSize(w),
    base = f.y * h,
    rel = moving ? mid - base : 0;
  if (placed && Math.abs(rel) * f.s > H / 2 + D / 2 + 300) return null;
  const cy = Math.max(D / 2, Math.min(h - D / 2, base + rel * (1 - f.s))),
    cx = f.x * w + (f.dx * rel) / 1000;
  return `translate3d(${(cx - 150).toFixed(1)}px, ${(cy - 150).toFixed(1)}px, 0) scale(${(D / 300).toFixed(3)})`;
}
