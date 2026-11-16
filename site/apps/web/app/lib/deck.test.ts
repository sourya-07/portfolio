import { describe, expect, it } from "vitest";
import {
  deckFits,
  deckLayout,
  deckMode,
  deckPeek,
  deckPicture,
  deckSheet,
  deckSlot,
  deckState,
  HOLD,
  pileSheet,
  pileTop,
  PRE,
  roundK,
  slotPath,
  STEP,
  storyRestY,
  TOKEN_LANDS_IN,
  tokenLook,
  tokenTransform,
} from "./deck";
import { smooth } from "./motion";

// The maths of the Experience "Deck" (the demo's experience.js lookA; numbers in design/shots/experience/STATUS.md).

const H = 900,
  n = 5;
const L = deckLayout(H, n);
const span = L.height - H;
/** The section top at which progress p is reached (deck: p = (y - lead) / (span - lead - tail)). */
const topAt = (p: number) => -(L.lead + p * (span - L.lead - L.tail));

describe("deck layout and mode", () => {
  it("holds the screen for 5.62 screens: H + 0.1 H + n * 0.86 H + 0.22 H", () => {
    expect(STEP).toBe(0.86);
    expect(L).toEqual({ lead: 90, tail: 198, height: 5058 });
    expect(L.height / H).toBeCloseTo(5.62, 2);
  });

  it("picks list under reduced motion, deck where held, pile elsewhere", () => {
    expect(deckMode(true, false)).toBe("deck");
    expect(deckMode(false, false)).toBe("pile");
    expect(deckMode(true, true)).toBe("list");
    expect(deckMode(false, true)).toBe("list");
  });

  it("peek is clamp(20, 0.034 H, 30), rounded", () => {
    expect(deckPeek(900)).toBe(30);
    expect(deckPeek(720)).toBe(24);
    expect(deckPeek(400)).toBe(20);
    expect(deckPeek(2000)).toBe(30);
  });

  it("the words fit when no sheet needs more than its room plus 1 px", () => {
    expect(deckFits([[386, 473], [300, 473]])).toBe(true);
    expect(deckFits([[474, 473]])).toBe(true);
    expect(deckFits([[386, 473], [475, 473]])).toBe(false);
  });
});

describe("deck state", () => {
  it("before and at the start: story 0 rests, nothing filed", () => {
    const s = deckState(500, L.height, H, n, L.lead, L.tail);
    expect(s).toMatchObject({ i: 0, u: 0, F: 0, end: 0 });
    expect(s.enter).toBeCloseTo(400 / 900);
    expect(s.fan).toBeCloseTo(smooth(0.35, 1, 400 / 900));
    expect(deckState(0, L.height, H, n, L.lead, L.tail)).toMatchObject({ i: 0, u: 0, F: 0, enter: 1, fan: 1 });
  });

  it("a story rests while u < HOLD, then F steps to the next on smooth(HOLD, 1, u)", () => {
    expect(HOLD).toBe(0.7);
    const rest = deckState(topAt(0.1), L.height, H, n, L.lead, L.tail); // f = 0.5
    expect(rest.i).toBe(0);
    expect(rest.u).toBeCloseTo(0.5);
    expect(rest.F).toBe(0);
    const over = deckState(topAt(0.17), L.height, H, n, L.lead, L.tail); // f = 0.85
    expect(over.u).toBeCloseTo(0.85);
    expect(over.F).toBeCloseTo(smooth(0.7, 1, 0.85)); // 0.5
    const s3 = deckState(topAt(0.5), L.height, H, n, L.lead, L.tail); // f = 2.5
    expect(s3.i).toBe(2);
    expect(s3.F).toBe(2);
  });

  it("the last sheet stays (F = i) and its slot is ticked over the tail", () => {
    const last = deckState(topAt(0.99), L.height, H, n, L.lead, L.tail);
    expect(last.i).toBe(4);
    expect(last.F).toBe(4);
    expect(last.end).toBe(0);
    const out = deckState(-span, L.height, H, n, L.lead, L.tail);
    expect(out.i).toBe(4);
    expect(out.u).toBeLessThan(1);
    expect(out.end).toBe(1);
    const half = deckState(-(span - L.tail / 2), L.height, H, n, L.lead, L.tail);
    expect(half.end).toBeCloseTo(smooth(0.2, 0.8, 0.5));
  });
});

