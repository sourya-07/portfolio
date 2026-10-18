import Lenis from "lenis";
import { initEnv } from "./env.client";
import { resetVelocity, setScrollDriver } from "./loop.client";

// The one scroll module (PLAN 2.5, brief 4d). Client only: call initScroll() from an effect.
//
// - Lenis smooths wheel scrolling only in the `pinned` layout (wide screen + fine pointer) without
//   reduced motion. Touch, narrow screens and reduced motion keep plain native scroll.
//   Lenis scrolls the window itself, so `position: sticky`, the scrollbar and keyboard scrolling
//   (Space, Page Down, arrows, Home/End) stay native; Lenis only syncs to them.
// - In-page anchor links (`#id` on the current page) are handled here in every mode: they glide
//   with Lenis (1.2 s ease-in-out, like the demo's native smooth scroll), scroll smoothly with
//   native scroll (the demo's `scroll-behavior: smooth`), and jump under reduced motion. Focus then
//   moves to the target, so keyboard users carry on from there.
//   A new hash is pushed through React Router (root.tsx gives us its navigate), so the entry has a
//   real key and saved position: Back returns to where the visitor was, Forward to the section,
//   as with the demo's native anchors.
// - Route changes belong to React Router's <ScrollRestoration> (root.tsx). Before it scrolls,
//   resetScroll() stops any glide; right after it scrolls, afterRestore() re-measures Lenis (the
//   page height just changed) and syncs it to the restored position, and zeroes the scroll speed.
// - `html.scroll-js` (set in <head> by root.tsx's flags script, before React Router's restore script
//   runs) turns CSS smooth scrolling off (base.css): this module does the smoothing, so Lenis is not
//   smoothed twice and every restore is instant, including a reload at depth.
// - The page is never locked while the menu is open (the demo does not lock either).

let lenis: Lenis | null = null;
let active = false;

/** Pushes a hash on the current page through the router (set by root.tsx); null before hydration. */
export type HashNavigator = (hash: string) => unknown;
let pushHash: HashNavigator | null = null;

/** Lets root.tsx hand over React Router's navigate for in-page hash entries. Returns an undo function. */
export function setHashNavigator(fn: HashNavigator): () => void {
  pushHash = fn;
  return () => {
    if (pushHash === fn) pushHash = null;
  };
}

/** The Lenis instance, or null with native scroll. The frame loop (loop.client.ts) drives its raf. */
export function getLenis(): Lenis | null {
  return lenis;
}

/** Stops a running glide and syncs Lenis to the page. Call before something else scrolls the page. */
export function resetScroll(): void {
  lenis?.reset();
}

/**
 * Call right after something else scrolled the page to a new spot (React Router's restore):
 * Lenis re-measures the page (its own re-measure waits 250 ms, and a wheel event before that would
 * be clamped to the old page's height) and takes the real position; the scroll speed starts at 0.
 */
export function afterRestore(): void {
  lenis?.resize();
  resetVelocity();
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex]";

/** Scrolls to `el` (glide, smooth or jump by mode) and moves focus to it without a second scroll. */
export function scrollToElement(el: HTMLElement): void {
  const env = initEnv();
  if (lenis) lenis.scrollTo(el, { duration: 1.2, easing: easeInOutCubic });
  else {
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: env.reducedMotion ? "instant" : "smooth" });
  }
  if (!el.matches(FOCUSABLE)) {
    el.setAttribute("tabindex", "-1");
    el.dataset.scrollTarget = "";
  }
  el.focus({ preventScroll: true });
}

/** Scrolls the page to `top` px the same way: Lenis glide (1.2 s), native smooth scroll, or a jump under reduced motion. Focus is left where it is. */
export function scrollToY(top: number): void {
  if (lenis) lenis.scrollTo(top, { duration: 1.2, easing: easeInOutCubic });
  else window.scrollTo({ top, behavior: initEnv().reducedMotion ? "instant" : "smooth" });
}

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[href]");
  if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
  const url = new URL(a.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || url.hash.length < 2) return;
  let id: string;
  try {
    id = decodeURIComponent(url.hash.slice(1));
  } catch {
    return; // not a decodable id: leave it to the browser
  }
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  if (location.hash === url.hash || !pushHash) {
    // same hash again (or before hydration): nothing to add to the history, just go there
    if (location.hash !== url.hash) history.replaceState(history.state, "", url.hash);
    scrollToElement(el);
    return;
  }
  // React Router saves this spot under the current entry, pushes the new one, then (in its layout
  // effect, even with preventScrollReset) jumps to the hash with scrollIntoView(). With flushSync
  // all of that happens inside pushHash(); we then put the page back where it was and glide.
  const y = window.scrollY;
  const glide = () => {
    window.scrollTo({ top: y, behavior: "instant" });
    resetScroll();
    resetVelocity();
    scrollToElement(el);
  };
  const pending = pushHash(url.hash);
  if (location.hash === url.hash) glide();
  else void Promise.resolve(pending).then(glide); // the router finished later than this call
}

/** Starts the scroll module once per visit and returns a function that undoes it. */
export function initScroll(): () => void {
  if (active) return () => {};
  active = true;
  const env = initEnv();
  const html = document.documentElement;
  html.classList.add("scroll-js");
  if (env.layout === "pinned" && !env.reducedMotion) {
    lenis = new Lenis({
      // the frame loop calls lenis.raf(); in-page anchors are handled above (focus + history)
      autoRaf: false,
      anchors: false,
      // a click on a link to another page stops the glide, so the position React Router saves is where the page stands
      stopInertiaOnNavigate: true,
    });
    setScrollDriver(lenis);
  }
  html.dataset.scroll = lenis ? "lenis" : "native";
  document.addEventListener("click", onClick);
  return () => {
    document.removeEventListener("click", onClick);
    setScrollDriver(null);
    lenis?.destroy();
    lenis = null;
    delete html.dataset.scroll;
    active = false;
  };
}
