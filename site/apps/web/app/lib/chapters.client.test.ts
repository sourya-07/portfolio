// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// startChapters() (phase 6i): pinned layout only; sets the box's height, makes the chapter on screen the shown one
// (card, panel, word), plays the panels, moves the words, falls back to the cards when a chapter does not fit,
// scrolls to a card's chapter on keyboard focus, and names the panel the card-to-page move grows from.

let queued: FrameRequestCallback | null = null;
let t = 0;
const step = () => {
  const cb = queued;
  queued = null;
  cb?.((t += 16));
};
let pinned = true;
let top = 0;
let leftH = 500;
const H = 1000;
const scrolls: number[] = [];

vi.mock("./scroll.client", () => ({ scrollToY: (y: number) => scrolls.push(y) }));

beforeEach(() => {
  vi.resetModules();
  queued = null;
  pinned = true;
  top = 0;
  leftH = 500;
  scrolls.length = 0;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce") ? false : pinned,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  document.documentElement.className = "js";
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: H });
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 3000 });
  const card = (s: string) => `<a class="card fade wait" data-slug="${s}" href="/work/${s}"><div class="card-pic"><svg></svg></div></a>`;
  const map = `<div class="pj-map"><figure class="mm mm-dark mm-play wait" data-shape="hub"><div class="mm-grid"><div class="mm-node mm-core" data-n="0"></div><div class="mm-col"><div class="mm-node" data-n="1"></div></div><div class="mm-col"></div><svg class="mm-lines"></svg><i class="mm-tok"></i></div></figure></div>`;
  document.body.innerHTML = `<section class="work" id="projects"><div class="cards" id="cards"><div class="pj-stage">
    <div class="pj-words"><span>A</span><span>B</span><span>C</span><span>D</span></div>
    <div class="pj-left"><div class="pj-list">${["a", "b", "c", "d"].map(card).join("")}</div></div>
    <div class="pj-maps">${map.repeat(4)}</div></div></div></section>`;
  const host = document.querySelector<HTMLElement>(".cards")!;
  vi.spyOn(host, "getBoundingClientRect").mockImplementation(() => ({ top, bottom: top + 5220, height: 5220 }) as DOMRect);
  vi.spyOn(document.querySelector<HTMLElement>(".pj-stage")!, "getBoundingClientRect").mockImplementation(() => ({ top: Math.min(0, top) }) as DOMRect);
  Object.defineProperty(document.querySelector(".pj-left"), "offsetHeight", { configurable: true, get: () => leftH });
  Object.defineProperty(document.querySelector(".pj-stage"), "clientHeight", { configurable: true, get: () => H });
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

const section = () => document.querySelector<HTMLElement>("#projects")!;
const cards = () => Array.from(document.querySelectorAll<HTMLElement>(".card"));
const shown = (sel: string) => Array.from(document.querySelectorAll(sel)).map((el) => el.classList.contains("on"));

it("pinned: the box gets its height, the chapter on screen is shown, its panel draws in, the words move", async () => {
  const { startChapters } = await import("./chapters.client");
  top = 200; // the box is coming up the screen
  const c = startChapters(section());
  expect(document.querySelector<HTMLElement>(".cards")!.style.height).toBe("5220px");
  expect(cards().every((el) => !el.classList.contains("wait"))).toBe(true); // the chapter is their entrance
  expect(document.querySelector<HTMLElement>(".pj-list")!.dataset.ownEntrance).toBe("");
  expect(shown(".card")).toEqual([true, false, false, false]);
  expect(shown(".pj-map")).toEqual([true, false, false, false]);
  expect(shown(".pj-words span")).toEqual([true, false, false, false]);
  expect(document.querySelectorAll(".pj-map figure")[0]!.classList.contains("wait")).toBe(false); // top < H / 2
  expect(document.querySelector<HTMLElement>(".pj-words span")!.style.transform).toBe("translate3d(13.00vw, 0, 0)");
  top = -80 - 2500; // 2.5 chapters in
  step();
  expect(shown(".card")).toEqual([false, false, true, false]);
  expect(shown(".pj-map")).toEqual([false, false, true, false]);
  expect(document.querySelector<HTMLElement>(".pj-words span")!.style.transform).toBe("translate3d(-3.25vw, 0, 0)");
  // the card-to-page move grows from that card's panel (its grid)
  expect(c.flyFrom(cards()[2]!)).toBe(document.querySelectorAll(".pj-map .mm-grid")[2]);
  c.stop();
  expect(document.querySelector<HTMLElement>(".cards")!.style.height).toBe("");
  expect(shown(".card")).toEqual([false, false, false, false]);
  expect(document.querySelector<HTMLElement>(".pj-list")!.dataset.ownEntrance).toBeUndefined();
});

it("keyboard focus on a card that is not on screen scrolls to its chapter; the one on screen stays put", async () => {
  const { startChapters } = await import("./chapters.client");
  top = 0;
  startChapters(section());
  const kb = (el: HTMLElement, visible: boolean) => {
    vi.spyOn(el, "matches").mockImplementation((q: string) => (q === ":focus-visible" ? visible : Element.prototype.matches.call(el, q)));
    el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
  };
  kb(cards()[0]!, true);
  expect(scrolls).toEqual([]); // chapter 0 is on screen and the stage holds the screen
  kb(cards()[2]!, false);
  expect(scrolls).toEqual([]); // a mouse click: the fly starts, no scroll
  kb(cards()[3]!, true);
  expect(scrolls).toEqual([3000 + 80 + Math.round((3.9 / 4) * 4000)]);
});

it("a chapter that does not fit the screen: the cards instead (nofit), shown at once, nothing driven", async () => {
  leftH = 2000;
  const { startChapters } = await import("./chapters.client");
  const c = startChapters(section());
  expect(section().classList.contains("nofit")).toBe(true);
  expect(document.querySelector<HTMLElement>(".cards")!.style.height).toBe("");
  expect(cards().every((el) => !el.classList.contains("wait"))).toBe(true);
  expect(document.querySelector<HTMLElement>(".pj-list")!.dataset.ownEntrance).toBeUndefined();
  step();
  expect(shown(".card")).toEqual([false, false, false, false]);
  expect(c.flyFrom(cards()[0]!)).toBeNull();
});

it("the stacked layout (phones, touch, reduced motion): does nothing", async () => {
  pinned = false;
  const { startChapters } = await import("./chapters.client");
  const c = startChapters(section());
  expect(section().classList.contains("nofit")).toBe(false);
  expect(cards().every((el) => el.classList.contains("wait"))).toBe(true); // the page's entrance observer plays them
  expect(c.flyFrom(cards()[0]!)).toBeNull();
});

it("a map drawn this visit shows drawn at once when the section is built again (back from a project page)", async () => {
  const { startChapters } = await import("./chapters.client");
  top = 200;
  const a = startChapters(section());
  const figs = () => Array.from(document.querySelectorAll<HTMLElement>(".pj-map figure"));
  expect(figs()[0]!.classList.contains("wait")).toBe(false); // drew in on screen
  expect(figs()[1]!.classList.contains("wait")).toBe(true);
  a.stop();
  // the home page is rendered again: fresh markup, the module remembers chapter 1's map
  figs().forEach((f) => f.classList.add("wait"));
  top = 5000; // far below the screen: nothing is drawn by the frame
  startChapters(section());
  expect(figs()[0]!.classList.contains("wait")).toBe(false);
  expect(figs()[0]!.classList.contains("mm-now")).toBe(false); // the no-transition class is gone again
  expect(figs()[1]!.classList.contains("wait")).toBe(true);
});
