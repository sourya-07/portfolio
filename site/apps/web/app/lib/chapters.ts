import { clamp01 } from "./motion";

// Projects B "Chapters" (phase 6i; the snapshot's `projects` module in design/demo/src/extras.js, numbers kept): the
// pure parts. Each project holds the whole screen for one screen height of scroll; a short rest before the first
// (LEAD) and after the last (TAIL).

export const CHAPTER_LEAD = 0.08;
export const CHAPTER_TAIL = 0.14;

/** The height of the scrolling box: one screen, the rests, and one screen per chapter. */
export function chapterHeight(H: number, n: number): number {
  return Math.round(H + H * CHAPTER_LEAD + H * CHAPTER_TAIL + n * H);
}

export interface ChapterAt {
  /** The chapter on screen. */
  i: number;
  /** How far through it (0..1). */
  u: number;
  /** How far through all of them (0..1). */
  p: number;
}

/** Which chapter is on screen, from the box's top and height (getBoundingClientRect) and the window height. */
export function chapterAt(top: number, height: number, H: number, n: number): ChapterAt {
  const span = Math.max(1, height - H - H * CHAPTER_LEAD - H * CHAPTER_TAIL);
  const p = clamp01((-top - H * CHAPTER_LEAD) / span);
  const t = p * n,
    i = Math.min(n - 1, Math.floor(t));
  return { i, u: t - i, p };
}

/** How far map k is played while chapter i is on screen at u: the ones before are done, the ones after not started. */
export function chapterPlay(k: number, i: number, u: number): number {
  return k < i ? 1 : k > i ? 0 : clamp01((u - 0.12) / 0.72);
}

/** The outlined word moves a quarter as far as the page, the other way (vw, inside its clipped box). */
export function wordShift(p: number): string {
  return ((0.5 - clamp01(p)) * 26).toFixed(2);
}

/** Where the page must be for chapter i to be on screen, near its end with its map lit (keyboard focus). */
export function chapterScrollY(pageTop: number, height: number, H: number, n: number, i: number): number {
  const span = height - H - H * CHAPTER_LEAD - H * CHAPTER_TAIL;
  return Math.round(pageTop + H * CHAPTER_LEAD + ((i + 0.9) / n) * span);
}
