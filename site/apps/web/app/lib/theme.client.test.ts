// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { THEME_COLOR, THEME_FADE_MS } from "./theme";
import { getShownTheme, pressTheme, resetThemeForTests, startTheme, subscribeTheme } from "./theme.client";

// Dark mode (phase 6k, K3): the controller (docs/plans/DARK-MODE.md K.2, K.3, K.5, K.11). jsdom has no matchMedia
// and no view transitions; both are faked here where a test needs them.

const DARK_Q = "(prefers-color-scheme: dark)";
const RM_Q = "(prefers-reduced-motion: reduce)";

let device = { dark: false, reduced: false };
const changeListeners = new Set<() => void>();
let stop: (() => void) | undefined;
let storageDesc: PropertyDescriptor | undefined;

function setDevice(dark: boolean): void {
  device.dark = dark;
  for (const fn of [...changeListeners]) fn();
}

function start(search = ""): void {
  stop = startTheme(search);
}

const html = () => document.documentElement;
const meta = () => document.querySelector('meta[name="theme-color"]:not([media])')!;
const reactMetas = () => [...document.querySelectorAll('meta[name="theme-color"][media]')].map((m) => `${m.getAttribute("media")} ${m.getAttribute("content")}`);
const REACT_METAS = [`(prefers-color-scheme: light) ${THEME_COLOR.light}`, `(prefers-color-scheme: dark) ${THEME_COLOR.dark}`];
const stored = () => localStorage.getItem("theme");

beforeEach(() => {
  vi.useFakeTimers();
  device = { dark: false, reduced: false };
  changeListeners.clear();
  vi.stubGlobal("matchMedia", (q: string) => ({
    get matches() {
      return q === DARK_Q ? device.dark : q === RM_Q ? device.reduced : false;
    },
    addEventListener: (_t: string, fn: () => void) => q === DARK_Q && changeListeners.add(fn),
    removeEventListener: (_t: string, fn: () => void) => changeListeners.delete(fn),
  }));
  localStorage.clear();
  // root.tsx's two fixed tags, then the head script's own one (no media) first in <head>
  for (const [scheme, color] of [["light", THEME_COLOR.light], ["dark", THEME_COLOR.dark]] as const) {
    const r = document.createElement("meta");
    r.setAttribute("name", "theme-color");
    r.setAttribute("media", `(prefers-color-scheme: ${scheme})`);
    r.setAttribute("content", color);
    document.head.append(r);
  }
  const m = document.createElement("meta");
  m.setAttribute("name", "theme-color");
  m.setAttribute("content", THEME_COLOR.light);
  document.head.prepend(m);
  html().setAttribute("data-look", "mint");
});

afterEach(() => {
  stop?.();
  stop = undefined;
  resetThemeForTests();
  if (storageDesc) {
    Object.defineProperty(globalThis, "localStorage", storageDesc);
    storageDesc = undefined;
  }
  localStorage.clear();
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  for (const a of ["data-theme", "data-theme-choice", "data-look", "class"]) html().removeAttribute(a);
  delete (document as { startViewTransition?: unknown }).startViewTransition;
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Storage blocked the way browsers block it: reaching localStorage itself throws. */
function blockStorage(): void {
  storageDesc = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("The operation is insecure.", "SecurityError");
    },
  });
}

describe("start", () => {
  it("follows the device when nothing is saved, and writes nothing", () => {
    device.dark = true;
    start();
    expect(html().getAttribute("data-theme")).toBe("dark");
    expect(html().getAttribute("data-theme-choice")).toBe("device");
    expect(meta().getAttribute("content")).toBe(THEME_COLOR.dark);
    expect(stored()).toBeNull();
  });

  it("keeps what the head script set when it agrees, with no event", () => {
    html().setAttribute("data-theme", "light");
    const seen = vi.fn();
    document.addEventListener("themechange", seen);
    start();
    expect(html().getAttribute("data-theme")).toBe("light");
    expect(seen).not.toHaveBeenCalled();
    document.removeEventListener("themechange", seen);
  });

  it("has dark only for the Mint look", () => {
    device.dark = true;
    html().setAttribute("data-look", "night");
    start();
    expect(html().getAttribute("data-theme")).toBe("light");
  });
});

