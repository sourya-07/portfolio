import { expect, it } from "vitest";
import { cardLean, leanTransform, nextVelocity, ribbonProgress, VEL_STOP } from "./motion";

it("leans cards by vel * 0.09, clamped to ±4.5 degrees (the demo's numbers)", () => {
  expect(cardLean(0)).toBe(0);
  expect(cardLean(10)).toBeCloseTo(0.9, 10);
  expect(cardLean(-20)).toBeCloseTo(-1.8, 10);
  expect(cardLean(50)).toBe(4.5);
  expect(cardLean(1000)).toBe(4.5);
  expect(cardLean(-1000)).toBe(-4.5);
});

it("writes skewY alternating by index with two decimals, and nothing for no lean", () => {
  expect(leanTransform(1.234, 0)).toBe("skewY(1.23deg)");
  expect(leanTransform(1.234, 1)).toBe("skewY(-1.23deg)");
  expect(leanTransform(-4.5, 3)).toBe("skewY(4.50deg)");
  expect(leanTransform(0, 0)).toBe("");
  expect(leanTransform(0, 1)).toBe("");
});

it("smooths the speed as the demo and snaps it to exactly 0 below 0.05 px per frame", () => {
  expect(nextVelocity(0, 100)).toBe(25);
  expect(nextVelocity(25, 0)).toBe(18.75);
  expect(nextVelocity(0.06, 0)).toBe(0); // 0.045 < 0.05
  expect(nextVelocity(-0.06, 0)).toBe(0);
  // a page that stops: the speed reaches 0 in a bounded number of frames, and stays there
  let v = 40;
  let frames = 0;
  while (v !== 0 && frames < 1000) {
    v = nextVelocity(v, 0);
    frames++;
  }
  expect(v).toBe(0);
  expect(frames).toBeLessThan(40);
  expect(nextVelocity(0, 0)).toBe(0);
  // just above the threshold it still counts as moving
  expect(Math.abs(nextVelocity(0.08, 0))).toBeGreaterThanOrEqual(VEL_STOP);
  // a stopped page gives no lean at all
  expect(leanTransform(cardLean(v), 0)).toBe("");
});

it("draws the ribbon as clamp01((H * 0.85 - top) / (height * 0.95))", () => {
  const H = 900;
  expect(ribbonProgress(H, 2000, 1500)).toBe(0); // About below the fold
  expect(ribbonProgress(H, H * 0.85, 1500)).toBe(0); // top just at 85 % of the window
  expect(ribbonProgress(H, H * 0.85 - 0.95 * 1500 * 0.5, 1500)).toBeCloseTo(0.5, 10);
  expect(ribbonProgress(H, -5000, 1500)).toBe(1);
});
