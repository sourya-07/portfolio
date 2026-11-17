// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { viewRect } from "../three/views.client";

beforeEach(() => {
  vi.resetModules();
  window.matchMedia = ((q: string) => ({
    // never the pinned layout here: Lenis needs a real browser (checked in the headed run)
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  document.documentElement.className = "js";
  document.body.innerHTML = `<a id="go" href="#projects">Projects</a><a id="away" href="/work/x">x</a><section id="projects">P</section>`;
  window.history.replaceState({ key: "k1", idx: 0 }, "", "/");
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

it("under reduced motion makes no Lenis; an anchor jumps, moves focus and keeps the router's history entry", async () => {
  window.history.replaceState({ key: "k1", idx: 0 }, "", "/?motion=reduced");
  const scrollTo = vi.fn();
  window.scrollTo = scrollTo;
  const { initScroll, getLenis } = await import("./scroll.client");
  const stop = initScroll();
  expect(getLenis()).toBeNull();
  expect(document.documentElement.dataset.scroll).toBe("native");
  expect(document.documentElement.classList.contains("scroll-js")).toBe(true);
  const length = history.length;
  const ev = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  document.getElementById("go")!.dispatchEvent(ev);
  expect(ev.defaultPrevented).toBe(true);
  expect(scrollTo.mock.calls[0]?.[0]).toMatchObject({ behavior: "instant" });
  const target = document.getElementById("projects")!;
  expect(document.activeElement).toBe(target);
  expect(target.getAttribute("tabindex")).toBe("-1");
  expect(location.hash).toBe("#projects");
  expect(history.length).toBe(length);
  expect(history.state).toEqual({ key: "k1", idx: 0 });
  stop();
  expect(document.documentElement.dataset.scroll).toBeUndefined();
});

it("with native scroll (touch or narrow) an anchor scrolls smoothly; links to other pages are left alone", async () => {
  const scrollTo = vi.fn();
  window.scrollTo = scrollTo;
  const { initScroll } = await import("./scroll.client");
  const stop = initScroll();
  document.getElementById("go")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  expect(scrollTo.mock.calls[0]?.[0]).toMatchObject({ behavior: "smooth" });
  const away = new MouseEvent("click", { bubbles: true, cancelable: true });
  document.addEventListener("click", (e) => e.preventDefault(), { once: true }); // jsdom cannot navigate
  document.getElementById("away")!.dispatchEvent(away);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  stop();
});

it("views: a box is on screen while bottom > 0 and top < H (the demo's heroRect rule)", () => {
  const el = document.createElement("div");
  const at = (top: number, height: number) =>
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ left: 10, top, width: 300, height, right: 310, bottom: top + height } as DOMRect);
  at(-200, 200);
  expect(viewRect(el, 900)).toBeNull();
  at(-199, 200);
  expect(viewRect(el, 900)).toEqual({ x: 10, y: -199, w: 300, h: 200 });
  at(900, 200);
  expect(viewRect(el, 900)).toBeNull();
  expect(viewRect(null, 900)).toBeNull();
});

it("a new hash goes through the router (real history entry); its own jump is undone before the scroll", async () => {
  const calls: string[] = [];
  const scrollTo = vi.fn((o?: ScrollToOptions | number) => {
    calls.push(`scrollTo ${typeof o === "object" ? o.behavior : "xy"}`);
  });
  window.scrollTo = scrollTo;
  Object.defineProperty(window, "scrollY", { configurable: true, value: 1234 });
  const { initScroll, setHashNavigator } = await import("./scroll.client");
  const stop = initScroll();
  const off = setHashNavigator((hash) => {
    // stands in for navigate(..., { flushSync: true }): pushes, then React Router's instant jump
    history.pushState({ key: "k2", idx: 1 }, "", hash);
    calls.push(`push ${hash}`);
  });
  document.getElementById("go")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  expect(calls).toEqual(["push #projects", "scrollTo instant", "scrollTo smooth"]);
  expect(scrollTo.mock.calls[0]?.[0]).toMatchObject({ top: 1234 });
  expect(document.activeElement).toBe(document.getElementById("projects"));
  // the same hash again: no new entry, just the scroll
  document.getElementById("go")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  expect(calls.filter((c) => c.startsWith("push"))).toHaveLength(1);
  off();
  stop();
});
