import { expect, it } from "vitest";
import {
  contactProgress,
  darkOnTop,
  darkScreen,
  laptopTransform,
  laptopZoom,
  runLines,
  runProgress,
  runProgressReduced,
} from "./motion";

// The run's pure maths (brief 6d), checked against the demo's tick() numbers (design/demo/src/app.js).
// 1440 x 900: .laptop-wrap is min(56vw, 88vh) = 792 wide, 16:10 = 495 tall, centred at (720, 62% of 900).
const W = 1440,
  H = 900;
const base = { left: 720 - 396, top: 558 - 247.5, width: 792, height: 495 };
// S = max(1440 / 768, 900 / 471) * 1.05
const S = Math.max(1440 / 768, 900 / 471) * 1.05;

it("measures run progress over the run's scroll range and holds two values under reduced motion", () => {
  expect(runProgress(100, 5580, 900)).toBe(0);
  expect(runProgress(0, 5580, 900)).toBe(0);
  expect(runProgress(-2340, 5580, 900)).toBeCloseTo(0.5, 10);
  expect(runProgress(-4680, 5580, 900)).toBe(1);
  expect(runProgress(-9999, 5580, 900)).toBe(1);
  expect(runProgressReduced(900, 900)).toBe(0.37);
  expect(runProgressReduced(540, 900)).toBe(0.37);
  expect(runProgressReduced(539, 900)).toBe(1);
  expect(contactProgress(900, 900)).toBe(0);
  expect(contactProgress(450, 900)).toBe(0.5);
  expect(contactProgress(-10, 900)).toBe(1);
});

it("z = 0: the laptop rests where it is, tilted -6 degrees, at scale 1", () => {
  const l = laptopZoom(0, base, W, H);
  expect(l.z).toBe(0);
  expect(l.sc).toBe(1);
  expect([l.cx, l.cy]).toEqual([720, 558]);
  expect([l.sw, l.sh]).toEqual([768, 471]);
  expect(laptopTransform(l)).toBe("translate(0px, 0px) rotate(-6deg) scale(1)");
  const d = darkScreen(l, W, H);
  expect(d.rect).toEqual({ x: 720 - 384, y: 558 - 235.5, w: 768, h: 471 });
  expect([d.fx, d.fy]).toEqual([1, 1]);
});

it("z = 0.5 (p = 0.05): scale is sqrt(S), the centre is half way to the window's centre", () => {
  const l = laptopZoom(0.05, base, W, H);
  expect(l.z).toBeCloseTo(0.5, 10);
  expect(l.sc).toBeCloseTo(Math.sqrt(S), 10);
  expect(l.cx).toBeCloseTo(720, 10);
  expect(l.cy).toBeCloseTo((558 + 450) / 2, 10);
  expect(laptopTransform(l)).toMatch(/^translate\(0px, -54(\.0+\d*)?px\) rotate\(-3deg\) scale\(/);
  expect(l.sw).toBeCloseTo(768 * Math.sqrt(S), 8);
});

it("z = 1 (p >= 0.1): the screen covers the window with 5 % to spare, centred, upright", () => {
  for (const p of [0.1, 0.5, 1]) {
    const l = laptopZoom(p, base, W, H);
    expect(l.z).toBe(1);
    expect(l.sc).toBeCloseTo(S, 10);
    expect([l.cx, l.cy]).toEqual([720, 450]);
    expect(laptopTransform(l)).toBe(`translate(0px, -108px) rotate(0deg) scale(${l.sc})`);
    expect(Math.min(l.sw / W, l.sh / H)).toBeCloseTo(1.05, 10);
    const d = darkScreen(l, W, H);
    expect(d.rect.x).toBeCloseTo((W - l.sw) / 2, 10);
    expect(d.rect.y).toBeCloseTo((H - l.sh) / 2, 10);
    expect(d.fx).toBeCloseTo(W / l.sw, 10);
    expect(d.fy).toBeCloseTo(H / l.sh, 10);
  }
});

it("the scaled screen grows without a step: its size and centre are continuous through the zoom", () => {
  let prev = laptopZoom(0, base, W, H);
  for (let i = 1; i <= 200; i++) {
    const l = laptopZoom(i * 0.0006, base, W, H);
    expect(Math.abs(l.sw - prev.sw)).toBeLessThan(60);
    expect(Math.abs(l.cy - prev.cy)).toBeLessThan(2);
    prev = l;
  }
});

it("reduced motion, and a hidden laptop box: z = 1, window centre, W/2-wide 16:10 fallback", () => {
  const l = laptopZoom(0.37, { left: 0, top: 0, width: 0, height: 0 }, W, H, true);
  const bw = 720,
    bh = 450;
  const s = Math.max(W / (bw - 24), H / (bh - 24)) * 1.05;
  expect(l.z).toBe(1);
  expect(l.sc).toBeCloseTo(s, 10);
  expect([l.cx, l.cy]).toEqual([720, 450]);
  expect(l.sw).toBeCloseTo((bw - 24) * s, 10);
});

it("the three lines: hidden, fade in over 0.3–0.36, hold, then spread and grow while they fade out by 0.58", () => {
  expect(runLines(0.2)).toEqual({ opacity: 0, scale: 1, spacing: 0 });
  expect(runLines(0.33).opacity).toBeCloseTo(0.5, 10);
  expect(runLines(0.4)).toEqual({ opacity: 1, scale: 1, spacing: 0 });
  const mid = runLines(0.5);
  expect(mid.opacity).toBe(1);
  expect(mid.spacing).toBeCloseTo(0.5 * 1.4, 10);
  expect(mid.scale).toBeCloseTo(1 + 0.25 * 10, 10);
  expect(runLines(0.555).opacity).toBeCloseTo(0.5, 10);
  const end = runLines(0.58);
  expect(end.opacity).toBe(0);
  expect(end.scale).toBe(11);
  expect(end.spacing).toBeCloseTo(1.4, 10);
});

it("the header turns dark once the laptop has zoomed in under it, or once the contact section is under it", () => {
  expect(darkOnTop(0.05, -200, 4000)).toBe(false);
  expect(darkOnTop(0.1, 71, 4000)).toBe(false);
  expect(darkOnTop(0.1, 70, 4000)).toBe(true);
  expect(darkOnTop(0, 900, 70)).toBe(true);
  expect(darkOnTop(1, -5000, -200)).toBe(true);
});
