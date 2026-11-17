// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// startRun() (brief 6d, 6g): the page side of The run — laptop zoom, intro fade, lines, job log — and the
// dark view it hands to the 3D stage, computed in the same frame. No stage is mounted here: the page part
// must play without it.

let queued: FrameRequestCallback | null = null;
let t = 0;
const step = () => {
  const cb = queued;
  queued = null;
  cb?.((t += 16));
};
let reduced = false;
let runTop = 2000,
  contactTop = 9000;
const W = 1440,
  H = 900,
  RUN_H = 6.2 * H,
  RANGE = RUN_H - H;
const atP = (p: number) => {
  runTop = -p * RANGE;
  contactTop = runTop + RUN_H;
};

beforeEach(() => {
  vi.resetModules();
  queued = null;
  reduced = false;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce") ? reduced : true,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  document.documentElement.className = "js";
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: W });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: H });
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

async function setup() {
  document.body.innerHTML = `<section class="run" id="run"><div class="stage" id="stage"><div class="run-intro"></div><div class="laptop-wrap"><div class="laptop"></div></div><p class="run-lines">${["Design it.", "Build it.", "Let it run."].map((l) => `<span><span class="vh">${l}</span><span aria-hidden="true">${l.split(" ").map((w) => `<span class="rw">${w}</span>`).join(" ")}</span></span>`).join("")}</p><ol class="run-log">${["Received", "Checked", "Queued", "Sent"].map((w) => `<li><span class="lg-w"><span class="lg-t">${w}</span></span></li>`).join("")}</ol></div></section><section id="contact"></section>`;
  const section = document.getElementById("run")!;
  section.getBoundingClientRect = () => ({ top: runTop, height: RUN_H }) as DOMRect;
  // the contact section is one window tall (min-height: 100vh)
  document.getElementById("contact")!.getBoundingClientRect = () => ({ top: contactTop, bottom: contactTop + H }) as DOMRect;
  document.getElementById("stage")!.getBoundingClientRect = () => ({ top: Math.max(0, runTop) }) as DOMRect;
  const wrap = section.querySelector<HTMLElement>(".laptop-wrap")!;
  // the wrap sits at 62 % of the sticky stage, which scrolls in with the section until it pins
  wrap.getBoundingClientRect = () => ({ left: 324, top: Math.max(0, runTop) + 558 - 247.5, width: 792, height: 495 }) as DOMRect;
  const { startRun, runElements } = await import("./run.client");
  const { darkView } = await import("../three/views.client");
  const { stageStore } = await import("./store");
  const stop = startRun(runElements(section)!);
  const q = (s: string) => section.querySelector<HTMLElement>(s)!;
  return { stop, darkView, stageStore, laptop: q(".laptop"), intro: q(".run-intro"), lines: q(".run-lines"), log: q(".run-log") };
}

it("before the run is on screen: laptop at rest, no dark view; it appears as soon as the run's top enters", async () => {
  runTop = 1200;
  contactTop = runTop + RUN_H;
  const s = await setup();
  expect(s.laptop.style.transform).toBe("translate(0px, 0px) rotate(-6deg) scale(1)");
  expect(s.intro.style.opacity).toBe("1");
  expect(s.lines.style.opacity).toBe("0");
  expect(s.darkView()).toBeNull();
  runTop = 899;
  step();
  const v = s.darkView()!;
  expect(v.p).toBe(0);
  expect(v.rect.w).toBe(768);
  expect(v.rect.y).toBeCloseTo(899 + 558 - 235.5, 6);
  s.stop();
  expect(s.darkView()).toBeNull();
  expect(s.laptop.style.transform).toBe("");
});

it("zooms the laptop, hides it and the intro at the demo's thresholds, and hands the same screen to the stage", async () => {
  const s = await setup();
  atP(0.05);
  step();
  expect(s.laptop.style.transform).toMatch(/rotate\(-3deg\)/);
  expect(s.laptop.style.visibility).toBe("visible");
  expect(s.intro.style.visibility).toBe("visible");
  atP(0.06);
  step();
  expect(s.intro.style.visibility).toBe("hidden");
  atP(0.1);
  step();
  expect(s.laptop.style.visibility).toBe("hidden");
  const v = s.darkView()!;
  expect(v.rect.x + v.rect.w / 2).toBeCloseTo(W / 2, 6);
  expect(v.rect.y + v.rect.h / 2).toBeCloseTo(H / 2, 6);
  expect(v.fx).toBeLessThan(1);
  expect(s.stageStore.getState().scroll.run).toBeCloseTo(0.1, 10);
});