describe("sheets", () => {
  const g = slotPath({ left: 72, top: 300, width: 1296, height: 520 }, { left: 646, top: 182, width: 138, height: 64 });

  it("the way to a slot: centres in x, tops in y, the size ratio", () => {
    expect(g.x).toBeCloseTo(646 + 69 - (72 + 648));
    expect(g.y).toBe(-118);
    expect(g.sx).toBeCloseTo(138 / 1296);
    expect(g.sy).toBeCloseTo(64 / 520);
  });

  it("a waiting sheet: lifted by peek * d * fan, scaled 1 - 0.06 d, veiled min(0.8, 0.36 d), z 10 - j", () => {
    const a = deckSheet(1, 0, 0, 30, 1, g);
    expect(a).toEqual({ tf: "translate3d(0, -30.0px, 0) scale(0.9400)", op: "1", dim: 0.36, z: "9", out: false, done: 0 });
    const b = deckSheet(2, 0, 0, 30, 0.5, g);
    expect(b.tf).toBe("translate3d(0, -30.0px, 0) scale(0.8800)");
    expect(b.op).toBe("0.60"); // fades from d = 1.6 to 2.6
    expect(b.dim).toBe(0.72);
    expect(deckSheet(3, 0, 0, 30, 1, g).op).toBe("0");
    expect(deckSheet(4, 0, 0, 30, 1, g).dim).toBe(0.8);
    expect(deckSheet(0, 0, 0, 30, 1, g)).toMatchObject({ tf: "translate3d(0, 0.0px, 0) scale(1.0000)", op: "1", dim: 0, z: "10" });
  });

  it("a leaving sheet goes to its slot as a small copy of itself, turning and coming back straight", () => {
    const half = deckSheet(0, 0.5, 0, 30, 1, g);
    expect(half.out).toBe(true);
    expect(half.z).toBe("20");
    expect(half.op).toBe("1.00");
    expect(half.dim).toBeCloseTo(0);
    expect(half.tf).toBe(
      `translate3d(${(g.x * 0.5).toFixed(1)}px, ${(g.y * 0.75).toFixed(1)}px, 0) rotate(-5.00deg) scale(${(1 + (g.sx - 1) * 0.5).toFixed(4)}, ${(1 + (g.sy - 1) * 0.5).toFixed(4)})`,
    );
    const near = deckSheet(0, 0.95, 0, 30, 1, g);
    expect(near.done).toBeCloseTo(smooth(0.82, 1, 0.95));
    expect(+near.op).toBeCloseTo(1 - smooth(0.86, 1, 0.95), 2);
    expect(near.dim).toBeCloseTo(smooth(0.72, 0.95, 0.95));
  });

  it("a filed sheet keeps its last transform, hidden, and its slot stays done", () => {
    expect(deckSheet(0, 1, 1, 30, 1, g)).toEqual({ tf: null, op: "0", dim: 0, z: "1", out: true, done: 1 });
  });
});

describe("slots", () => {
  it("the current slot is round(F); fill steps of 1/50; its foot line is u / HOLD (last: u / 0.9)", () => {
    const s = deckState(topAt(0.06), L.height, H, n, L.lead, L.tail); // f = 0.3
    expect(deckSlot(0, s, n, 0)).toEqual({ done: 0, cls: "cur", u: 0.43 });
    expect(deckSlot(1, s, n, 0)).toEqual({ done: 0, cls: "", u: 0 });
    const last = deckState(topAt(0.95), L.height, H, n, L.lead, L.tail); // f = 4.75
    expect(deckSlot(4, last, n, 0).u).toBeCloseTo(Math.round((0.75 / 0.9) * 100) / 100);
    expect(deckSlot(3, last, n, 1)).toEqual({ done: 1, cls: "done", u: 0 });
    expect(deckSlot(2, last, n, 0.51).cls).toBe("done");
    expect(deckSlot(2, last, n, 0.123).done).toBe(0.12);
  });

  it("the last slot fills from `end`, not from its sheet", () => {
    const out = deckState(-span, L.height, H, n, L.lead, L.tail);
    expect(deckSlot(4, out, n, 0)).toMatchObject({ done: 1, cls: "done" });
  });
});

