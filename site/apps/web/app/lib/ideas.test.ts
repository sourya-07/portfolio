import { expect, it } from "vitest";
import { IDENTITY } from "@portfolio/content";
import {
  COUNT_MS,
  DAYLIGHT_FIELDS,
  RAIL_LABEL_MS,
  countUpText,
  easeOutCubic,
  fieldSize,
  fieldTransform,
  footFill,
  istTime,
  jobLogState,
  markStrokes,
  markedParts,
  msToNextMinute,
  pillPlace,
  railDarkFor,
  railLabelOut,
  railPlace,
  stepIndex,
  stepMarks,
  topLine,
} from "./ideas";
import { laptopZoom } from "./motion";

// Phase 6g: the picked ideas' pure parts, with the demo's numbers (scratchpad ideas-picked/src/app.js).

const LENS = [8, 7, 6, 4]; // Received, Checked, Queued, Sent
const atU = (u: number) => 0.6 + u * 0.31;

it("job log: hidden before p 0.585, then each gate types with the scroll and ticks at 72 % of its stretch", () => {
  expect(jobLogState(0.58, LENS, false, false)).toEqual({ on: false, cur: -1, letters: 0, done: 0, show: 0 });
  expect(jobLogState(0.59, LENS, false, false)).toMatchObject({ on: true, cur: -1, done: 0 });
  // gate 0 (u 0..0.25): local = 4u; letters = ceil(clamp01(local / 0.6) * 8), at least 1
  expect(jobLogState(atU(0), LENS, false, false)).toMatchObject({ cur: 0, letters: 1, done: 0, show: 0 });
  expect(jobLogState(atU(0.0375), LENS, false, false)).toMatchObject({ cur: 0, letters: 2 }); // local 0.15 -> 0.25 * 8
  expect(jobLogState(atU(0.075), LENS, false, false)).toMatchObject({ cur: 0, letters: 4 }); // local 0.3 -> half
  expect(jobLogState(atU(0.15), LENS, false, false)).toMatchObject({ cur: 0, letters: 8 }); // local 0.6: whole word
  expect(jobLogState(atU(0.17), LENS, false, false)).toMatchObject({ cur: 0, letters: 8, done: 0 }); // local 0.68
  expect(jobLogState(atU(0.185), LENS, false, false)).toEqual({ on: true, cur: -1, letters: 0, done: 1, show: 0 }); // local 0.74: ticked
  // gate 2 half typed, two ticks behind it
  expect(jobLogState(atU(0.5 + 0.07), LENS, false, false)).toEqual({ on: true, cur: 2, letters: 3, done: 2, show: 2 }); // local 0.28 -> 2.8 of 6
  // scrolling back un-types: the same p gives the same state
  expect(jobLogState(atU(0.0375), LENS, false, false).letters).toBe(2);
  expect(jobLogState(atU(1), LENS, false, false)).toEqual({ on: true, cur: -1, letters: 0, done: 4, show: 3 });
});

it("job log: reduced motion shows all four ticked at once; the Still tier ticks all four once the card shows", () => {
  expect(jobLogState(0.37, LENS, true, true)).toEqual({ on: true, cur: -1, letters: 0, done: 4, show: 3 });
  expect(jobLogState(0.3, LENS, true, false)).toMatchObject({ on: false, done: 4 });
  expect(jobLogState(0.7, LENS, true, false)).toMatchObject({ on: true, cur: -1, done: 4 });
});

const BOXES: [number, number][] = [
  [0, 100],
  [120, 220],
  [240, 460],
  [480, 620],
  [640, 760],
];

it("area pill: sits on a name, stretches between two (front first, back after), closes on the next", () => {
  expect(pillPlace(0, BOXES, 760)).toEqual({ l: 0, r: 660, cur: 0 });
  // one card in (t = 1/4): exactly on the second name
  expect(pillPlace(0.25, BOXES, 760)).toEqual({ l: 120, r: 540, cur: 1 });
  // k = 0.3 into the step: the front has started (smooth(0.26, 0.62)), the back has not (smooth(0.38, 0.74))
  const a = pillPlace(0.3 / 4, BOXES, 760);
  expect(a.l).toBe(0);
  expect(760 - a.r).toBeGreaterThan(100);
  expect(a.cur).toBe(0);
  // k = 0.5: stretched over both
  const b = pillPlace(0.5 / 4, BOXES, 760);
  expect(b.l).toBeGreaterThan(0);
  expect(b.l).toBeLessThan(120);
  expect(760 - b.r).toBeGreaterThan(170); // past the middle of the second name
  expect(b.cur).toBe(1); // round(0.5)
  // k = 0.8: closed on the next
  expect(pillPlace(0.8 / 4, BOXES, 760)).toMatchObject({ l: 120, r: 540 });
  expect(pillPlace(1, BOXES, 760)).toEqual({ l: 640, r: 0, cur: 4 });
  expect(pillPlace(1.5, BOXES, 760)).toEqual({ l: 640, r: 0, cur: 4 }); // clamped
});

