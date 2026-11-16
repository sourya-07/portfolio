import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { AREA_SCENES } from "./areaScenes";
import {
  arcCard,
  arcCardPlace,
  arcRadius,
  arcRow,
  arcTurn,
  areasLayout,
  areasLean,
  areasProgress,
  areasSpan,
  AREAS_STEP,
  listCard,
  roundBuild,
} from "./areasArc";
import { markFor } from "./areasArc.client";

// "What I do" on the arc (the demo's look B, design/demo/src/areas.js parts 2 and 4): pure maths, demo numbers.

it("paces by the card: about 4 screens for five cards, with the approved rests", () => {
  expect(AREAS_STEP).toBe(0.66);
  expect(areasSpan(5, 900)).toBeCloseTo(2376);
  expect(areasLayout(900, 5)).toEqual({ lead: 135, tail: 180, height: 3591 });
});

it("progress: 0 through the first rest, 1 from the last one, linear between", () => {
  const { lead, tail, height } = areasLayout(900, 5);
  expect(areasProgress(0, height, 900, lead, tail)).toBe(0);
  expect(areasProgress(-lead, height, 900, lead, tail)).toBe(0);
  expect(areasProgress(-(lead + 2376 / 2), height, 900, lead, tail)).toBeCloseTo(0.5);
  expect(areasProgress(-(height - 900), height, 900, lead, tail)).toBe(1);
});

it("the drum: cards 38 deg apart, neighbours 16 px apart, the row turned back by f cards", () => {
  expect(arcRadius(800)).toBeCloseTo(816 / ((38 * Math.PI) / 180));
  expect(arcCardPlace(2, 1234.56)).toBe("rotateY(76deg) translateZ(1234.6px)");
  expect(arcRow(1.5, 1000)).toBe("translateZ(-1000.0px) rotateY(-57.000deg)");
  expect(arcRow(1.5, 1000, 1.234)).toBe("skewX(1.23deg) translateZ(-1000.0px) rotateY(-57.000deg)");
});

it("the drum rests a little at each card and turns between them", () => {
  expect(arcTurn(0, 5).f).toBe(0);
  expect(arcTurn(0.25, 5).f).toBe(1); // on the second card
  expect(arcTurn(0.25 + 0.1 / 4, 5).f).toBe(1); // still resting just after it
  expect(arcTurn(0.375, 5).f).toBeCloseTo(1.5); // half way to the third
  expect(arcTurn(1, 5)).toEqual({ f: 4, fl: 4 });
});

it("the card in front is clear, built and live; further round, more veiled (at most 0.62)", () => {
  expect(arcCard(1, 1, 1)).toEqual({ dim: 0, k: 1, p: 0.5, live: true });
  expect(arcCard(2, 1, 1)).toMatchObject({ k: 0, live: false });
  expect(arcCard(3, 1, 1).dim).toBe(0.62);
  expect(arcCard(0, 1, 1)).toMatchObject({ k: 1, live: false }); // passed: stays built
});

it("a drawing is built over the last 0.6 of a card before the front (k = clamp01((0.72 - d) / 0.6)), its loop only from d < -0.4 on", () => {
  expect(arcCard(2, 1.28, 1.28).k).toBeCloseTo(0); // d = 0.72: not started
  expect(arcCard(2, 1.58, 1.58).k).toBeCloseTo(0.5); // d = 0.42: half built
  expect(arcCard(2, 1.9, 1.9)).toMatchObject({ k: 1, live: true }); // d = 0.1: built, alive
  expect(arcCard(2, 2.39, 2.39).live).toBe(true); // d = -0.39: still the one in front
  expect(arcCard(2, 2.41, 2.41).live).toBe(false); // d = -0.41: the next one takes over
  // the veil: smooth(0.15, 1.6, |d|) x 0.8, at most 0.62, to 1/100
  expect(arcCard(2, 2.15, 2.15).dim).toBe(0);
  expect(arcCard(2, 1.125, 1.125).dim).toBe(0.4);
  expect(arcCard(4, 0, 0).dim).toBe(0.62);
  // the rule fills while the card is current: 0.5 - (i - fl), from the raw progress (not the resting turn)
  expect(arcCard(2, 2, 1.75).p).toBe(0.25);
  expect(arcCard(2, 2, 2.5).p).toBe(1);
});

