import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { HIDE_AFTER, HIDE_DOWN, SHOW_UP, headerStart, nextHeaderHide, type HeaderHide } from "./headerHide";

// The header hide rule (brief 6f item 2).

const free = { menuOpen: false, focusInside: false };
const run = (s: HeaderHide, ys: number[], extra = free) => ys.reduce((st, y) => nextHeaderHide(st, { y, ...extra }), s);

it("hides while scrolling down past the first 120 px, and not before", () => {
  expect(HIDE_AFTER).toBe(120);
  expect(run(headerStart(0), [20, 60, 100, 120]).hidden).toBe(false);
  expect(run(headerStart(0), [60, 120, 125]).hidden).toBe(false); // 5 px past the line: not yet
  expect(run(headerStart(0), [60, 120, 120 + HIDE_DOWN]).hidden).toBe(true);
  expect(run(headerStart(0), [100, 300, 600]).hidden).toBe(true);
});

it("ignores a hair of jitter but hides after a small run down", () => {
  const s = run(headerStart(500), [503, 501, 505, 502]);
  expect(s.hidden).toBe(false);
  // measured from the lowest point while shown (500)
  expect(run(s, [500 + HIDE_DOWN - 1]).hidden).toBe(false);
  expect(run(s, [500 + HIDE_DOWN]).hidden).toBe(true);
});

it("comes back as soon as the visitor scrolls up a few px", () => {
  const hidden = run(headerStart(0), [200, 400, 800]);
  expect(hidden.hidden).toBe(true);
  expect(run(hidden, [800 - SHOW_UP + 1]).hidden).toBe(true);
  expect(run(hidden, [800 - SHOW_UP]).hidden).toBe(false);
  // measured from the lowest point reached, not from where it hid
  expect(run(hidden, [900, 1000, 1000 - SHOW_UP]).hidden).toBe(false);
  // and hides again on the next run down
  expect(run(hidden, [790, 780, 780 + HIDE_DOWN]).hidden).toBe(true);
});

it("always shows at the very top", () => {
  const hidden = run(headerStart(0), [300, 900]);
  expect(run(hidden, [HIDE_AFTER]).hidden).toBe(false);
  expect(run(hidden, [0]).hidden).toBe(false);
  expect(run(hidden, [-40]).hidden).toBe(false); // iOS overscroll at the top
});

it("shows while the menu is open, and hides again on the next run down after it closes", () => {
  const hidden = run(headerStart(0), [300, 900]);
  const open = run(hidden, [900, 1200, 1500], { menuOpen: true, focusInside: false });
  expect(open.hidden).toBe(false);
  expect(run(open, [1500 + HIDE_DOWN]).hidden).toBe(true);
});

it("shows while keyboard focus is inside the header", () => {
  const hidden = run(headerStart(0), [300, 900]);
  const focused = run(hidden, [950, 1100], { menuOpen: false, focusInside: true });
  expect(focused.hidden).toBe(false);
  expect(run(focused, [1100 + HIDE_DOWN]).hidden).toBe(true);
});

it("slides up out of view, and only fades under reduced motion", () => {
  const css = readFileSync(new URL("../styles/header.css", import.meta.url), "utf8");
  const rule = (sel: string) => new RegExp(`(^|\\n)${sel.replace(/[.*]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css)?.[2] ?? "";
  expect(rule(".top.hide")).toMatch(/transform:\s*translateY\(calc\(-100% - \d+px\)\)/);
  expect(rule("html.rm .top.hide")).toMatch(/transform:\s*none/);
  expect(rule("html.rm .top.hide")).toMatch(/opacity:\s*0/);
  // the site's easing, about 0.35 s
  expect(css).toMatch(/transform 0\.35s var\(--ease-a\)/);
});
