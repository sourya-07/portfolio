// Where the sent message's 3D token rests and how it flies (brief 8 item 5), worked out in screen pixels.
// Pure 2D, no three.js: the dark scene projects the avatar and the token's size to the screen, calls these,
// and unprojects the answer onto the token's plane.
//
// The canvas is drawn behind the page, so a token "covering" a page box really vanishes behind it (it reads
// as a glitch). The token is therefore only ever placed or moved where it is clear of the contact heading,
// the links, the form card and the header controls (`avoid`, plus the card), with CLEARANCE to spare:
// - rest spot: beside the card, in open space (wide: in the gap between the avatar and the card, level with
//   the avatar's chest first; narrow: just above the card, beside the last row of links, then below it);
// - landing spot: beside the avatar (the side or top that is clear);
// - path: a cubic curve from the rest spot to the landing spot; the candidates bend up, down, right or
//   left, or leave the window at a side and come back (off screen nothing can be covered);
// - drift home: the landing spot must also be clear by the drift's own swing (driftClear).
// Each picks the first candidate that is on screen and clear. There is no "least covered" fallback: when
// nothing is clear the answer is null, and the token does less (three/mail.client.ts):
// no token for this send, no flight, or no joining the drift. The DOM tracker always tells the whole story.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Pt {
  x: number;
  y: number;
}

export interface Scene2D {
  /** Window size in CSS px. */
  W: number;
  H: number;
  /** The form card's box. */
  card: Box;
  /** The avatar's box on screen (its rest pose), or null when it is not drawn. */
  avatar: Box | null;
  /** Page boxes the token must not cover (the card is added by the functions here). */
  avoid: readonly Box[];
  /** The token's size on screen in px (its box is a square of this side). */
  tok: number;
}

/** A cubic Bézier curve in screen px. */
export interface Curve {
  p0: Pt;
  p1: Pt;
  p2: Pt;
  p3: Pt;
}

/** Path shapes in order of preference. */
export const PATH_KINDS = ["up", "down", "right", "left", "up-wide", "down-wide", "right-wide", "left-wide", "out-right", "out-left"] as const;
export type PathKind = (typeof PATH_KINDS)[number];

/** Space kept between the token and any box (px). */
export const CLEARANCE = 6;
const SAMPLES = 40;

/** True when the card sits beside the text column (wide layout), false when it is stacked under it. */
export const sideBySide = (s: Pick<Scene2D, "W" | "card">): boolean => s.card.left > s.W * 0.4;

const tokBox = (c: Pt, tok: number, pad = CLEARANCE): Box => ({ left: c.x - tok / 2 - pad, top: c.y - tok / 2 - pad, right: c.x + tok / 2 + pad, bottom: c.y + tok / 2 + pad });
const hit = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** True when the token at `c` covers one of the boxes (or the card). Off screen it covers nothing. */
export function covers(c: Pt, s: Scene2D): boolean {
  const t = tokBox(c, s.tok);
  if (t.right < 0 || t.left > s.W || t.bottom < 0 || t.top > s.H) return false;
  if (hit(t, s.card)) return true;
  return s.avoid.some((b) => hit(t, b));
}

/** True when the token at `c` is wholly inside the window. */
export const onScreen = (c: Pt, s: Scene2D): boolean => c.x - s.tok / 2 >= 0 && c.x + s.tok / 2 <= s.W && c.y - s.tok / 2 >= 0 && c.y + s.tok / 2 <= s.H;

/** The first candidate that is wholly on screen and clear, or null. */
function pick(cands: Pt[], s: Scene2D): Pt | null {
  return cands.find((c) => onScreen(c, s) && !covers(c, s)) ?? null;
}

/** Where the token appears and rests: beside the card, in open space; null when there is no such spot (no token for this send). */
export function restSpot(s: Scene2D): Pt | null {
  const { card, avatar, tok } = s;
  const cw = card.right - card.left;
  if (sideBySide(s)) {
    const x = avatar ? Math.min((avatar.right + card.left) / 2, card.left - tok * 0.75) : card.left - tok * 1.2;
    const chest = avatar ? avatar.top + (avatar.bottom - avatar.top) * 0.4 : card.bottom;
    // the chest first: the card's bottom moves while its height animates (form → tracker)
    return pick([{ x, y: chest }, { x, y: card.bottom - tok }, { x, y: (card.top + card.bottom) / 2 }, { x, y: card.bottom + tok }, { x, y: card.top + tok }], s);
  }
  const above = card.top - tok / 2 - CLEARANCE - 4;
  const below = card.bottom + tok / 2 + CLEARANCE + 4;
  const xs = [card.right - tok * 0.75, card.left + cw * 0.72, card.left + cw * 0.5, card.left + tok * 0.75];
  return pick([...xs.map((x) => ({ x, y: above })), ...xs.map((x) => ({ x, y: below }))], s);
}

