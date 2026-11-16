// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

let pinned = true;
let reduced = false;
let queued: FrameRequestCallback | null = null;
let now = 0;
const frame = () => {
  const cb = queued;
  queued = null;
  cb?.((now += 16));
};
/** A fake Animation: `finished` is the given promise; pause() is recorded. */
const anim = (finished: Promise<void>, paused?: { n: number }) =>
  ({
    finished,
    pause() {
      if (paused) paused.n++;
    },
  }) as unknown as Animation;

beforeEach(() => {
  vi.resetModules();
  pinned = true;
  reduced = false;
  window.matchMedia = ((q: string) => ({
    matches: q.includes("reduce") ? reduced : pinned,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  document.documentElement.className = "js";
  // the frame loop (the fly watches the URL each frame): frames only run when a test steps them
  queued = null;
  window.requestAnimationFrame = (cb: FrameRequestCallback) => {
    queued = cb;
    return 1;
  };
  window.cancelAnimationFrame = () => {
    queued = null;
  };
  document.body.innerHTML = `<div id="cards">
    <a class="card" href="/work/social" data-slug="social"><div class="card-pic"><svg><rect /></svg></div></a>
    <a class="card" href="/work/food" data-slug="food"><div class="card-pic"><svg><rect /></svg></div></a></div>`;
  window.history.replaceState(null, "", "/");
});

afterEach(async () => {
  (await import("./loop.client")).stopLoop();
  vi.useRealTimers();
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  document.body.innerHTML = "";
});

const card = (slug: string) => document.querySelector<HTMLElement>(`a[data-slug="${slug}"]`)!;

it("flies the picture from the card's rect to the full window, then navigates with fromHome state", async () => {
  const calls: Array<{ frames: Keyframe[]; opts: KeyframeAnimationOptions }> = [];
  let finish!: () => void;
  const finished = new Promise<void>((r) => {
    finish = r;
  });
  HTMLElement.prototype.animate = function (frames: Keyframe[], opts: KeyframeAnimationOptions) {
    calls.push({ frames, opts });
    return anim(finished);
  };
  const pic = card("social").querySelector<HTMLElement>(".card-pic")!;
  vi.spyOn(pic, "getBoundingClientRect").mockReturnValue({ left: 40, top: 300, width: 600, height: 375 } as DOMRect);
  const { openCard, landFly, takeOpenedCard } = await import("./cardFly.client");
  const go = vi.fn(() => Promise.resolve());

  openCard(card("social"), "social", go);
  openCard(card("food"), "food", go); // a second click during the move is ignored
  const fly = document.querySelector<HTMLElement>(".fly")!;
  expect(document.querySelectorAll(".fly")).toHaveLength(1);
  expect(fly.getAttribute("aria-hidden")).toBe("true");
  expect(fly.querySelector("svg")).not.toBeNull();
  expect(fly.style.left).toBe("40px");
  expect(fly.style.top).toBe("300px");
  // the demo's openOverlay(): growth with the panel curve, then the additive tilt
  expect(calls[0]!.opts).toEqual({ duration: 800, easing: "cubic-bezier(0.4, 0, 0.1, 1)", fill: "forwards" });
  expect(calls[0]!.frames[0]).toMatchObject({ left: "40px", top: "300px", width: "600px", height: "375px", borderRadius: "20px" });
  expect(calls[0]!.frames[1]).toMatchObject({ left: "0px", top: "0px", width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: "0px" });
  expect(calls[1]!.frames.map((f) => f.transform)).toEqual(["rotate(0deg)", "rotate(-2.5deg)", "rotate(0deg)"]);
  expect(calls[1]!.opts).toEqual({ duration: 800, easing: "ease-in-out", composite: "add" });
  expect(go).not.toHaveBeenCalled();

  vi.useFakeTimers();
  finish();
  await vi.waitFor(() => expect(go).toHaveBeenCalledWith("/work/social", { state: { fromHome: true, slug: "social" } }));
  // the project page takes the fly over, fades in, and the fly goes 480 ms later
  expect(landFly()).toBe(true);
  expect(landFly()).toBe(false);
  vi.advanceTimersByTime(479);
  expect(document.querySelector(".fly")).not.toBeNull();
  vi.advanceTimersByTime(1);
  expect(document.querySelector(".fly")).toBeNull();
  expect(takeOpenedCard()).toBe("social");
  expect(takeOpenedCard()).toBeNull();
});

it("does not navigate when the visitor went elsewhere during the move, and removes the fly", async () => {
  let finish!: () => void;
  const finished = new Promise<void>((r) => {
    finish = r;
  });
  HTMLElement.prototype.animate = (() => ({ finished }) as unknown as Animation);
  const { openCard } = await import("./cardFly.client");
  const go = vi.fn();
  openCard(card("social"), "social", go);
  window.history.pushState(null, "", "/#contact");
  finish();
  await vi.waitFor(() => expect(document.querySelector(".fly")).toBeNull());
  expect(go).not.toHaveBeenCalled();
});

it("under reduced motion: no fly, a page change with the same state", async () => {
  reduced = true;
  const animate = vi.fn();
  HTMLElement.prototype.animate = animate;
  const { openCard, landFly } = await import("./cardFly.client");
  const go = vi.fn();
  openCard(card("food"), "food", go);
  expect(document.querySelector(".fly")).toBeNull();
  expect(animate).not.toHaveBeenCalled();
  expect(go).toHaveBeenCalledWith("/work/food", { state: { fromHome: true, slug: "food" }, flushSync: true });
  expect(landFly()).toBe(true); // jsdom has no View Transitions: the page fades in by itself
});

it("keeps a second trigger out until the navigation settles, and an orphan fly is still removed", async () => {
  vi.useFakeTimers();
  HTMLElement.prototype.animate = (() => anim(Promise.resolve()));
  const { openCard } = await import("./cardFly.client");
  let settle!: () => void;
  const go = vi.fn(
    () =>
      new Promise<void>((r) => {
        settle = r;
      }),
  );
  openCard(card("social"), "social", go);
  await vi.waitFor(() => expect(go).toHaveBeenCalledTimes(1));
  // the route chunk is still loading: Enter on the focused card again does nothing
  openCard(card("social"), "social", go);
  openCard(card("food"), "food", go);
  expect(go).toHaveBeenCalledTimes(1);
  expect(document.querySelectorAll(".fly")).toHaveLength(1);
  settle();
  await Promise.resolve();
  await Promise.resolve();
  // no project page took the fly over (an error page): it is removed after the orphan delay
  vi.advanceTimersByTime(1500);
  expect(document.querySelector(".fly")).toBeNull();
  // and the next card can open again
  openCard(card("food"), "food", go);
  await vi.waitFor(() => expect(go).toHaveBeenCalledTimes(2));
});

it("cancels the move with a short fade when the URL changes during it (a menu link pushed by the router)", async () => {
  const paused = { n: 0 };
  const fades: Keyframe[][] = [];
  HTMLElement.prototype.animate = function (frames: Keyframe[]) {
    if (frames[0] && "opacity" in frames[0]) fades.push(frames);
    // the growth never finishes on its own here; the fade-out finishes at once
    return anim("opacity" in (frames[0] ?? {}) ? Promise.resolve() : new Promise<void>(() => {}), paused);
  };
  const { openCard } = await import("./cardFly.client");
  const go = vi.fn();
  openCard(card("social"), "social", go);
  frame();
  expect(document.querySelector(".fly")).not.toBeNull();
  window.history.pushState(null, "", "/#contact"); // no event: router navigations use pushState
  frame();
  expect(paused.n).toBe(2); // growth and tilt stop where they are
  expect(fades).toEqual([[{ opacity: 1 }, { opacity: 0 }]]);
  await vi.waitFor(() => expect(document.querySelector(".fly")).toBeNull());
  expect(go).not.toHaveBeenCalled();
});

it("under reduced motion without View Transitions the project page fades in by itself (once)", async () => {
  reduced = true;
  const { openCard, landFly } = await import("./cardFly.client");
  openCard(card("food"), "food", vi.fn());
  expect(landFly()).toBe(true);
  expect(landFly()).toBe(false);
});

it("leaves a fading copy of the project page when going back to the home page only", async () => {
  let fadeDone!: () => void;
  const fadeCalls: Array<[Keyframe[], KeyframeAnimationOptions]> = [];
  HTMLElement.prototype.animate = function (frames: Keyframe[], opts: KeyframeAnimationOptions) {
    fadeCalls.push([frames, opts]);
    return anim(
      new Promise<void>((r) => {
        fadeDone = r;
      }),
    );
  };
  const { leaveVeil } = await import("./cardFly.client");
  const page = document.createElement("main");
  page.id = "main";
  page.className = "work-page";
  page.innerHTML = `<a class="back" href="/#projects">Back</a><h1>Title</h1>`;
  // still on the project page (StrictMode's trial unmount): nothing
  window.history.replaceState(null, "", "/work/social");
  leaveVeil(page);
  expect(document.querySelector(".work-page")).toBeNull();
  // going to another page than home: nothing
  window.history.replaceState(null, "", "/404");
  leaveVeil(page);
  expect(document.querySelector(".work-page")).toBeNull();
  // back on "/": a fixed, inert, hidden copy without the id fades out over 0.45 s, then goes
  window.history.replaceState(null, "", "/");
  leaveVeil(page);
  const v = document.querySelector<HTMLElement>(".work-page")!;
  expect(v).not.toBeNull();
  expect(v.id).toBe("");
  expect(v.inert).toBe(true);
  expect(v.getAttribute("aria-hidden")).toBe("true");
  expect(v.style.position).toBe("fixed");
  expect(v.querySelector("h1")?.textContent).toBe("Title");
  expect(fadeCalls[0]).toEqual([[{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: "cubic-bezier(0.4, 0, 0.1, 1)", fill: "forwards" }]);
  fadeDone();
  await vi.waitFor(() => expect(document.querySelector(".work-page")).toBeNull());
});

it("phase 6i: grows from the given origin (the chapter's diagram panel) with the card's own picture", async () => {
  const calls: Keyframe[][] = [];
  HTMLElement.prototype.animate = function (frames: Keyframe[]) {
    calls.push(frames);
    return anim(new Promise<void>(() => {}));
  };
  const panel = document.createElement("div");
  document.body.appendChild(panel);
  vi.spyOn(panel, "getBoundingClientRect").mockReturnValue({ left: 700, top: 120, width: 640, height: 480 } as DOMRect);
  const { openCard } = await import("./cardFly.client");
  openCard(card("food"), "food", vi.fn(), panel);
  const fly = document.querySelector<HTMLElement>(".fly")!;
  expect(fly.style.left).toBe("700px");
  expect(fly.style.top).toBe("120px");
  expect(fly.querySelector("svg")).not.toBeNull(); // the card's picture
  expect(calls[0]![0]).toMatchObject({ left: "700px", top: "120px", width: "640px", height: "480px" });
});