it("writes a style only when its value changes", async () => {
  const s = await setup();
  atP(0.2);
  step();
  const set = vi.spyOn(s.laptop.style, "transform", "set");
  step();
  step();
  expect(set).not.toHaveBeenCalled();
});

it("the job log (6g): shown from p 0.585, types the current gate with the scroll, ticks it, all four at the end", async () => {
  const s = await setup();
  s.stageStore.setState({ frozen: false });
  const st = () => ({
    on: s.log.classList.contains("on"),
    done: s.log.querySelectorAll("li.done").length,
    cur: [...s.log.children].findIndex((li) => li.classList.contains("cur")),
    show: [...s.log.children].findIndex((li) => li.classList.contains("show")),
  });
  atP(0.5);
  step();
  expect(st()).toEqual({ on: false, done: 0, cur: -1, show: 0 });
  atP(0.59);
  step();
  expect(st().on).toBe(true);
  atP(0.62); // u = 0.0645: gate 0, being typed
  step();
  expect(st()).toEqual({ on: true, done: 0, cur: 0, show: 0 });
  atP(0.66); // u = 0.19, local 0.77: ticked
  step();
  expect(st()).toEqual({ on: true, done: 1, cur: -1, show: 0 });
  atP(0.72); // gate 1 being typed
  step();
  expect(st()).toEqual({ on: true, done: 1, cur: 1, show: 1 });
  atP(0.66); // back: un-typed, the tick of gate 0 stays
  step();
  expect(st()).toEqual({ on: true, done: 1, cur: -1, show: 0 });
  atP(0.99);
  step();
  expect(st()).toEqual({ on: true, done: 4, cur: -1, show: 3 });
});

it("the job log before the tier is known (store still frozen): types as usual, no four-tick flash", async () => {
  const s = await setup();
  s.stageStore.setState({ frozen: true, tier: "still", pixelRatio: 2 }); // the store's start, before the 3D mount
  atP(0.72);
  step();
  expect(s.log.querySelectorAll("li.done")).toHaveLength(1);
  expect([...s.log.children].findIndex((li) => li.classList.contains("cur"))).toBe(1);
});

it("the job log under the Still tier (decided, no reduced motion): all four ticked once the card shows", async () => {
  const s = await setup();
  s.stageStore.setState({ frozen: true, tier: "still", pixelRatio: 0 });
  atP(0.3);
  step();
  expect(s.log.classList.contains("on")).toBe(false);
  atP(0.6);
  step();
  expect(s.log.classList.contains("on")).toBe(true);
  expect(s.log.querySelectorAll("li.done")).toHaveLength(4);
  s.stop();
  expect(s.log.querySelectorAll("li.done")).toHaveLength(0);
});

it("lines: fade in, then spread (each word moved to where word-spacing put it) and grow (scale)", async () => {
  const s = await setup();
  const words = () => Array.from(s.lines.querySelectorAll<HTMLElement>(".rw"));
  atP(0.4);
  step();
  expect(s.lines.style.opacity).toBe("1");
  expect(s.lines.style.transform).toBe("scale(1)");
  // before the spread every moving word sits at 0 em
  expect(words().map((el) => el.style.transform)).toEqual(["translateX(0em)", "translateX(0em)", "translateX(0em)", "translateX(0em)", "translateX(0em)", "", "translateX(0em)"]);
  atP(0.5);
  step();
  expect(parseFloat(s.lines.style.transform.slice(6))).toBeCloseTo(3.5, 10);
  // phase 9a: no layout property is animated (word-spacing laid the lines out again every frame: CLS 0.13 over a phone scroll)
  expect(s.lines.style.wordSpacing).toBe("");
  // spacing 0.7 em: in a line of two words each moves half a space from the centre; of three, the outer two a whole
  // space and the middle one stays
  const em = words().map((el) => (el.style.transform ? Number(/^translateX\((-?[\d.]+)em\)$/.exec(el.style.transform)![1]) : 0));
  [-0.35, 0.35, -0.35, 0.35, -0.7, 0, 0.7].forEach((x, i) => expect(em[i]).toBeCloseTo(x, 10));
  expect(words()[5]!.style.transform).toBe("");
  s.stop();
  expect(words().every((el) => el.style.transform === "")).toBe(true);
});

