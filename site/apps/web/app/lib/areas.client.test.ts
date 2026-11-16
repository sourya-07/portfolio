// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// startAreas() on the arc (owner's pick, 6 Dec: the demo's look B): pinned layout only; sets the section's height
// from the demo's formula (paced by the card), turns the drum with the scroll and sets each card's veil and drawing,
// falls back to the list when a card's text does not fit, owns the cards' entrance; places the pill of the row of
// names (phase 6g idea 2) from the same progress. The stacked list only builds the drawings.

let queued: FrameRequestCallback | null = null;
let t = 0;
const step = () => {
  const cb = queued;
  queued = null;
  cb?.((t += 16));
};
let pinned = true;
let reduced = false;
let top = 0;
let textScroll = 200; // a card's text: its scrollHeight against a clientHeight of 300
const H = 900,
  INDEX_W = 760,
  NAME_L = [0, 120, 240, 480, 640],
  NAME_W = [100, 100, 220, 140, 120];
const observers: { cb: IntersectionObserverCallback; el: Element[] }[] = [];

beforeEach(() => {
  vi.resetModules();
  queued = null;
  pinned = true;
  reduced = false;
  top = 0;
  textScroll = 200;
  observers.length = 0;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce") ? reduced : pinned,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  window.IntersectionObserver = class {
    constructor(cb: IntersectionObserverCallback) {
      observers.push({ cb, el: [] });
    }
    observe(el: Element) {
      observers.at(-1)!.el.push(el);
    }
    disconnect() {}
    unobserve() {}
  } as unknown as typeof IntersectionObserver;
  document.documentElement.className = "js";
  document.body.className = "";
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: H });
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  document.body.innerHTML = "";
});

async function setup(tier: "high" | "still" = "high", shift = 0) {
  const cards = [0, 1, 2, 3, 4]
    .map((i) => `<article class="area fade wait"><span class="area-no"><b>0${i + 1}</b><i><u></u></i></span><h3>A${i}</h3><div><p>x</p></div><span class="area-viz"></span><i class="area-veil"></i></article>`)
    .join("");
  const names = [0, 1, 2, 3, 4].map((i) => `<li><a href="#a${i}">A${i}</a></li>`).join("");
  document.body.innerHTML = `<section class="areas" id="areas"><div class="areas-sticky"><div class="sec-pad"><div class="areas-head"><div class="areas-title"><h2 class="h-xl"><span class="rise wait"><span>What I do</span></span></h2></div><ul class="areas-index">${names}</ul></div><div class="area-rows">${cards}</div></div></div></section>`;
  const section = document.getElementById("areas")!;
  const sticky = section.querySelector<HTMLElement>(".areas-sticky")!;
  sticky.style.paddingTop = "96px";
  sticky.style.paddingBottom = "36px";
  const row = section.querySelector<HTMLElement>(".area-rows")!;
  row.querySelectorAll<HTMLElement>(".area > div").forEach((d) => {
    Object.defineProperty(d, "scrollHeight", { get: () => textScroll });
    Object.defineProperty(d, "clientHeight", { value: 300 });
  });
  const index = section.querySelector<HTMLElement>(".areas-index")!;
  Object.defineProperty(index, "offsetWidth", { value: INDEX_W });
  index.querySelectorAll("a").forEach((a, i) => {
    Object.defineProperty(a, "offsetLeft", { value: NAME_L[i] });
    Object.defineProperty(a, "offsetWidth", { value: NAME_W[i] });
  });
  section.getBoundingClientRect = () => ({ top, height: parseFloat(section.style.height) || 0 }) as DOMRect;
  Object.defineProperty(section, "offsetHeight", { get: () => parseFloat(section.style.height) || 3600 });
  // the list's layout: card i 700 px below the one before it (690 px tall), its drawing 10 px into it (330 px tall)
  row.querySelectorAll<HTMLElement>(".area").forEach((c, i) => {
    c.getBoundingClientRect = () => ({ top: top + 100 + i * 700 + shift, height: 690 }) as DOMRect;
    c.querySelector<HTMLElement>(".area-viz")!.getBoundingClientRect = () => ({ top: top + 110 + i * 700 + shift, height: 330 }) as DOMRect;
  });
  const { stageStore } = await import("./store");
  stageStore.setState({ tier });
  const { startAreas } = await import("./areas.client");
  const stop = startAreas(section, stageStore);
  return { section, row, index, cards: Array.from(row.children) as HTMLElement[], stop, stageStore };
}

it("sets the section's height from the demo's formula (paced by the card) and turns the drum with the scroll", async () => {
  const { section, row, cards } = await setup();
  // 900 + 0.15 x 900 + 4 x 0.66 x 900 + 0.2 x 900
  expect(section.style.height).toBe("3591px");
  expect(cards[1]!.style.transform).toMatch(/^rotateY\(38deg\) translateZ\([\d.]+px\)$/);
  expect(row.style.transform).toMatch(/^translateZ\(-[\d.]+px\) rotateY\(0\.000deg\)$/);
  top = -(135 + (3591 - 900 - 135 - 180) * (1.5 / 4)); // half way from the second card to the third
  step();
  expect(row.style.transform).toMatch(/rotateY\(-57\.000deg\)$/);
  top = -(3591 - 900);
  step();
  expect(row.style.transform).toMatch(/rotateY\(-152\.000deg\)$/);
});

