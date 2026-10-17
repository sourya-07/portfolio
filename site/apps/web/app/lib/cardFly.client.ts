import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";

// M11: card to project page, as the demo's openOverlay() and card click (design/demo/src/app.js).
// A plain click on a card clones its picture into a fixed `.fly` box at the card's rect and grows it to
// the full window in 800 ms (cubic-bezier(0.4, 0, 0.1, 1), radius 20 -> 0) with an added tilt
// (0 -> -2.5deg -> 0, 800 ms, ease-in-out, composite "add"). At the end React Router navigates to
// /work/<slug>; the project page (above the fly, z-index 45 vs 40) fades in over 0.45 s like the demo's
// overlay, and the fly is removed 480 ms later (routes/work.tsx calls landFly()).
// Reduced motion: no fly, a plain 0.45 s cross-fade (a View Transition where the browser has one,
// otherwise the page fades in by itself). Leaving the page, a fading copy of it reveals home (leaveVeil).
// The opened card's slug is kept for this visit, so the home page can put focus back on it after Back.

export const FLY_EASE = "cubic-bezier(0.4, 0, 0.1, 1)";
export const FLY_MS = 800;
/** The project page's fade-in: the demo's `.overlay` transition (0.45 s, --ease-a). */
export const PAGE_FADE_MS = 450;
/** The fly stays under the fading page this long, then is removed (the demo's setTimeout(fly.remove, 480)). */
export const FLY_REMOVE_MS = 480;
/** If no project page took over the fly this long after the navigation finished, remove it anyway. */
const FLY_ORPHAN_MS = 1500;
/** A move cancelled by another navigation fades out this fast. */
export const FLY_CANCEL_MS = 200;

export interface CardState {
  fromHome: true;
  slug: string;
}

/** Router state of the project page's fallback Back link (to "/#projects"): the card to focus on return. */
export interface FocusCardState {
  focusCard?: string;
}

/** The router's navigate, narrowed to what this module uses. */
export type Go = (to: string, opts: { state: CardState; flushSync?: boolean }) => unknown;

let fly: HTMLElement | null = null;
let busy = false;
/** Reduced motion without View Transitions: the next project page fades in by itself (no fly to fade over). */
let fadeInNext = false;
let opened: string | null = null;

/**
 * Starts the move from `card` to /work/<slug>. Ignored while a move is already running. The picture that flies is the
 * card's own; it grows from `origin` when given (phase 6i: the chapter's diagram panel, where the card's picture is not
 * shown), else from the card's picture.
 */
export function openCard(card: HTMLElement, slug: string, go: Go, origin?: HTMLElement | null): void {
  if (busy) return;
  const to = `/work/${slug}`;
  const state: CardState = { fromHome: true, slug };
  opened = slug;
  const pic = card.querySelector<HTMLElement>(".card-pic");
  if (initEnv().reducedMotion || !pic || typeof pic.animate !== "function") {
    // single-flight like the animated path: a second click or Enter while the navigation is pending is ignored
    busy = true;
    crossFade(async () => {
      try {
        await go(to, { state, flushSync: true });
      } finally {
        busy = false;
      }
    });
    return;
  }
  busy = true;
  const from = location.href;
  const r = (origin ?? pic).getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "fly";
  el.setAttribute("aria-hidden", "true");
  const svg = pic.querySelector("svg");
  if (svg) el.appendChild(svg.cloneNode(true));
  Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(el);
  fly = el;
  const a = el.animate(
    [
      { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: "20px", transform: "rotate(0deg)" },
      { left: "0px", top: "0px", width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: "0px", transform: "rotate(0deg)", offset: 1 },
    ],
    { duration: FLY_MS, easing: FLY_EASE, fill: "forwards" },
  );
  const tilt = el.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-2.5deg)" }, { transform: "rotate(0deg)" }], {
    duration: FLY_MS,
    easing: "ease-in-out",
    composite: "add",
  });
  let cancelled = false;
  const drop = () => {
    if (fly === el) fly = null;
    el.remove();
  };
  // The visitor went elsewhere during the move (a header or menu link, browser Back): the picture stops
  // where it is and fades out quickly instead of growing to full screen; no navigation follows.
  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    offWatch();
    busy = false;
    if (fly === el) fly = null;
    a.pause();
    tilt.pause();
    const out = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY_CANCEL_MS, easing: FLY_EASE, fill: "forwards" });
    out.finished.then(drop, drop);
  };
  // in-page links push through the router (history.pushState: no popstate or hashchange), so the URL is
  // also compared on every frame of the move
  const watch = () => {
    if (location.href !== from) cancel();
  };
  const offTick = registerTick(watch);
  window.addEventListener("popstate", watch);
  window.addEventListener("hashchange", watch);
  const offWatch = () => {
    offTick();
    window.removeEventListener("popstate", watch);
    window.removeEventListener("hashchange", watch);
  };
  void a.finished
    .then(async () => {
      offWatch();
      if (cancelled) return;
      if (location.href !== from) return cancel();
      // busy until the navigation settles: Enter on the still-focused card during a slow route load must not
      // start a second fly and a second /work entry
      try {
        await go(to, { state });
      } finally {
        busy = false;
      }
      // a page that never took the fly over (an error page): remove it anyway
      setTimeout(() => {
        if (!el.dataset.landed) drop();
      }, FLY_ORPHAN_MS);
    })
    .catch(() => {
      offWatch();
      busy = false;
      drop();
    });
}