it("the list: a drawing is built as it comes up the screen; only a built one on the screen can be live", () => {
  expect(listCard(800, 300, 760, 600, 900).k).toBeCloseTo(0.2025, 4);
  expect(listCard(800, 300, 760, 600, 900).off).toBe(Infinity);
  expect(listCard(200, 300, 160, 600, 900)).toMatchObject({ k: 1, off: 28 });
});

it("rounds the build as the demo writes it", () => {
  expect(roundBuild(0.12345, 0.6789)).toEqual([0.1225, 0.68]);
});

it("matches a technology to its mark as the demo does", () => {
  const tech = new Map([
    ["express", "ex"],
    ["react", "r"],
    ["expo", "expo"],
  ]);
  expect(markFor(tech, "React")).toBe("r");
  expect(markFor(tech, "Express.js")).toBe("ex");
  expect(markFor(tech, "React Native (Expo)")).toBe("expo");
  expect(markFor(tech, "REST APIs")).toBe("");
});

it("the drawings carry no style attribute and no words (the CSP; no new claims)", () => {
  expect(AREA_SCENES).toHaveLength(5);
  for (const s of AREA_SCENES) {
    expect(s.startsWith("<svg")).toBe(true);
    expect(s).not.toMatch(/style=/);
    expect(s).not.toMatch(/<text/);
  }
});

it("the styles: no demo-only selectors, loops only while not reduced", () => {
  const css = readFileSync(new URL("../styles/areasArc.css", import.meta.url), "utf8");
  expect(css).not.toMatch(/body\.|data-view|data-look/);
  for (const m of css.matchAll(/^[^\n{]*\{[^}]*animation:[^}]*\}/gm)) expect(m[0]).toMatch(/html\.js:not\(\.rm\)|@keyframes/);
});

it("the styles: the designer's numbers (STATUS.md, AREAS)", () => {
  const css = readFileSync(new URL("../styles/areasArc.css", import.meta.url), "utf8").replace(/\s+/g, " ");
  const held = "html.pinned .areas:not(.nofit)";
  // card width, the 6 s loop, the perspective, the row up to 640 px, the held block's padding, the heading
  expect(css).toContain(`${held} { --cw: min(max(calc(480px + 27.2vw), 780px), calc(100vw - 2 * var(--pad) - 100px), 1060px);`);
  expect(css).toContain(".vz { --cy: 6s;");
  expect(css).toMatch(/html\.pinned \.areas:not\(\.nofit\) \.sec-pad \{[^}]*perspective: 2400px;/);
  expect(css).toMatch(/html\.pinned \.areas:not\(\.nofit\) \.area-rows \{[^}]*flex: 0 1 640px;[^}]*transform-style: preserve-3d;/);
  expect(css).toContain(`${held} .areas-sticky { justify-content: flex-start; padding: 96px 0 clamp(76px, 14vh, 132px); }`);
  expect(css).toContain(`${held} .h-xl { font-size: min(var(--t-xl), 9vh); }`);
  // the number row hides on a window under 700 px tall
  expect(css).toContain(`@media (max-height: 700px) { ${held} .area-no { display: none; }`);
  // without JavaScript the additions stay hidden: the approved plain list
  expect(css).toContain(".area-no, .area-viz, .area-veil, .chip-ic { display: none; }");
  // the height before the script measures = areasLayout() for 5 cards: 3.99 screens
  expect(css).toContain(`${held} { height: calc(135vh + (var(--areas-n, 5) - 1) * 66vh); }`);
  expect(areasLayout(1000, 5).height).toBe(3990);
});

it("the lean: about 1 deg at a normal wheel speed, at most 3, flat when still or not allowed", () => {
  let lean = 0;
  for (let i = 0; i < 60; i++) lean = areasLean(lean, 14, true);
  expect(lean).toBeCloseTo(0.98, 2);
  for (let i = 0; i < 60; i++) lean = areasLean(lean, 400, true);
  expect(lean).toBeCloseTo(3, 5);
  for (let i = 0; i < 60; i++) lean = areasLean(lean, 0, true);
  expect(lean).toBe(0);
  for (let i = 0; i < 60; i++) lean = areasLean(lean, 30, false);
  expect(lean).toBe(0);
});
