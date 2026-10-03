import {
  asTheme,
  decideTheme,
  DEVICE_DARK_QUERY,
  otherTheme,
  THEME_COLOR,
  THEME_COLOR_SELECTOR,
  THEME_FADE_MS,
  THEME_KEY,
  themeForLook,
  themeFromQuery,
  type Theme,
  type ThemeChoice,
} from "./theme";

// Dark mode (phase 6k, K3): the controller, ported from the demo's dark.js (design/demo/src/dark.js).
// The theme is already on <html> before the first paint (the head script, lib/headScript.ts). From then on this module
// owns it: a press of the sun/moon pill, the device changing its own setting, another tab changing the choice, and a
// page coming back from the back/forward cache. Order of the rule (as the demo): ?theme= (this view, never saved),
// then the choice pressed in this visit, then the saved choice, then the device (lib/theme.ts decideTheme()).
//
// A flip is one 600 ms cross-fade of the whole window (document.startViewTransition, html.theme-vt in
// styles/base.css); browsers without view transitions get html.theme-fade (colour transitions) for 660 ms.
// Reduced motion (html.rm, set in <head> from the device or ?motion=reduced): the change is instant.
// Nothing here writes an inline style (CSP rule F10): attributes and classes only.
// After a flip `themechange` is dispatched on document ({ detail: { theme } }), for the 3D stage (phase 6k K5).

type Listener = () => void;

const listeners = new Set<Listener>();
let forced: Theme | null = null; // ?theme= of the landing URL: this view only, never saved; a press clears it
let picked: Theme | null = null; // the choice pressed in this visit (also saved, where the browser allows)
let run = 0;
let target: Theme | null = null; // the theme a running view transition is about to show (before its callback runs)
let fadeTimer: ReturnType<typeof setTimeout> | undefined;
let waitTimer: ReturnType<typeof setTimeout> | undefined;

const html = () => document.documentElement;

function saved(): Theme | null {
  try {
    return asTheme(localStorage.getItem(THEME_KEY));
  } catch {
    return null; // storage is blocked: follow the device
  }
}

function storageReadable(): boolean {
  try {
    localStorage.getItem(THEME_KEY);
    return true;
  } catch {
    return false;
  }
}

function save(t: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    // storage is blocked: the choice lasts for this visit
  }
}

function media(query: string): MediaQueryList | null {
  try {
    return typeof matchMedia === "function" ? matchMedia(query) : null;
  } catch {
    return null;
  }
}

const reduced = () => html().classList.contains("rm") || !!media("(prefers-reduced-motion: reduce)")?.matches;

/** The theme on <html> now (what is shown). */
export function getShownTheme(): Theme {
  return html().getAttribute("data-theme") === "dark" ? "dark" : "light";
}

/** The choice in force now (a press, ?theme=, the saved one), or "device". */
function choiceNow(): ThemeChoice {
  return forced ?? picked ?? saved() ?? "device";
}

/** What the page should show now. */
export function wantedTheme(): Theme {
  const c = choiceNow();
  return themeForLook(html().getAttribute("data-look"), decideTheme({ choice: c, deviceDark: !!media(DEVICE_DARK_QUERY)?.matches }));
}

/** React's useSyncExternalStore subscription (components/ThemeToggle.tsx). */
export function subscribeTheme(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function syncAttrs(t: Theme): void {
  html().setAttribute("data-theme-choice", choiceNow());
  // only the head script's tag (no media); React's two fixed tags (one per device setting) are never touched
  let tag = document.querySelector(THEME_COLOR_SELECTOR);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute("name", "theme-color");
    document.head.insertBefore(tag, document.head.firstChild);
  }
  tag.setAttribute("content", THEME_COLOR[t]);
}

/**
 * Shows a theme. fade: the 600 ms cross-fade (never under reduced motion).
 * During a view transition data-theme changes only when the browser runs the update callback, a frame or more later;
 * `target` is the theme on its way meanwhile, so a second press in that gap flips from it (and does not get lost).
 * Starting a new transition skips the old one, whose callback the browser still runs: a stale callback does nothing.
 */