describe("a press", () => {
  it("flips, saves, updates the bar colour and tells the 3D (themechange)", () => {
    start();
    const seen = vi.fn();
    document.addEventListener("themechange", seen);
    pressTheme();
    expect(getShownTheme()).toBe("dark");
    expect(stored()).toBe("dark");
    expect(html().getAttribute("data-theme-choice")).toBe("dark");
    expect(meta().getAttribute("content")).toBe(THEME_COLOR.dark);
    expect(seen).toHaveBeenCalledTimes(1);
    expect((seen.mock.calls[0]![0] as CustomEvent).detail).toEqual({ theme: "dark" });
    pressTheme();
    expect(getShownTheme()).toBe("light");
    expect(stored()).toBe("light");
    expect(meta().getAttribute("content")).toBe(THEME_COLOR.light);
    document.removeEventListener("themechange", seen);
  });

  it("is kept after a reload, whatever the device says", () => {
    start();
    pressTheme(); // light -> dark, saved
    stop?.();
    resetThemeForTests();
    html().removeAttribute("data-theme");
    start(); // the reload: device still light
    expect(getShownTheme()).toBe("dark");
    expect(html().getAttribute("data-theme-choice")).toBe("dark");
  });

  it("tells useSyncExternalStore subscribers", () => {
    start();
    const fn = vi.fn();
    const off = subscribeTheme(fn);
    pressTheme();
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    pressTheme();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("cross-fades for 600 ms without view transitions (html.theme-fade)", () => {
    start();
    pressTheme();
    expect(html().classList.contains("theme-fade")).toBe(true);
    vi.advanceTimersByTime(THEME_FADE_MS + 59);
    expect(html().classList.contains("theme-fade")).toBe(true);
    vi.advanceTimersByTime(1);
    expect(html().classList.contains("theme-fade")).toBe(false);
  });

  it("uses a view transition where there is one (html.theme-vt while it runs)", async () => {
    let finish!: () => void;
    const finished = new Promise<void>((r) => (finish = r));
    const svt = vi.fn((cb: () => void) => {
      cb();
      return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished };
    });
    (document as { startViewTransition?: unknown }).startViewTransition = svt;
    start();
    pressTheme();
    expect(svt).toHaveBeenCalledTimes(1);
    expect(getShownTheme()).toBe("dark");
    expect(html().classList.contains("theme-vt")).toBe(true);
    finish();
    await vi.waitFor(() => expect(html().classList.contains("theme-vt")).toBe(false));
  });

  it("is instant under reduced motion (html.rm or the device setting): no fade, no view transition", () => {
    const svt = vi.fn();
    (document as { startViewTransition?: unknown }).startViewTransition = svt;
    html().classList.add("rm");
    start();
    pressTheme();
    expect(getShownTheme()).toBe("dark");
    expect(svt).not.toHaveBeenCalled();
    expect(html().classList.contains("theme-fade")).toBe(false);
    html().classList.remove("rm");
    device.reduced = true;
    pressTheme();
    expect(getShownTheme()).toBe("light");
    expect(svt).not.toHaveBeenCalled();
  });
});

describe("the bar colour", () => {
  it("updates only the head script's tag (no media); React's two tags never change", () => {
    start();
    pressTheme();
    pressTheme();
    pressTheme();
    expect(document.querySelectorAll('meta[name="theme-color"]:not([media])')).toHaveLength(1);
    expect(meta().getAttribute("content")).toBe(THEME_COLOR.dark);
    expect(reactMetas()).toEqual(REACT_METAS);
  });

  it("puts the tag back, first in <head>, if it is missing", () => {
    meta().remove();
    device.dark = true;
    start();
    expect(document.querySelectorAll('meta[name="theme-color"]:not([media])')).toHaveLength(1);
    expect(document.head.firstElementChild).toBe(meta());
    expect(meta().getAttribute("content")).toBe(THEME_COLOR.dark);
  });
});

describe("a second press during the fade", () => {
  /** A view transition whose update callback runs only on flush(), as the browser runs it a frame or more later;
   *  starting a new one skips the old, whose callback is still run (the spec's order). */
  function slowTransitions() {
    const pending: (() => void)[] = [];
    (document as { startViewTransition?: unknown }).startViewTransition = (cb: () => void) => {
      pending.push(cb);
      return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished: new Promise<void>(() => {}) };
    };
    return () => pending.splice(0).forEach((cb) => cb());
  }

  it("is not lost: two quick presses end where they started, and the saved value is right", () => {
    const flush = slowTransitions();
    start();
    const seen = vi.fn();
    document.addEventListener("themechange", seen);
    pressTheme(); // light -> dark, still on its way
    expect(getShownTheme()).toBe("light");
    pressTheme(); // from dark (on its way) -> light
    expect(stored()).toBe("light");
    flush();
    expect(getShownTheme()).toBe("light");
    expect(stored()).toBe("light");
    expect(meta().getAttribute("content")).toBe(THEME_COLOR.light);
    expect(seen).not.toHaveBeenCalled(); // nothing changed in the end: the 3D is not repainted for nothing
    document.removeEventListener("themechange", seen);
  });

  it("three quick presses end on the other theme", () => {
    const flush = slowTransitions();
    start();
    pressTheme();
    pressTheme();
    pressTheme();
    expect(stored()).toBe("dark");
    flush();
    expect(getShownTheme()).toBe("dark");
    expect(html().getAttribute("data-theme-choice")).toBe("dark");
  });

  it("a press after the fade has landed flips again as usual", () => {
    const flush = slowTransitions();
    start();
    pressTheme();
    flush();
    expect(getShownTheme()).toBe("dark");
    pressTheme();
    flush();
    expect(getShownTheme()).toBe("light");
    expect(stored()).toBe("light");
  });
});