describe("pictures", () => {
  it("the first is part-built as the section comes up; the one in front is built by u; passed ones complete", () => {
    const before = deckState(H * 0.5, L.height, H, n, L.lead, L.tail);
    expect(deckPicture(0, before, n).k).toBe(0);
    const up = deckState(0, L.height, H, n, L.lead, L.tail);
    expect(deckPicture(0, up, n).k).toBeCloseTo(0.3);
    const mid = deckState(topAt(0.3), L.height, H, n, L.lead, L.tail); // f = 1.5
    expect(deckPicture(0, mid, n)).toEqual({ k: 1, live: false });
    expect(deckPicture(1, mid, n).k).toBeCloseTo(0.94);
    expect(deckPicture(2, mid, n).k).toBe(0);
    expect(deckPicture(3, mid, n).k).toBe(0);
    const early = deckState(topAt(0.21), L.height, H, n, L.lead, L.tail); // f = 1.05
    expect(deckPicture(1, early, n).k).toBe(PRE);
  });

  it("the next one gets PRE during the hand-over", () => {
    const over = deckState(topAt(0.17), L.height, H, n, L.lead, L.tail); // f = 0.85
    expect(deckPicture(1, over, n).k).toBeCloseTo(smooth(0.7, 1, 0.85) * PRE);
  });

  it("the loop runs from u 0.53 to HOLD + 0.06, and to the end on the last", () => {
    const at = (p: number, j: number) => deckPicture(j, deckState(topAt(p), L.height, H, n, L.lead, L.tail), n).live;
    expect(at(0.1, 0)).toBe(false); // u 0.5
    expect(at(0.11, 0)).toBe(true); // u 0.55
    expect(at(0.15, 0)).toBe(true); // u 0.75
    expect(at(0.154, 0)).toBe(false); // u 0.77
    expect(at(0.99, 4)).toBe(true);
  });

  it("k is written in steps of 1/400", () => {
    expect(roundK(0.12345)).toBe(0.1225);
    expect(roundK(1)).toBe(1);
  });
});

describe("slot buttons", () => {
  it("a press goes to where its story rests (p = (i + 0.35) / n)", () => {
    for (let i = 0; i < n; i++) {
      const y = storyRestY(3000, L.height, H, i, n, L.lead, L.tail);
      const s = deckState(3000 - y, L.height, H, n, L.lead, L.tail);
      expect(s.i).toBe(i);
      expect(s.u).toBeCloseTo(0.35, 2);
      expect(s.F).toBe(i);
    }
  });
});

describe("pile", () => {
  it("a sheet sticks at base + 9 i, higher if it is taller than the screen", () => {
    expect(pileTop(844, 0, 600)).toBeCloseTo(75.96);
    expect(pileTop(844, 2, 600)).toBeCloseTo(93.96);
    expect(pileTop(844, 1, 800)).toBe(844 - 800 - 14);
    expect(pileTop(500, 0, 300)).toBe(56);
    expect(pileTop(1200, 0, 300)).toBe(84);
  });

  it("a covered sheet steps back (scale 1 - 0.05 smooth(cover)) under a veil of 0.55 cover; its picture is built as it comes up", () => {
    const free = pileSheet(844, 76, 600, 76, 900);
    expect(free).toEqual({ tf: "", dim: 0, k: 1, live: true });
    const covered = pileSheet(844, 76, 600, 76, 76 + 600 - 540); // cover = 1
    expect(covered.tf).toBe("scale(0.9500)");
    expect(covered.dim).toBeCloseTo(0.55);
    expect(covered.live).toBe(false);
    const coming = pileSheet(844, 76, 600, 844 * 0.96 - 844 * 0.25, null);
    expect(coming.k).toBeCloseTo(0.5);
    expect(coming.live).toBe(false);
  });
});

describe("M8: the token lands in the deck", () => {
  it("lands in the first slot (the recommended answer; one constant to change)", () => {
    expect(TOKEN_LANDS_IN).toBe("slot");
  });

  it("starts big and turned at the middle of the slot row, travels to the landing point and sinks into it", () => {
    const from = { x: 292, y: 0 };
    expect(tokenLook(0, from)).toEqual({ x: 292, y: 0, scale: 2.6, rot: 45, op: 1 });
    const mid = tokenLook(0.5, from);
    expect(mid.x).toBeCloseTo(146);
    expect(mid.rot).toBeCloseTo(22.5);
    expect(mid.scale).toBeCloseTo(1.8);
    expect(mid.op).toBe(1);
    const landed = tokenLook(1, from);
    expect(landed).toMatchObject({ y: 0, rot: 0, op: 0 });
    expect(landed.x).toBeCloseTo(0);
    expect(landed.scale).toBeCloseTo(0.55);
    expect(tokenTransform(tokenLook(0, from))).toBe("translate3d(292.0px, 0.0px, 0) rotate(45.00deg) scale(2.6000)");
  });
});