it("step rail: marks a quarter screen above each section, increasing; index and token place from the scroll", () => {
  const H = 900;
  const at = stepMarks([0, 900, 2000, 5000, 9000, 11000, 13000, 19000], H, 19500);
  expect(at).toEqual([0, 675, 1775, 4775, 8775, 10775, 12775, 18775]);
  // clamped to the page end and kept apart by at least 1 px
  expect(stepMarks([0, 100, 150, 30000, 31000], H, 20000)).toEqual([0, 1, 2, 20000, 20001]);
  expect(stepIndex(0, at)).toBe(0);
  expect(stepIndex(674, at)).toBe(0);
  expect(stepIndex(675, at)).toBe(1);
  expect(stepIndex(99999, at)).toBe(7);
  // half way from About's mark to What I do's: the token is half way between dots 2 and 3
  expect(railPlace((675 + 1775) / 2, at, 1)).toBeCloseTo(1.5 / 7, 10);
  expect(railPlace(18775, at, 7)).toBe(1);
  // phones: the top line grows with the page; reduced motion: eight steps
  expect(topLine(9750, 19500, 4, 8, false)).toBe(0.5);
  expect(topLine(9750, 19500, 4, 8, true)).toBeCloseTo(4 / 7, 10);
});

it("step rail: the label stays out for 1.5 s after a new step", () => {
  expect(RAIL_LABEL_MS).toBe(1500);
  expect(railLabelOut(1000, 1000)).toBe(true);
  expect(railLabelOut(1000, 2499)).toBe(true);
  expect(railLabelOut(1000, 2500)).toBe(false);
});

it("step rail: turns light once the zoomed laptop's frame covers the right margin", () => {
  const W = 1440,
    H = 900,
    base = { left: 324, top: 310.5, width: 792, height: 495 };
  expect(railDarkFor(laptopZoom(0, base, W, H), 0, W, H, false)).toBe(false); // at rest, p = 0
  expect(railDarkFor(laptopZoom(0.01, base, W, H), 0.01, W, H, false)).toBe(false); // just starting
  expect(railDarkFor(laptopZoom(0.1, base, W, H), 0.1, W, H, false)).toBe(true); // the screen covers the window
  expect(railDarkFor(laptopZoom(1, base, W, H), 1, W, H, false)).toBe(true); // stays light to the end
  expect(railDarkFor(laptopZoom(1, base, W, H, true), 1, W, H, true)).toBe(false); // never under reduced motion
});

it("footer fill: 0 when the footer arrives, full a little past the end, the token at p > 0.985", () => {
  expect(footFill(300, 300)).toEqual({ fp: "0.0%", done: false });
  expect(footFill(500, 300)).toEqual({ fp: "0.0%", done: false });
  expect(footFill(150, 300)).toEqual({ fp: `${((0.5 / 0.94) * 106).toFixed(1)}%`, done: false });
  expect(footFill(18, 300).fp).toBe("106.0%"); // p = 0.94: the amber edge has left the last letter
  expect(footFill(4.6, 300).done).toBe(false); // p = 0.9847
  expect(footFill(4.4, 300).done).toBe(true);
  expect(footFill(0, 300)).toEqual({ fp: "106.0%", done: true });
  expect(footFill(-40, 300)).toEqual({ fp: "106.0%", done: true }); // overscroll
});