it("veils, builds and runs the card in front; the others fade and wait", async () => {
  const { cards } = await setup();
  const veil = (i: number) => cards[i]!.querySelector<HTMLElement>(".area-veil")!.style.opacity;
  const k = (i: number) => cards[i]!.querySelector<HTMLElement>(".area-viz")!.style.getPropertyValue("--k");
  expect(veil(0)).toBe("0");
  expect(k(0)).toBe("1");
  expect(cards[0]!.classList.contains("on")).toBe(true);
  expect(Number(veil(1))).toBeGreaterThan(0.3);
  expect(k(1)).toBe("0");
  expect(cards[1]!.classList.contains("on")).toBe(false);
  top = -(3591 - 900);
  step();
  expect(cards[4]!.classList.contains("on")).toBe(true);
  expect(cards[0]!.classList.contains("on")).toBe(false);
  expect(k(0)).toBe("1"); // a passed card stays built
});

it("puts each drawing into its panel with its data-v values as custom properties", async () => {
  const { cards } = await setup();
  const piece = cards[0]!.querySelector<SVGElement>(".area-viz [data-v]")!;
  expect(piece.style.getPropertyValue("--s")).not.toBe(""); // set through the CSSOM (the CSP allows that)
  expect(piece.getAttribute("data-v")).toMatch(/^--s:/); // what the markup carried
  expect(cards.every((c) => c.querySelectorAll(".area-viz svg").length === 1)).toBe(true);
});

it("places the names' pill from the row's progress and marks the current name", async () => {
  const { index } = await setup();
  const names = Array.from(index.querySelectorAll("a"));
  const cur = () => names.findIndex((a) => a.getAttribute("aria-current") === "true");
  // the start: on the first name
  expect(index.style.getPropertyValue("--l")).toBe("0.0px");
  expect(index.style.getPropertyValue("--r")).toBe(`${(INDEX_W - 100).toFixed(1)}px`);
  expect(cur()).toBe(0);
  // half way between the third and the fourth card (t = 2.5 / 4): stretched over both names
  top = -(135 + (3591 - 900 - 135 - 180) * (2.5 / 4));
  step();
  const l = parseFloat(index.style.getPropertyValue("--l")),
    r = parseFloat(index.style.getPropertyValue("--r"));
  expect(l).toBeGreaterThan(NAME_L[2]!);
  expect(INDEX_W - r).toBeGreaterThan(NAME_L[3]! + NAME_W[3]! / 2);
  expect(cur()).toBe(3); // round(2.5)
  expect(index.querySelectorAll("li.past")).toHaveLength(3);
  // the end: on the last name
  top = -(3591 - 900);
  step();
  expect(index.style.getPropertyValue("--l")).toBe(`${NAME_L[4]!.toFixed(1)}px`);
  expect(index.style.getPropertyValue("--r")).toBe(`${(INDEX_W - NAME_L[4]! - NAME_W[4]!).toFixed(1)}px`);
  expect(cur()).toBe(4);
});

it("a name jumps to its card on a plain click; a modified click (new tab, window) is left to the browser", async () => {
  const { index } = await setup();
  const a = index.querySelectorAll("a")[2]!;
  const click = (o: MouseEventInit) => {
    const e = new MouseEvent("click", { bubbles: true, cancelable: true, ...o });
    a.dispatchEvent(e);
    return e.defaultPrevented;
  };
  expect(click({ metaKey: true })).toBe(false);
  expect(click({ ctrlKey: true })).toBe(false);
  expect(click({ shiftKey: true })).toBe(false);
  expect(click({ altKey: true })).toBe(false);
  expect(click({ button: 1 })).toBe(false);
  expect(click({})).toBe(true);
});