describe("the device", () => {
  it("is followed while nothing is chosen (and nothing is written)", () => {
    start();
    setDevice(true);
    expect(getShownTheme()).toBe("dark");
    setDevice(false);
    expect(getShownTheme()).toBe("light");
    expect(stored()).toBeNull();
  });

  it("is ignored after a press", () => {
    start();
    pressTheme(); // dark
    setDevice(true);
    setDevice(false);
    expect(getShownTheme()).toBe("dark");
  });

  it("is ignored when a choice was saved in an earlier visit", () => {
    localStorage.setItem("theme", "light");
    device.dark = true;
    start();
    expect(getShownTheme()).toBe("light");
    setDevice(false);
    setDevice(true);
    expect(getShownTheme()).toBe("light");
  });

  it("waits while the loader is on screen, then applies", () => {
    const loader = document.createElement("div");
    loader.id = "loader";
    document.body.append(loader);
    start();
    setDevice(true);
    expect(getShownTheme()).toBe("light");
    loader.className = "out done";
    vi.advanceTimersByTime(150);
    expect(getShownTheme()).toBe("dark");
  });
});

describe("another tab", () => {
  it("changing the choice is followed here", () => {
    start();
    localStorage.setItem("theme", "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: "dark" }));
    expect(getShownTheme()).toBe("dark");
    localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(getShownTheme()).toBe("light"); // back to the device
  });

  it("overrides this tab's own press", () => {
    start();
    pressTheme(); // dark here
    localStorage.setItem("theme", "light"); // the other tab pressed light
    window.dispatchEvent(new StorageEvent("storage", { key: "theme", newValue: "light" }));
    expect(getShownTheme()).toBe("light");
  });

  it("changing another key is ignored", () => {
    start();
    localStorage.setItem("theme", "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "other", newValue: "x" }));
    expect(getShownTheme()).toBe("light");
  });
});

describe("?theme=", () => {
  it("forces this view and is never saved", () => {
    start("?theme=dark");
    expect(getShownTheme()).toBe("dark");
    expect(html().getAttribute("data-theme-choice")).toBe("dark");
    expect(stored()).toBeNull();
    setDevice(true);
    setDevice(false);
    expect(getShownTheme()).toBe("dark");
  });

  it("wins over a saved choice, and a press replaces it", () => {
    localStorage.setItem("theme", "light");
    start("?theme=dark");
    expect(getShownTheme()).toBe("dark");
    expect(stored()).toBe("light");
    pressTheme();
    expect(getShownTheme()).toBe("light");
    expect(stored()).toBe("light");
    pressTheme();
    expect(getShownTheme()).toBe("dark");
    expect(stored()).toBe("dark");
  });
});

describe("storage blocked", () => {
  it("starts from the device, and the pill still works for the visit without an error", () => {
    blockStorage();
    device.dark = true;
    expect(() => start()).not.toThrow();
    expect(getShownTheme()).toBe("dark");
    expect(() => pressTheme()).not.toThrow();
    expect(getShownTheme()).toBe("light");
    setDevice(false);
    setDevice(true);
    expect(getShownTheme()).toBe("light"); // the press holds for the visit
    pressTheme();
    expect(getShownTheme()).toBe("dark");
  });
});

describe("back/forward cache", () => {
  it("re-checks on pageshow from the cache, instantly", () => {
    start();
    localStorage.setItem("theme", "dark"); // changed in another tab while this page was away
    const e = new Event("pageshow") as PageTransitionEvent;
    Object.defineProperty(e, "persisted", { value: true });
    window.dispatchEvent(e);
    expect(getShownTheme()).toBe("dark");
    expect(html().classList.contains("theme-fade")).toBe(false);
  });
});

describe("back/forward cache after a press", () => {
  it("the other tab's newer choice wins over this visit's press", () => {
    start();
    pressTheme(); // dark here, saved
    localStorage.setItem("theme", "light"); // the other tab pressed light while this page was in the cache
    const e = new Event("pageshow") as PageTransitionEvent;
    Object.defineProperty(e, "persisted", { value: true });
    window.dispatchEvent(e);
    expect(getShownTheme()).toBe("light");
  });

  it("with storage blocked the press still holds", () => {
    blockStorage();
    start();
    pressTheme(); // dark, kept for the visit only
    const e = new Event("pageshow") as PageTransitionEvent;
    Object.defineProperty(e, "persisted", { value: true });
    window.dispatchEvent(e);
    expect(getShownTheme()).toBe("dark");
  });
});

describe("cleanup", () => {
  it("stops listening", () => {
    start();
    stop?.();
    stop = undefined;
    setDevice(true);
    window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
    expect(getShownTheme()).toBe("light");
  });
});