/** Where the token lands: beside the avatar, on a side that is clear; null when no spot is (or no avatar). */
export function landingSpot(s: Scene2D): Pt | null {
  const a = s.avatar;
  if (!a) return null;
  const h = a.bottom - a.top,
    w = a.right - a.left,
    cx = (a.left + a.right) / 2,
    off = s.tok * 0.55;
  const rightBody = { x: a.right + off, y: a.top + h * 0.38 };
  const rightHead = { x: a.right + off, y: a.top + h * 0.16 };
  const leftBody = { x: a.left - off, y: a.top + h * 0.38 };
  const leftHead = { x: a.left - off, y: a.top + h * 0.16 };
  const above = { x: cx + w * 0.2, y: a.top - off };
  const order = sideBySide(s) ? [rightBody, rightHead, above, leftBody, leftHead] : [rightHead, rightBody, leftHead, leftBody, above];
  // more spots around the avatar, for when the preferred ones are covered
  const ring: Pt[] = [];
  for (const k of [1, 1.6, 2.4])
    for (const f of [0.05, 0.25, 0.5, 0.65]) ring.push({ x: a.right + off * k, y: a.top + h * f }, { x: a.left - off * k, y: a.top + h * f });
  for (const f of [0, 0.5, 1]) ring.push({ x: a.left + w * f, y: a.top - off });
  return pick([...order, ...ring], s);
}

/** The curve of a path kind between two points (the window size places the off-screen kinds). */
export function curveOf(kind: PathKind, from: Pt, to: Pt, s: Pick<Scene2D, "W" | "tok">): Curve {
  const dx = to.x - from.x,
    dy = to.y - from.y,
    len = Math.hypot(dx, dy) || 1;
  const a = { x: from.x + dx / 3, y: from.y + dy / 3 },
    b = { x: from.x + (dx * 2) / 3, y: from.y + (dy * 2) / 3 };
  const bend = (ox: number, oy: number): Curve => ({ p0: from, p1: { x: a.x + ox, y: a.y + oy }, p2: { x: b.x + ox, y: b.y + oy }, p3: to });
  // the off-screen kinds: control points far enough out that the middle of the curve is a token's width outside
  const mid = 0.125 * (from.x + to.x);
  const out = (x: number): Curve => ({ p0: from, p1: { x, y: from.y }, p2: { x, y: to.y }, p3: to });
  switch (kind) {
    case "up":
      return bend(0, -0.3 * len);
    case "down":
      return bend(0, 0.3 * len);
    case "right":
      return bend(0.3 * len, 0);
    case "left":
      return bend(-0.3 * len, 0);
    case "up-wide":
      return bend(0, -0.65 * len);
    case "down-wide":
      return bend(0, 0.65 * len);
    case "right-wide":
      return bend(0.65 * len, 0);
    case "left-wide":
      return bend(-0.65 * len, 0);
    case "out-right":
      return out((s.W + s.tok * 1.5 - mid) / 0.75);
    case "out-left":
      return out((-s.tok * 1.5 - mid) / 0.75);
  }
}

/** A point on the curve, u in 0..1. */
export function pointOn(c: Curve, u: number): Pt {
  const v = 1 - u,
    k0 = v * v * v,
    k1 = 3 * v * v * u,
    k2 = 3 * v * u * u,
    k3 = u * u * u;
  return { x: k0 * c.p0.x + k1 * c.p1.x + k2 * c.p2.x + k3 * c.p3.x, y: k0 * c.p0.y + k1 * c.p1.y + k2 * c.p2.y + k3 * c.p3.y };
}

/** How many of the samples along the curve (ends excluded) cover a box. */
export function coveredSamples(c: Curve, s: Scene2D): number {
  let n = 0;
  for (let i = 1; i < SAMPLES; i++) if (covers(pointOn(c, i / SAMPLES), s)) n++;
  return n;
}

export interface PathPlan {
  kind: PathKind;
  /** Covered samples of the chosen kind: always 0 (a path that covers anything is never flown). */
  hits: number;
}

/** The first path kind from `from` to `to` with no covered sample, or null when every kind covers something. */
export function planPath(from: Pt, to: Pt, s: Scene2D): PathPlan | null {
  for (const kind of PATH_KINDS) if (coveredSamples(curveOf(kind, from, to, s), s) === 0) return { kind, hits: 0 };
  return null;
}

export interface Flight {
  land: Pt;
  plan: PathPlan;
}

/** Rule (b), at the start of Sending: fly only to a clear, on-screen landing spot along a clear path; else null (stay at rest). */
export function planFlight(rest: Pt, s: Scene2D): Flight | null {
  const land = landingSpot(s);
  if (!land) return null;
  const plan = planPath(rest, land, s);
  return plan && plan.hits === 0 ? { land, plan } : null;
}

/**
 * Rule (c), when the token has landed: it may join the drift only if its drift home (the landing spot) is
 * clear with the drift's swing added to the clearance (`swing`: the drift's amplitude in px on each axis).
 */
export function driftClear(home: Pt, s: Scene2D, swing: Pt): boolean {
  const t: Box = {
    left: home.x - s.tok / 2 - CLEARANCE - swing.x,
    top: home.y - s.tok / 2 - CLEARANCE - swing.y,
    right: home.x + s.tok / 2 + CLEARANCE + swing.x,
    bottom: home.y + s.tok / 2 + CLEARANCE + swing.y,
  };
  return !hit(t, s.card) && !s.avoid.some((b) => hit(t, b));
}
