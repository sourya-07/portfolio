// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// startHeaderHide(): the frame loop's scroll toggles `.hide` on the header (brief 6f item 2).

let queued: FrameRequestCallback | null = null;
let t = 0;
const step = () => {
  const cb = queued;
  queued = null;
  cb?.((t += 16));
};
const scrollTo = (y: number) => {
  (window as { scrollY: number }).scrollY = y;
  step();
};

beforeEach(() => {
  vi.resetModules();
  queued = null;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: 800 });
  Object.defineProperty(document.documentElement, "scrollHeight", { configurable: true, value: 6000 });
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  document.body.innerHTML = "";
});

async function setup() {
  document.body.innerHTML = `<header class="top"><a class="mark" href="#hello">Sourya</a><button id="menuBtn">Menu</button></header>`;
  const header = document.querySelector<HTMLElement>("header")!;
  let open = false;
  const { startHeaderHide } = await import("./headerHide.client");
  const stop = startHeaderHide(header, () => open);
  step();
  return { header, stop, setOpen: (v: boolean) => (open = v) };
}

it("hides on scroll down and comes back on a small scroll up", async () => {
  const { header, stop } = await setup();
  scrollTo(60);
  expect(header.classList.contains("hide")).toBe(false);
  scrollTo(300);
  expect(header.classList.contains("hide")).toBe(true);
  scrollTo(1200);
  expect(header.classList.contains("hide")).toBe(true);
  scrollTo(1194);
  expect(header.classList.contains("hide")).toBe(false);
  scrollTo(1400);
  expect(header.classList.contains("hide")).toBe(true);
  scrollTo(0);
  expect(header.classList.contains("hide")).toBe(false);
  scrollTo(800);
  stop();
  expect(header.classList.contains("hide")).toBe(false); // nothing left behind
});

it("stays while the menu is open", async () => {
  const { header, setOpen } = await setup();
  scrollTo(400);
  expect(header.classList.contains("hide")).toBe(true);
  setOpen(true);
  step();
  expect(header.classList.contains("hide")).toBe(false);
  scrollTo(900);
  expect(header.classList.contains("hide")).toBe(false);
  setOpen(false);
  scrollTo(1000);
  expect(header.classList.contains("hide")).toBe(true);
});

it("stays while focus is inside it, unless a pointer press on the header caused that focus", async () => {
  const { header } = await setup();
  scrollTo(400);
  const btn = header.querySelector<HTMLButtonElement>("#menuBtn")!;
  btn.focus(); // keyboard or script
  step();
  expect(header.classList.contains("hide")).toBe(false);
  scrollTo(900);
  expect(header.classList.contains("hide")).toBe(false);
  btn.blur();
  scrollTo(1000);
  expect(header.classList.contains("hide")).toBe(true);
  // a mouse press on the header focuses the button: that focus does not hold the header
  scrollTo(990); // back in view first, as a visitor needs it to click
  expect(header.classList.contains("hide")).toBe(false);
  btn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  btn.focus();
  scrollTo(1100);
  expect(header.classList.contains("hide")).toBe(true);
});

it("the pointer exception covers only the press's own focus, never a later keyboard focus", async () => {
  const { header } = await setup();
  scrollTo(400);
  const btn = header.querySelector<HTMLButtonElement>("#menuBtn")!;
  const mark = header.querySelector<HTMLAnchorElement>(".mark")!;
  scrollTo(390);
  btn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  btn.focus(); // the press's focus: does not hold
  // Tab to the next control within the 600 ms: a keyboard focus, which holds
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));
  mark.focus();
  scrollTo(900);
  expect(header.classList.contains("hide")).toBe(false);
  mark.blur();
  // a second focusin right after the press's own (no key press in between) holds too
  scrollTo(890);
  btn.dispatchEvent(new Event("pointerdown", { bubbles: true }));
  btn.focus();
  mark.focus();
  scrollTo(1400);
  expect(header.classList.contains("hide")).toBe(false);
});

it("does not count the bounce past the page's end as a scroll up", async () => {
  const { header } = await setup();
  scrollTo(2000);
  scrollTo(5200); // the end: 6000 - 800
  expect(header.classList.contains("hide")).toBe(true);
  scrollTo(5260); // iOS overscroll
  scrollTo(5200); // springs back
  expect(header.classList.contains("hide")).toBe(true);
  scrollTo(5190); // a real scroll up
  expect(header.classList.contains("hide")).toBe(false);
});
