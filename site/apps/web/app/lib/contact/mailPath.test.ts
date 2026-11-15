import { describe, expect, it } from "vitest";
import { CLEARANCE, coveredSamples, covers, curveOf, driftClear, landingSpot, onScreen, planFlight, planPath, pointOn, restSpot, sideBySide, type Box, type Pt, type Scene2D } from "./mailPath";

const B = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });

// boxes measured on the site (phase 6e, contact section at the top of the window)
const wide: Scene2D = {
  W: 1440,
  H: 900,
  card: B(787, 144, 1368, 640),
  avatar: B(230, 600, 390, 1000),
  avoid: [B(72, 150, 500, 245), B(72, 250, 545, 345), B(72, 365, 455, 395), B(72, 397, 175, 428), B(72, 458, 150, 504), B(160, 458, 250, 504), B(260, 458, 358, 504), B(368, 458, 477, 504), B(487, 458, 594, 504)],
  tok: 56,
};
// a phone scrolled to the card: the avatar stays at the top of the window, the text scrolls under it
const phone: Scene2D = {
  W: 390,
  H: 844,
  card: B(24, 325, 366, 844),
  avatar: B(110, 85, 250, 355),
  avoid: [B(24, -4, 230, 45), B(24, 45, 252, 93), B(24, 113, 362, 140), B(24, 140, 110, 167), B(24, 197, 102, 243), B(112, 197, 202, 243), B(212, 197, 310, 243), B(24, 253, 133, 299), B(143, 253, 250, 299), B(24, 18, 110, 64), B(286, 18, 366, 64)],
  tok: 44,
};

// a phone with the contact section at the top of the window (the avatar above the heading, in open space)
const phoneTop: Scene2D = {
  W: 390,
  H: 844,
  card: B(24, 717, 366, 1236),
  avatar: B(110, 85, 250, 355),
  avoid: [B(24, 388, 230, 437), B(24, 437, 252, 485), B(24, 505, 362, 532), B(24, 532, 110, 559), B(24, 589, 102, 635), B(112, 589, 202, 635), B(212, 589, 310, 635), B(24, 645, 133, 691), B(143, 645, 250, 691), B(24, 18, 110, 64), B(286, 18, 366, 64)],
  tok: 44,
};

// 375×667 with the contact section at the top, after filling the form (measured in the phase 8 e2e): the
// card fills the window from its top edge, the avatar sits wholly over the card, the header pills on top
const small: Scene2D = {
  W: 375,
  H: 667,
  card: B(24, -19.9, 351, 499.1),
  avatar: B(120, 36, 243, 303),
  avoid: [B(24, -349.4, 219.3, -293.9), B(24, -302.9, 240.6, -247.4), B(24, -229.4, 284.1, -207.9), B(24, -147.9, 102.5, -101.9), B(24, -91.9, 133.4, -45.9), B(24, 26.75, 102.4, 55.25), B(271.5, 18, 351, 64)],
  tok: 44,
};
const SWING: Pt = { x: 26, y: 23 }; // the drift's 0.25 / 0.22 world units at its depth, in px at this size

const must = <T,>(v: T | null): T => {
  expect(v).not.toBeNull();
  return v!;
};

describe("rule (a): the token shows only where its rest spot is on screen and clear", () => {
  it("375×667 top: rests below the card, clear and on screen", () => {
    const r = must(restSpot(small));
    expect(onScreen(r, small)).toBe(true);
    expect(covers(r, small)).toBe(false);
    expect(r.y - small.tok / 2).toBeGreaterThan(small.card.bottom);
  });

  it("no clear spot on screen (the card fills the window): no token for this send", () => {
    expect(restSpot({ ...small, card: B(24, -20, 351, 700) })).toBeNull();
  });
});