it("reduced motion: writes nothing; p holds 0.37 until the contact's top passes 0.6 H, then 1", async () => {
  reduced = true;
  runTop = 400;
  contactTop = 1500;
  const s = await setup();
  expect(s.laptop.getAttribute("style")).toBeNull();
  expect(s.lines.getAttribute("style")).toBeNull();
  expect(s.log.classList.contains("on")).toBe(true); // reduced motion: the log is shown, all four ticked
  expect(s.log.querySelectorAll("li.done")).toHaveLength(4);
  expect(s.darkView()!.p).toBe(0.37);
  expect(s.darkView()!.rect.x + s.darkView()!.rect.w / 2).toBe(W / 2);
  contactTop = 500;
  step();
  expect(s.darkView()!.p).toBe(1);
  runTop = 1000;
  contactTop = 2000;
  step();
  expect(s.darkView()).toBeNull(); // the run's box is below the window
});

it("sets body.dark-top with the demo's rule from the rects this tick measured", async () => {
  const s = await setup();
  const dark = () => document.body.classList.contains("dark-top");
  runTop = 900;
  contactTop = runTop + RUN_H;
  step();
  expect(dark()).toBe(false);
  atP(0.05);
  step();
  expect(dark()).toBe(false); // the laptop is still zooming
  atP(0.1);
  step();
  expect(dark()).toBe(true);
  atP(1);
  contactTop = 70;
  step();
  expect(dark()).toBe(true);
  runTop = 500; // above the run: light again
  contactTop = runTop + RUN_H;
  step();
  expect(dark()).toBe(false);
  atP(0.5);
  step();
  s.stop();
  expect(dark()).toBe(false);
});

it("reduced motion: dark-top once the run's box reaches the header line", async () => {
  reduced = true;
  runTop = 71;
  contactTop = 2000;
  await setup();
  expect(document.body.classList.contains("dark-top")).toBe(false);
  runTop = 70;
  step();
  expect(document.body.classList.contains("dark-top")).toBe(true);
});

it("darkTopTick leaves the home page to the run's tick, and uses the footer rule elsewhere", async () => {
  const { darkTopTick } = await import("./darkTop.client");
  await setup();
  document.body.classList.add("dark-top");
  darkTopTick();
  expect(document.body.classList.contains("dark-top")).toBe(true); // untouched: #run is on the page
  document.body.innerHTML = `<main></main><footer></footer>`;
  const footer = document.querySelector("footer")!;
  let top = 400;
  footer.getBoundingClientRect = () => ({ top, bottom: top + 300 }) as DOMRect;
  darkTopTick();
  expect(document.body.classList.contains("dark-top")).toBe(false);
  top = 70;
  darkTopTick();
  expect(document.body.classList.contains("dark-top")).toBe(true);
  top = -260; // footer bottom at 40: above the line
  darkTopTick();
  expect(document.body.classList.contains("dark-top")).toBe(false);
});

it("contact: c = 1 - contactTop / H; the dark view ends once the contact section is above the window (footer alone)", async () => {
  const s = await setup();
  atP(1);
  contactTop = 0.7 * H;
  step();
  expect(s.darkView()!.c).toBeCloseTo(0.3, 10);
  expect(s.darkView()!.p).toBe(1);
  expect(s.stageStore.getState().scroll.contact).toBeCloseTo(0.3, 10);
  contactTop = 0;
  step();
  expect(s.darkView()!.c).toBe(1);
  contactTop = -H + 1; // one pixel of the contact section left on screen: still drawn
  step();
  expect(s.darkView()).not.toBeNull();
  contactTop = -H; // its bottom at the window's top: only the footer is on screen
  step();
  expect(s.darkView()).toBeNull();
  contactTop = -H + 1;
  step();
  expect(s.darkView()).not.toBeNull(); // back in the same frame
});
