import { expect, it } from "vitest";
import { keepScaleFov, steadyHeight, TOOLBAR_BAND, toolbarStep } from "./steadyHeight";

// Phase 9b: a phone toolbar collapsing or coming back is not a resize (lib/steadyHeight.ts).

it("a toolbar step is a small height-only change, on touch only", () => {
  expect(toolbarStep(390, 844, 390, 764, true)).toBe(true);
  expect(toolbarStep(390, 764, 390, 844, true)).toBe(true);
  expect(toolbarStep(390, 844, 390, 844 - TOOLBAR_BAND - 1, true)).toBe(false); // too far: a real resize
  expect(toolbarStep(390, 844, 844, 390, true)).toBe(false); // turned on its side
  expect(toolbarStep(390, 844, 391, 844, true)).toBe(false);
  expect(toolbarStep(390, 844, 390, 844, true)).toBe(true); // back to the size it was built for: still nothing to build
  expect(toolbarStep(1440, 900, 1440, 820, false)).toBe(false); // a mouse window follows every resize
});

it("with touch the scroll height holds still through toolbar steps", () => {
  let s = steadyHeight(null, 390, 844, 844, true);
  expect(s.h).toBe(844);
  s = steadyHeight(s, 390, 764, 844, true); // the toolbar comes back
  expect(s.h).toBe(844);
  s = steadyHeight(s, 390, 844, 844, true);
  expect(s.h).toBe(844);
});

it("a real phone starts at the tall viewport when the toolbar is shown at load", () => {
  // iOS: innerHeight 664 with the toolbar, 100lvh 745 without it
  let s = steadyHeight(null, 390, 664, 745, true);
  expect(s.h).toBe(745);
  s = steadyHeight(s, 390, 745, 745, true); // the toolbar collapses: no jump
  expect(s.h).toBe(745);
});

it("without a known tall viewport it grows within the band, and starts again on a new width or a big change", () => {
  let s = steadyHeight(null, 390, 700, 700, true);
  s = steadyHeight(s, 390, 760, 700, true);
  expect(s.h).toBe(760);
  s = steadyHeight(s, 390, 700, 700, true);
  expect(s.h).toBe(760);
  s = steadyHeight(s, 844, 390, 390, true); // turned
  expect(s).toEqual({ w: 844, h: 390 });
  s = steadyHeight(s, 844, 200, 390, true); // far beyond the band (a keyboard, a split screen)
  expect(s.h).toBe(200);
  // a tall viewport more than a toolbar away is not used
  expect(steadyHeight(null, 390, 400, 900, true).h).toBe(400);
});

it("without touch it is the window height", () => {
  let s = steadyHeight(null, 1440, 900, 900, false);
  s = steadyHeight(s, 1440, 820, 900, false);
  expect(s.h).toBe(820);
});

it("keepScaleFov keeps the scene's pixel size when only the height changes", () => {
  expect(keepScaleFov(40, 844, 844)).toBe(40);
  const fov = keepScaleFov(40, 764, 844);
  // pixels per world unit: h / (2 tan(fov/2)) stays the same
  const px = (h: number, f: number) => h / (2 * Math.tan((f * Math.PI) / 360));
  expect(px(764, fov)).toBeCloseTo(px(844, 40), 6);
  expect(keepScaleFov(40, 900, 844)).toBeGreaterThan(40);
});
