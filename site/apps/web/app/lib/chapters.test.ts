import { PROJECTS } from "@portfolio/content";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CHAPTER_LEAD, CHAPTER_TAIL, chapterAt, chapterHeight, chapterPlay, chapterScrollY, wordShift } from "./chapters";

it("the box is one screen, the two rests and one screen per project (the demo's numbers)", () => {
  expect(CHAPTER_LEAD).toBe(0.08);
  expect(CHAPTER_TAIL).toBe(0.14);
  expect(chapterHeight(900, 4)).toBe(Math.round(900 * 5.22));
});

it("the CSS height used before the script measures matches the project count", () => {
  const css = readFileSync(new URL("../styles/chapters.css", import.meta.url), "utf8");
  const m = /html\.pinned \.work:not\(\.nofit\) \.cards \{[^}]*height: calc\(100vh \* ([\d.]+)\)/.exec(css);
  expect(m).not.toBeNull();
  expect(Number(m![1])).toBeCloseTo(1 + CHAPTER_LEAD + CHAPTER_TAIL + PROJECTS.length, 5);
});

it("finds the chapter on screen and how far through it", () => {
  const H = 1000,
    n = 4,
    h = chapterHeight(H, n); // span = 4000
  expect(chapterAt(500, h, H, n)).toEqual({ i: 0, u: 0, p: 0 }); // not yet reached
  expect(chapterAt(-80, h, H, n)).toEqual({ i: 0, u: 0, p: 0 }); // the rest before the first
  const a = chapterAt(-80 - 1500, h, H, n);
  expect(a.i).toBe(1);
  expect(a.u).toBeCloseTo(0.5);
  expect(chapterAt(-80 - 4000, h, H, n)).toEqual({ i: 3, u: 1, p: 1 });
  expect(chapterAt(-99999, h, H, n).i).toBe(3);
});

it("plays the maps before as done and after as not started; the current one between 0.12 and 0.84", () => {
  expect(chapterPlay(0, 2, 0.5)).toBe(1);
  expect(chapterPlay(3, 2, 0.5)).toBe(0);
  expect(chapterPlay(2, 2, 0.1)).toBe(0);
  expect(chapterPlay(2, 2, 0.48)).toBeCloseTo(0.5);
  expect(chapterPlay(2, 2, 0.9)).toBe(1);
});

it("moves the word a quarter as far as the page, the other way, and finds a chapter's place for the keyboard", () => {
  expect(wordShift(0)).toBe("13.00");
  expect(wordShift(0.5)).toBe("0.00");
  expect(wordShift(1)).toBe("-13.00");
  const H = 1000,
    h = chapterHeight(H, 4);
  expect(chapterScrollY(2000, h, H, 4, 0)).toBe(2000 + 80 + 900);
  expect(chapterScrollY(2000, h, H, 4, 3)).toBe(2000 + 80 + 3900);
  // and that place shows that chapter
  expect(chapterAt(-(chapterScrollY(0, h, H, 4, 2)), h, H, 4).i).toBe(2);
});
