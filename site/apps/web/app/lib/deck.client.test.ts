// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// startDeck() (the Experience "Deck"): which layout runs, the deck's frame (sheets, slots, pictures, token), the slot
// buttons, the pile, the still list, and the clean-up on a route change.

let queued: FrameRequestCallback | null = null;
let t = 0;
const step = () => {
  const cb = queued;
  queued = null;
  cb?.((t += 16));
};
let pinned = true,
  reduced = false,
  top = 0,
  room = 473; // what a sheet has for its words (clientHeight; paddings 0)
const H = 900,
  HEIGHT = 5058, // deckLayout(900, 5).height
  LEAD = 90,
  STRETCH = 3870; // span - lead - tail
const scrollTo = vi.fn();

beforeEach(() => {
  vi.resetModules();
  queued = null;
  pinned = true;
  reduced = false;
  top = 0;
  room = 473;
  scrollTo.mockClear();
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
  window.scrollTo = scrollTo;
  document.documentElement.className = "js";
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: H });
  Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
});

afterEach(async () => {
  vi.doUnmock("./deck");
  (await import("./loop.client")).stopLoop();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

const rect = (left: number, y: number, width: number, height: number) =>
  ({ left, top: y, width, height, right: left + width, bottom: y + height, x: left, y }) as DOMRect;

async function setup() {
  const slots = [0, 1, 2, 3, 4].map((i) => `<li><button type="button" class="xp-slot"><b>0${i + 1}</b><span>G${i}</span></button></li>`).join("");
  const stories = [0, 1, 2, 3, 4]
    .map((i) => `<article class="story" id="story-${i}"><h3>S${i}</h3><div class="story-panel"><p>T</p></div><span class="xp-tag"></span><div class="xp-screen"></div><i class="xp-veil"></i></article>`)
    .join("");
  document.body.innerHTML = `<section class="exp" id="experience"><div class="exp-sticky"><ol class="xp-slots">${slots}</ol><i class="xp-token"></i><div class="stories">${stories}</div><p class="vh exp-live" aria-live="polite"></p></div></section>`;
  const section = document.getElementById("experience")!;
  const stickyTop = () => Math.max(0, top);
  section.getBoundingClientRect = () => rect(0, top, 1440, HEIGHT);
  section.querySelector<HTMLElement>(".exp-sticky")!.getBoundingClientRect = () => rect(0, stickyTop(), 1440, H);
  section.querySelector<HTMLElement>(".xp-slots")!.getBoundingClientRect = () => rect(646, stickyTop() + 177, 722, 64);
  section.querySelectorAll<HTMLElement>(".xp-slot").forEach((s, i) => {
    s.getBoundingClientRect = () => rect(646 + i * 146, stickyTop() + 177, 138, 64);
  });
  section.querySelectorAll<HTMLElement>(".story").forEach((s, i) => {
    s.getBoundingClientRect = () => rect(72, stickyTop() + 300 + (pinned ? 0 : i * 700), 1296, 520);
    Object.defineProperty(s, "clientHeight", { configurable: true, get: () => room });
    Object.defineProperty(s, "offsetHeight", { configurable: true, value: 600 });
    s.style.padding = "0px";
    s.querySelector<HTMLElement>(".xp-tag")!.getBoundingClientRect = () => rect(72 + 600, stickyTop() + 300, 160, 34);
    Object.defineProperty(s.querySelector("h3")!, "offsetHeight", { value: 120 });
    Object.defineProperty(s.querySelector(".story-panel")!, "offsetHeight", { value: 266 });
  });
  const { startDeck } = await import("./deck.client");
  const stop = startDeck(section);
  return {
    section,
    stop,
    stories: Array.from(section.querySelectorAll<HTMLElement>(".story")),
    slots: Array.from(section.querySelectorAll<HTMLElement>(".xp-slot")),
    screens: Array.from(section.querySelectorAll<HTMLElement>(".xp-screen")),
    token: section.querySelector<HTMLElement>(".xp-token")!,
    live: section.querySelector<HTMLElement>(".exp-live")!,
  };
}
/** Puts the section where progress p is reached and runs a frame. */
const at = (p: number) => {
  top = -(LEAD + p * STRETCH);
  step();
};

describe("deck (held)", () => {
  it("sizes the section, draws the pictures in (data-v -> style values) and stands the first sheet in front", async () => {
    const d = await setup();
    expect(d.section.dataset.xp).toBe("deck");
    expect(d.section.style.height).toBe(`${HEIGHT}px`);
    expect(d.section.querySelector<HTMLElement>(".stories")!.style.getPropertyValue("--peek")).toBe("30px");
    for (const s of d.screens) expect(s.querySelector("svg.xs")).not.toBeNull();
    const withV = d.screens[0]!.querySelector<SVGElement>("[data-v]")!;
    expect(withV.style.getPropertyValue("--s")).not.toBe("");
    expect(d.stories[0]!.style.transform).toBe("translate3d(0, 0.0px, 0) scale(1.0000)");
    expect(d.stories[1]!.style.transform).toBe("translate3d(0, -30.0px, 0) scale(0.9400)");
    expect(d.stories[1]!.style.zIndex).toBe("9");
    expect(d.stories[4]!.style.opacity).toBe("0");
    expect(d.slots[0]!.classList.contains("cur")).toBe(true);
    expect(d.slots[0]!.getAttribute("aria-current")).toBe("step");
    expect(d.screens[0]!.style.getPropertyValue("--k")).toBe("0.3");
    d.stop();
  });

  it("files a sheet into its slot and brings the next forward, both ways", async () => {
    const d = await setup();
    at(0.17); // f = 0.85: sheet 0 half way to its slot
    expect(d.stories[0]!.classList.contains("xp-out")).toBe(true);
    expect(d.stories[0]!.style.zIndex).toBe("20");
    expect(d.stories[0]!.style.transform).toMatch(/rotate\(-5\.00deg\)/);
    at(0.3); // f = 1.5: sheet 0 filed, sheet 1 rests, its picture built by u
    expect(d.stories[0]!.style.opacity).toBe("0");
    // a filed sheet stays over the slots (z 1, invisible): it carries .xp-out, which lets the mouse through to them
    expect(d.stories[0]!.classList.contains("xp-out")).toBe(true);
    expect(d.stories[0]!.style.zIndex).toBe("1");
    expect(d.slots[0]!.classList.contains("done")).toBe(true);
    expect(d.slots[0]!.style.getPropertyValue("--done")).toBe("1");
    expect(d.slots[1]!.classList.contains("cur")).toBe(true);
    expect(d.slots[1]!.getAttribute("aria-current")).toBe("step");
    expect(d.slots[0]!.hasAttribute("aria-current")).toBe(false);
    expect(d.screens[1]!.style.getPropertyValue("--k")).toBe("0.94");
    expect(d.screens[1]!.classList.contains("xp-live")).toBe(false);
    at(0.32); // u 0.6: the loop runs
    expect(d.screens[1]!.classList.contains("xp-live")).toBe(true);
    at(0.02); // back up: sheet 0 in front again, slot 0 not done
    expect(d.stories[0]!.style.opacity).toBe("1");
    expect(d.stories[0]!.classList.contains("xp-out")).toBe(false);
    expect(d.slots[0]!.classList.contains("done")).toBe(false);
    expect(d.slots[0]!.classList.contains("cur")).toBe(true);
    expect(d.screens[1]!.classList.contains("xp-live")).toBe(false);
    d.stop();
  });

  it("a filed or leaving sheet lets the mouse through to the slots (styles/experience.css)", () => {
    const css = readFileSync(resolve(process.cwd(), "app/styles/experience.css"), "utf8"); // vitest runs in apps/web (CSS imports are stubbed)
    expect(css).toContain("html.js.pinned .exp:not(.xp-nofit) .story.xp-out { pointer-events: none; }");
  });

  it('M8, the other answer: with TOKEN_LANDS_IN = "sheet" the token lands in the first sheet\'s tag', async () => {
    vi.doMock("./deck", async (orig) => ({ ...(await orig<typeof import("./deck")>()), TOKEN_LANDS_IN: "sheet" }));
    top = 500;
    const d = await setup();
    // the tag's centre inside the held box: (672 + 80, 300 + 17); the start is still the middle of the slot row
    expect(d.token.style.getPropertyValue("--tok-x")).toBe("752.0px");
    expect(d.token.style.getPropertyValue("--tok-y")).toBe("317.0px");
    expect(d.token.style.transform).toMatch(/^translate3d\(\d+\.\dpx, -\d+\.\dpx, 0\)/);
    top = 0;
    step();
    expect(d.token.style.opacity).toBe("0");
    d.stop();
  });

  it("M8: the token flies in during the approach and is gone once the section is held", async () => {
    top = 500;
    const d = await setup();
    // the slot row rests 177 px down the held box: a = (900 - 110 - 677) / (900 - 110 - 177)
    expect(d.token.style.getPropertyValue("--tok-x")).toBe(`${646 + 69}.0px`);
    expect(d.token.style.getPropertyValue("--tok-y")).toBe(`${177 + 32}.0px`);
    expect(+d.token.style.opacity).toBe(1);
    expect(d.token.style.transform).toMatch(/^translate3d\(\d+\.\dpx, 0\.0px, 0\) rotate\(\d+\.\d\ddeg\) scale\(\d\.\d{4}\)$/);
    top = 0;
    step();
    expect(d.token.style.opacity).toBe("0");
    expect(d.token.style.transform).toBe("");
    d.stop();
  });

  it("a slot press scrolls to where its story rests and announces it once it is in front", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const d = await setup();
    d.slots[2]!.click();
    const y = Math.round(LEAD + (2.35 / 5) * STRETCH);
    expect(scrollTo).toHaveBeenCalledWith({ top: y, behavior: "smooth" });
    at(1.2 / 5); // not there yet
    vi.advanceTimersByTime(100);
    expect(d.live.textContent).toBe("");
    at(2.35 / 5);
    vi.advanceTimersByTime(100);
    expect(d.live.textContent).toBe("3 of 5: S2");
    vi.useRealTimers();
    d.stop();
  });

  it("focus arriving in the slots during the approach glides to the pin and holds the token as landed", async () => {
    top = 400;
    const d = await setup();
    d.slots[0]!.focus();
    expect(scrollTo).toHaveBeenCalledWith({ top: 400, behavior: "smooth" });
    step();
    expect(d.token.style.opacity).toBe("0");
    d.stop();
  });

  it("a window too short for the words shows the still list", async () => {
    room = 300;
    const d = await setup();
    expect(d.section.dataset.xp).toBe("list");
    expect(d.section.classList.contains("xp-nofit")).toBe(true);
    expect(d.section.style.height).toBe("");
    for (const s of d.screens) expect(s.style.getPropertyValue("--k")).toBe("1");
    d.stop();
  });

  it("undoes everything on a route change", async () => {
    const d = await setup();
    at(0.3);
    d.stop();
    expect(d.section.style.height).toBe("");
    expect(d.section.dataset.xp).toBeUndefined();
    for (const s of d.stories) {
      expect(s.style.transform).toBe("");
      expect(s.style.opacity).toBe("");
      expect(s.classList.contains("xp-out")).toBe(false);
    }
    for (const s of d.slots) {
      expect(s.className).toBe("xp-slot");
      expect(s.hasAttribute("aria-current")).toBe(false);
    }
    expect(d.screens.every((s) => s.style.getPropertyValue("--k") === "" && !s.classList.contains("xp-live"))).toBe(true);
    top = -(LEAD + 0.6 * STRETCH);
    step(); // the tick is gone: a frame changes nothing
    expect(d.stories[0]!.style.opacity).toBe("");
  });
});

describe("pile and list", () => {
  it("phones and touch: the pile, each sheet's sticking place set", async () => {
    pinned = false;
    const d = await setup();
    expect(d.section.dataset.xp).toBe("pile");
    expect(d.section.style.height).toBe("");
    expect(d.stories[0]!.style.getPropertyValue("--xp-top")).toBe("81px");
    expect(d.stories[1]!.style.getPropertyValue("--xp-top")).toBe("90px");
    d.stop();
  });

  it("reduced motion: the still list, every picture complete, no frame work", async () => {
    pinned = false;
    reduced = true;
    const d = await setup();
    expect(d.section.dataset.xp).toBe("list");
    for (const s of d.screens) {
      expect(s.style.getPropertyValue("--k")).toBe("1");
      expect(s.classList.contains("xp-live")).toBe(false);
    }
    expect(queued).toBeNull();
    d.stop();
  });
});