it("markers: the three phrases are marked in order and the text stays whole", () => {
  const parts = markedParts(IDENTITY.about.lede, IDENTITY.about.marks);
  expect(parts.map((p) => p.text).join("")).toBe(IDENTITY.about.lede);
  expect(parts.filter((p) => p.mark).map((p) => p.text)).toEqual([...IDENTITY.about.marks]);
  expect(markedParts("a b c", ["x"])).toEqual([{ text: "a b c", mark: false }]);
  expect(markedParts("one two one", ["one", "one"])).toEqual([
    { text: "one", mark: true },
    { text: " two ", mark: false },
    { text: "one", mark: true },
  ]);
});

it("markers: the strokes grow one after another as the paragraph comes to the middle", () => {
  const H = 900;
  // paragraph middle at 0.84 H: nothing yet; at 0.48 H: all three done
  expect(markStrokes(H, 0.84 * H - 50, 100, 3)).toEqual(["0.000", "0.000", "0.000"]);
  expect(markStrokes(H, 0.48 * H - 50, 100, 3)).toEqual(["1.000", "1.000", "1.000"]);
  const mid = markStrokes(H, 0.66 * H - 50, 100, 3).map(Number); // t = 0.5
  expect(mid[0]).toBeCloseTo(clampTo((0.5 * 3.6) / 1.6), 3);
  expect(mid[1]).toBeCloseTo((0.5 * 3.6 - 1) / 1.6, 3);
  expect(mid[2]).toBe(0);
});
const clampTo = (v: number) => Math.min(1, Math.max(0, v));

it("counting numbers: every run of digits rolls, commas and words kept; ease-out cubic over 1.1 s", () => {
  expect(COUNT_MS).toBe(1100);
  expect(countUpText("5,200+", 0)).toBe("0+");
  expect(countUpText("5,200+", 0.5)).toBe("2,600+");
  expect(countUpText("5,200+", 1)).toBe("5,200+");
  expect(countUpText("2–4 hrs", 0.5)).toBe("1–2 hrs");
  expect(countUpText("450+", 1)).toBe("450+");
  expect(easeOutCubic(0)).toBe(0);
  expect(easeOutCubic(0.5)).toBe(0.875);
  expect(easeOutCubic(1)).toBe(1);
  expect(easeOutCubic(2)).toBe(1);
});

it("local time: HH:MM in India (UTC+5:30), and the next redraw just after the minute turns", () => {
  expect(istTime(new Date("2026-12-05T17:11:00Z"))).toBe("22:41");
  expect(istTime(new Date("2026-12-05T18:30:00Z"))).toBe("00:00");
  expect(istTime(new Date("2026-12-05T03:35:59Z"))).toBe("09:05");
  expect(msToNextMinute(new Date(2026, 11, 5, 10, 0, 15, 500))).toBe(44540);
  expect(msToNextMinute(new Date(2026, 11, 5, 10, 0, 0, 0))).toBe(60040);
});

it("Daylight: nine fields; still fields rest at their place; moving ones lag the page and never cross the ends", () => {
  expect(DAYLIGHT_FIELDS).toHaveLength(9);
  expect(fieldSize(1440)).toBe(1152);
  expect(fieldSize(390)).toBe(560);
  expect(fieldSize(2000)).toBe(1180);
  const f = DAYLIGHT_FIELDS[4]!, // x 0.84, y 0.5, s 0.55, dx -70
    h = 10000,
    w = 1440,
    H = 900,
    D = 1152;
  // standing still: placed at rest whatever the scroll
  const rest = `translate3d(${(0.84 * w - 150).toFixed(1)}px, ${(0.5 * h - 150).toFixed(1)}px, 0) scale(${(D / 300).toFixed(3)})`;
  expect(fieldTransform(f, 0, h, w, H, false, false)).toBe(rest);
  expect(fieldTransform(f, 9000, h, w, H, false, false)).toBe(rest);
  // moving: 1000 px of scroll past its rest moves it 450 px down and 70 px left
  expect(fieldTransform(f, 6000, h, w, H, true, false)).toBe(`translate3d(${(0.84 * w - 70 - 150).toFixed(1)}px, ${(5450 - 150).toFixed(1)}px, 0) scale(3.840)`);
  // far from the screen and already placed: left where it is
  expect(fieldTransform(f, 0, h, w, H, true, true)).toBeNull();
  // the first field never rises above the top of the light sections
  const top = DAYLIGHT_FIELDS[0]!;
  expect(fieldTransform(top, -2000, h, w, H, true, false)).toMatch(new RegExp(`, ${(D / 2 - 150).toFixed(1)}px, 0\\)`));
});