/**
 * Called by the project page as it mounts (before paint). If a fly is waiting, the page fades in over it
 * and the fly is removed FLY_REMOVE_MS later; returns true. Otherwise returns false (direct landing,
 * reduced motion, Back/Forward): the page shows at once.
 */
export function landFly(): boolean {
  if (fadeInNext) {
    fadeInNext = false;
    return true;
  }
  const el = fly;
  if (!el) return false;
  fly = null;
  el.dataset.landed = "1";
  setTimeout(() => el.remove(), FLY_REMOVE_MS);
  return true;
}

/**
 * Leaving a project page (any way: the Back pill, browser Back, Escape): like the demo's overlay closing, a
 * copy of the page is left on top and fades out over 0.45 s, revealing the home page at its restored spot
 * (and covering the 3D stage while it is rebuilt). Called from the page's unmount; only when the visit is
 * going back to "/" (React StrictMode's trial unmount and other routes are skipped). Kept under reduced
 * motion too: the demo's overlay fade has no reduced-motion rule.
 */
export function leaveVeil(node: HTMLElement | null): void {
  if (!node || location.pathname !== "/" || typeof node.animate !== "function") return;
  const top = window.scrollY;
  const v = node.cloneNode(true) as HTMLElement;
  v.removeAttribute("id");
  v.inert = true;
  v.setAttribute("aria-hidden", "true");
  v.classList.add("veil");
  Object.assign(v.style, { position: "fixed", inset: "0", overflow: "hidden", margin: "0", minHeight: "0" });
  document.body.appendChild(v);
  v.scrollTop = top;
  const done = () => v.remove();
  v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: PAGE_FADE_MS, easing: FLY_EASE, fill: "forwards" }).finished.then(done, done);
}

/** The slug of the card opened last this visit, once (cleared when read). */
export function takeOpenedCard(): string | null {
  const s = opened;
  opened = null;
  return s;
}

/** Reduced motion: a 0.45 s cross-fade of the whole window (html.vt-fade, styles/project.css), or a plain change. */
function crossFade(update: () => unknown): void {
  if (typeof document.startViewTransition !== "function") {
    // no View Transitions here: the project page plays the same 0.45 s fade-in as after a fly (landFly)
    fadeInNext = true;
    void Promise.resolve(update()).catch(() => {});
    return;
  }
  const html = document.documentElement;
  html.classList.add("vt-fade");
  const t = document.startViewTransition(async () => {
    await update();
  });
  t.updateCallbackDone.catch(() => {});
  const clean = () => html.classList.remove("vt-fade");
  // a skipped transition rejects `ready`; the page still changes, so nothing to report
  t.ready.catch(() => {});
  t.finished.then(clean, clean);
}