export function showTheme(t: Theme, fade: boolean): void {
  const root = html();
  if ((target ?? root.getAttribute("data-theme")) === t) {
    syncAttrs(t);
    return;
  }
  const id = ++run;
  const swap = () => {
    if (id !== run) return; // a newer flip took over
    target = null;
    syncAttrs(t);
    if (root.getAttribute("data-theme") === t) return; // a flip and its undo inside one fade: nothing changed
    root.setAttribute("data-theme", t);
    for (const fn of listeners) fn();
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: t } }));
  };
  if (!fade || reduced()) {
    swap();
    return;
  }
  if (typeof document.startViewTransition === "function") {
    // the browser keeps a picture of the old page, the 3D canvas included, and fades it into the live new one
    target = t;
    root.classList.add("theme-vt");
    const vt = document.startViewTransition(swap);
    // a skipped transition (another one started) rejects these; the theme is set all the same
    vt.ready.catch(() => {});
    vt.updateCallbackDone.catch(() => {});
    void vt.finished
      .catch(() => {})
      .then(() => {
        if (id === run) root.classList.remove("theme-vt");
      });
  } else {
    root.classList.add("theme-fade");
    swap();
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => root.classList.remove("theme-fade"), THEME_FADE_MS + 60);
  }
}

/** A press of the pill: the opposite of what is shown (or of what is on its way, mid-fade), saved, with the fade. */
export function pressTheme(): void {
  const next = otherTheme(target ?? getShownTheme());
  forced = null;
  picked = next;
  save(next);
  clearTimeout(waitTimer);
  showTheme(wantedTheme(), true);
}

/**
 * K.2: a change that does not come from a press waits while a full-window effect is playing (the loader's wipe, the
 * project page's cross-fade), then runs right after it.
 */
function busy(): boolean {
  const root = html();
  if (root.classList.contains("vt-fade")) return true;
  const loader = document.getElementById("loader");
  return !!loader && !loader.classList.contains("done") && getComputedStyle(loader).display !== "none";
}

function follow(fade: boolean): void {
  clearTimeout(waitTimer);
  if (busy()) {
    waitTimer = setTimeout(() => follow(fade), 150);
    return;
  }
  showTheme(wantedTheme(), fade);
}

/**
 * Starts the controller (once per visit, from app/root.tsx). Returns the cleanup.
 * search: the landing URL's query string, for ?theme=.
 */
export function startTheme(search: string = location.search): () => void {
  forced = themeFromQuery(search);
  const mq = media(DEVICE_DARK_QUERY);
  // the device changes its own setting while the page is open: follow it, unless a choice was made
  const onDevice = () => follow(true);
  // the choice was changed (or cleared) in another tab of this browser
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY || e.key === null) {
      picked = null;
      follow(true);
    }
  };
  // the page comes back from the back/forward cache: another tab may have changed the choice meanwhile
  const onPageShow = (e: PageTransitionEvent) => {
    if (!e.persisted) return;
    // where storage can be read, it is the truth (this visit's press is in it too); blocked, the press still holds
    if (storageReadable()) picked = null;
    follow(false);
  };
  mq?.addEventListener("change", onDevice);
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onPageShow);
  // the head script has set the theme already; this only fixes it if it could not (and sets the choice attribute)
  showTheme(wantedTheme(), false);
  return () => {
    mq?.removeEventListener("change", onDevice);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onPageShow);
    clearTimeout(waitTimer);
    clearTimeout(fadeTimer);
  };
}

/** Tests only: forget this visit's state. */
export function resetThemeForTests(): void {
  forced = null;
  picked = null;
  target = null;
  run = 0;
  listeners.clear();
  clearTimeout(waitTimer);
  clearTimeout(fadeTimer);
}