it("leans with scroll speed on the High tier only (a skew in front of the turn), and writes nothing when nothing changes", async () => {
  const { row, stageStore } = await setup("high");
  stageStore.setState((s) => ({ scroll: { ...s.scroll, vel: 0 } }));
  const writes = vi.spyOn(row.style, "transform", "set");
  step();
  expect(writes).not.toHaveBeenCalled();
  (window as { scrollY: number }).scrollY = 40; // the loop measures a speed from this
  step();
  expect(row.style.transform).toMatch(/^skewX\(-?[\d.]+deg\) translateZ\(/);
});

it("does not lean below the High tier", async () => {
  const { row } = await setup("still");
  (window as { scrollY: number }).scrollY = 40;
  step();
  step();
  expect(row.style.transform).not.toMatch(/skewX/);
});

it("plays the cards' own entrance once, when the row is seen", async () => {
  const { row, cards } = await setup();
  expect(row.dataset.ownEntrance).toBe("");
  expect(cards.every((c) => c.classList.contains("wait"))).toBe(true);
  const seen = observers.find((o) => o.el.includes(row))!;
  seen.cb([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  expect(cards.some((c) => c.classList.contains("wait"))).toBe(false);
  expect(cards.map((c) => c.style.transitionDelay)).toEqual(["0ms", "80ms", "160ms", "240ms", "320ms"]);
});

it("falls back to the list when a card's text does not fit its window", async () => {
  textScroll = 320;
  const { section, row } = await setup();
  expect(section.classList.contains("nofit")).toBe(true);
  expect(section.style.height).toBe("");
  expect(row.dataset.ownEntrance).toBeUndefined(); // the page's entrance observer plays the list
});

it("in the stacked layout only builds the drawings (no height, no row motion, the page's entrance)", async () => {
  pinned = false;
  const { section, row, cards } = await setup();
  expect(section.style.height).toBe("");
  expect(row.style.transform).toBe("");
  expect(row.dataset.ownEntrance).toBeUndefined();
  expect(cards.every((c) => c.querySelector(".area-viz svg"))).toBe(true);
});

it("in the list each drawing is built as it comes up the screen; the built one nearest the reading line runs", async () => {
  pinned = false;
  const { cards } = await setup();
  const k = () => cards.map((c) => c.querySelector<HTMLElement>(".area-viz")!.style.getPropertyValue("--k"));
  const on = () => cards.findIndex((c) => c.classList.contains("on"));
  step();
  // drawing 0 at 110 px: built (k = (0.98 H - y) / 0.45 H, clamped); drawing 1 at 810 px: (882 - 810) / 405 = 0.1775
  expect(k()).toEqual(["1", "0.1775", "0", "0", "0"]);
  expect(on()).toBe(0);
  // its rule: (0.6 H - card top) / card height = (540 - 100) / 690, to 1/200
  expect(cards[0]!.querySelector<HTMLElement>(".area-no u")!.style.transform).toBe("scaleX(0.64)");
  top = -700; // the second card comes up; the first one's middle has left the screen
  step();
  expect(k().slice(0, 3)).toEqual(["1", "1", "0.1775"]);
  expect(on()).toBe(1);
  top = -5000; // the whole section has left the screen: no loop keeps running, the built state stays
  step();
  expect(on()).toBe(-1);
  expect(k().slice(0, 3)).toEqual(["1", "1", "0.1775"]);
});

it("in the list a card still shifted by its entrance is placed where it will stand (as the demo measures it)", async () => {
  pinned = false;
  // the cards wait 22 px lower (.fade.wait); their boxes on the screen carry that shift
  globalThis.DOMMatrixReadOnly = class {
    m42: number;
    constructor(t: string) {
      this.m42 = parseFloat(/translateY\(([-\d.]+)px\)/.exec(t)?.[1] ?? "0");
    }
  } as unknown as typeof DOMMatrixReadOnly;
  const real = window.getComputedStyle.bind(window);
  const styles = vi
    .spyOn(window, "getComputedStyle")
    .mockImplementation((el) => (el.classList.contains("area") ? ({ transform: "translateY(22px)" } as CSSStyleDeclaration) : real(el)));
  try {
    const { cards } = await setup("high", 22);
    step();
    // the same as without the shift (the test above)
    expect(cards.map((c) => c.querySelector<HTMLElement>(".area-viz")!.style.getPropertyValue("--k"))).toEqual(["1", "0.1775", "0", "0", "0"]);
    expect(cards[0]!.querySelector<HTMLElement>(".area-no u")!.style.transform).toBe("scaleX(0.64)");
  } finally {
    styles.mockRestore();
    delete (globalThis as { DOMMatrixReadOnly?: unknown }).DOMMatrixReadOnly;
  }
});

it("with reduced motion every drawing is complete and still: no loop, no frame work", async () => {
  reduced = true;
  const { cards, section } = await setup();
  expect(section.style.height).toBe("");
  expect(cards.every((c) => c.querySelector<HTMLElement>(".area-viz")!.style.getPropertyValue("--k") === "1")).toBe(true);
  expect(cards.every((c) => c.querySelector<HTMLElement>(".area-no u")!.style.transform === "scaleX(1)")).toBe(true);
  expect(cards.some((c) => c.classList.contains("on"))).toBe(false);
  expect(queued).toBeNull(); // nothing registered a frame
});

it("undoes everything when stopped", async () => {
  const { section, row, index, stop } = await setup();
  stop();
  expect(section.style.height).toBe("");
  expect(row.style.transform).toBe("");
  expect(index.style.getPropertyValue("--l")).toBe("");
  expect(index.querySelector("[aria-current]")).toBeNull();
  expect(row.dataset.ownEntrance).toBeUndefined();
  expect(row.querySelector(".area.on")).toBeNull();
  expect(row.querySelector<HTMLElement>(".area")!.style.transform).toBe("");
});
