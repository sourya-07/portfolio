import type { MapShape } from "@portfolio/content";
import { clamp01 } from "./motion";

// Module maps (phase 6i; the snapshot's `maps` module in design/demo/src/extras.js, numbers kept): the pure parts.
// A map is a core box (node 0) and the boxes around it, joined by lines. `links` are the lines drawn; `route` is the
// way the job token goes when the scroll plays the map (Projects chapters); `start` is lit as soon as it starts.

export interface Shape {
  links: [number, number][];
  route: [number, number][];
  start: number[];
}

export function mapShape(shape: MapShape, n: number): Shape {
  if (shape === "chain")
    // NoteBase: its four steps stand in a row along the top, the core and the two others below
    return {
      links: [[1, 2], [2, 3], [3, 4], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]],
      route: [[1, 2], [2, 3], [3, 4], [0, 5], [0, 6]],
      start: [0, 1],
    };
  const links: [number, number][] = [];
  for (let i = 1; i < n; i++) links.push([0, i]);
  return { links, route: links, start: [0] };
}

/** The index in `links` of the line each step of the route runs along. */
export function routeLines(s: Shape): number[] {
  return s.route.map(([a, b]) => s.links.findIndex(([c, d]) => c === a && d === b));
}

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
  cx: number;
  cy: number;
}

/** Where a line leaves box `a` and meets box `b`: across the gap between them, whichever way the gap is wider. */
export function mapJoin(a: Rect, b: Rect): { x1: number; y1: number; d: string } {
  const dx = Math.max(b.l - a.r, a.l - b.r),
    dy = Math.max(b.t - a.b, a.t - b.b);
  const mid = (lo: number, hi: number, v: number) => Math.max(lo + 14, Math.min(hi - 14, v));
  if (dx >= dy) {
    const x1 = b.l >= a.r ? a.r : a.l,
      x2 = b.l >= a.r ? b.l : b.r,
      y1 = mid(a.t, a.b, b.cy),
      y2 = mid(b.t, b.b, a.cy),
      mx = (x1 + x2) / 2;
    return { x1, y1, d: `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` };
  }
  const y1 = b.t >= a.b ? a.b : a.t,
    y2 = b.t >= a.b ? b.t : b.b,
    x1 = mid(a.l, a.r, b.cx),
    x2 = mid(b.l, b.r, a.cx),
    my = (y1 + y2) / 2;
  return { x1, y1, d: `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}` };
}

/** Below this width (CSS px) a map is one column: the core first, a short connector above each box. */
export const STACK_BELOW = { page: 620, play: 470 } as const;

export interface PlayState {
  /** Steps of the route the token has finished (a box lights when the token reaches it and stays lit). */
  done: number;
  /** The step the token is on, and how far along it (0..1). */
  j: number;
  f: number;
  /** The token is hidden: before the start or after the end. */
  hidden: boolean;
}

/** Projects chapters: u runs 0 to 1 while the chapter holds the screen; the token walks the route. */
export function playState(u: number, steps: number): PlayState {
  const pos = clamp01(u) * steps,
    j = Math.min(steps - 1, Math.floor(pos)),
    f = u >= 1 ? 1 : pos - j;
  return { done: j + (f > 0.9 ? 1 : 0), j, f, hidden: u <= 0 || u >= 1 };
}

/** The boxes lit after `done` steps (none before the start). */
export function litNodes(s: Shape, done: number, u: number): Set<number> {
  const lit = new Set(u <= 0 ? [] : s.start);
  for (let i = 0; i < done && i < s.route.length; i++) lit.add(s.route[i]![1]);
  return lit;
}

/** How far along its line the token is drawn: it arrives at 0.9 of the step, eased in and out. */
export const tokenAlong = (f: number): number => {
  const t = clamp01(f / 0.9);
  return t * t * (3 - 2 * t);
};