describe("rule (b): it flies only to a clear landing spot along a clear path", () => {
  it("375×667 top: the avatar is wholly over the card, so there is no landing spot and it stays at rest", () => {
    const r = must(restSpot(small));
    expect(landingSpot(small)).toBeNull();
    expect(planFlight(r, small)).toBeNull();
  });

  it("a path that covers anything is never chosen", () => {
    const r = must(restSpot(small));
    // a clear landing spot left of the avatar but beyond the card: the way there crosses the card
    const s2: Scene2D = { ...small, card: B(60, -19.9, 351, 499.1), avatar: B(50, 520, 120, 650) };
    const f = planFlight(r, s2);
    if (f) {
      expect(f.plan.hits).toBe(0);
      expect(coveredSamples(curveOf(f.plan.kind, r, f.land, s2), s2)).toBe(0);
    }
    // a box between the two spots: the straight-ish kinds cross it, so a bending kind is chosen, with no hits
    const boxed: Scene2D = { W: 400, H: 400, card: B(150, 150, 250, 250), avatar: null, avoid: [], tok: 20 };
    const p = must(planPath({ x: 50, y: 200 }, { x: 350, y: 200 }, boxed));
    expect(p.kind).not.toBe("up");
    expect(coveredSamples(curveOf(p.kind, { x: 50, y: 200 }, { x: 350, y: 200 }, boxed), boxed)).toBe(0);
    // a wall from top to bottom: every kind crosses it, so there is no path at all
    expect(planPath({ x: 50, y: 200 }, { x: 350, y: 200 }, { ...boxed, card: B(150, 0, 250, 400) })).toBeNull();
  });
});

describe("rule (c): it joins the drift only if the drift home is clear by the swing too", () => {
  it("375×667 top: a spot just clear of the card is not clear once the drift's swing is added", () => {
    const home: Pt = { x: 300, y: small.card.bottom + small.tok / 2 + CLEARANCE + 2 };
    expect(covers(home, small)).toBe(false);
    expect(driftClear(home, small, { x: 0, y: 0 })).toBe(true);
    expect(driftClear(home, small, SWING)).toBe(false);
  });

  it("375×667 top: open space well below the card is clear with the swing", () => {
    expect(driftClear({ x: 190, y: 600 }, small, SWING)).toBe(true);
  });
});

describe("rest spot", () => {
  it("wide: in the gap between the avatar and the card, clear of every box", () => {
    expect(sideBySide(wide)).toBe(true);
    const r = must(restSpot(wide));
    expect(r.x).toBeGreaterThan(wide.avatar!.right);
    expect(r.x + wide.tok / 2).toBeLessThan(wide.card.left);
    expect(covers(r, wide)).toBe(false);
    expect(onScreen(r, wide)).toBe(true);
  });

  it("narrow: just above the card, beside the last row of links", () => {
    expect(sideBySide(phone)).toBe(false);
    const r = must(restSpot(phone));
    expect(r.y).toBeLessThan(phone.card.top);
    expect(r.y).toBeGreaterThan(253);
    expect(r.x).toBeGreaterThan(250);
    expect(covers(r, phone)).toBe(false);
  });
});

describe("landing spot and path", () => {
  it("wide: lands beside the avatar and flies in open space", () => {
    const from = must(restSpot(wide)),
      to = must(landingSpot(wide));
    expect(covers(to, wide)).toBe(false);
    const plan = must(planPath(from, to, wide));
    expect(plan.hits).toBe(0);
    expect(planFlight(from, wide)).toEqual({ land: to, plan });
    expect(coveredSamples(curveOf(plan.kind, from, to, wide), wide)).toBe(0);
  });

  it("narrow, contact at the top of the window: lands clear beside the avatar; the path bends round the text", () => {
    const from = must(restSpot(phoneTop)),
      to = must(landingSpot(phoneTop));
    expect(from.y).toBeLessThan(phoneTop.card.top);
    expect(covers(to, phoneTop)).toBe(false);
    const plan = must(planPath(from, to, phoneTop));
    expect(plan.hits).toBe(0);
    expect(["right", "right-wide", "out-right"]).toContain(plan.kind); // round the right of the text column
  });

  it("narrow, scrolled to the card (the avatar over the text): a landing spot only if one is clear", () => {
    const to = landingSpot(phone);
    if (to) {
      expect(onScreen(to, phone)).toBe(true);
      expect(covers(to, phone)).toBe(false);
    }
  });

  it("curves start and end at the two spots", () => {
    const c = curveOf("out-right", { x: 10, y: 20 }, { x: 30, y: 40 }, { W: 100, tok: 10 });
    expect(pointOn(c, 0)).toEqual({ x: 10, y: 20 });
    expect(pointOn(c, 1)).toEqual({ x: 30, y: 40 });
    expect(pointOn(c, 0.5).x).toBeGreaterThanOrEqual(100 + 10);
  });

  it("off screen covers nothing", () => {
    expect(covers({ x: -100, y: 100 }, { ...phone, avoid: [B(-200, 0, 0, 200)] })).toBe(false);
  });
});
