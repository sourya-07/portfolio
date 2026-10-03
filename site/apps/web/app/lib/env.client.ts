// Flags and layout mode, read once in the browser. Mirrors applyMotion() in the demo's app.js.
// Client-only module: call it from an effect, never while rendering.

import { stageStore } from "./store";

export type Tier = "high" | "medium" | "still";
export type LayoutMode = "pinned" | "stacked";

export interface Env {
  reducedMotion: boolean;
  noload: boolean;
  /** `?tier=` override, or null. Used from phase 4c. */
  tier: Tier | null;
  /** `?seed=` for repeatable token motion, or null. Used from phase 4c. */
  seed: number | null;
  layout: LayoutMode;
}

let env: Env | undefined;
/** Reduced motion as the system says now (phase 6h: follows a change made mid-visit), or undefined before initEnv(). */
let motionNow: boolean | undefined;

// The history key of the entry this visit started on. React Router's restore script (<ScrollRestoration>)
// gives that entry a key before hydration, so location.key is never "default" here; this module is
// imported by root.tsx and read at hydration, before any client-side navigation.
// (Guarded: server-side tests import this module through the sections.)
const landingKey = typeof window === "undefined" ? undefined : (window.history.state as { key?: unknown } | null)?.key;

/** True for the history entry the visit started on (a direct landing or reload), false after any client-side navigation to another entry. */
export function isLandingEntry(key: string): boolean {
  return key === landingKey;
}

function parseTier(v: string | null): Tier | null {
  return v === "high" || v === "medium" || v === "still" ? v : null;
}

function parseSeed(v: string | null): number | null {
  if (v === null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Sets the layout mode on <body> and <html> once (pinned or stacked) and returns the flags. Later calls return the same values. */
export function initEnv(): Env {
  if (env) return env;
  const qs = new URLSearchParams(location.search);
  const reducedMotion =
    document.documentElement.classList.contains("rm") ||
    qs.get("motion") === "reduced" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pinned = !reducedMotion && matchMedia("(min-width: 901px) and (pointer: fine)").matches;
  // on <body> for the scripts, on <html> for the styles (root.tsx's head script set it there already, by the same rule)
  for (const el of [document.body, document.documentElement]) {
    el.classList.toggle("pinned", pinned);
    el.classList.toggle("stacked", !pinned);
  }
  env = {
    reducedMotion,
    noload: qs.get("noload") === "1",
    tier: parseTier(qs.get("tier")),
    seed: parseSeed(qs.get("seed")),
    layout: pinned ? "pinned" : "stacked",
  };
  motionNow = reducedMotion;
  // Phase 6h: the system setting changed mid-visit. The 3D follows at once through the store: reduce → every scene
  // holds still (frozen: no clock, so nothing moves on its own), back → it moves again. The page's layout (html.rm,
  // pinned or stacked, the run's height, the scroll engine) was set for the setting the visit started with and keeps
  // it until the next load: switching it under the reader would re-lay the whole page mid-scroll.
  // ?motion=reduced (and a .rm the head script set from it) is a fixed choice and is not followed.
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  if (qs.get("motion") !== "reduced" && typeof mq.addEventListener === "function") {
    mq.addEventListener("change", (e) => {
      motionNow = e.matches;
      stageStore.setState((s) => ({ frozen: e.matches || s.tier === "still" }));
    });
  }
  return env;
}

/** Reduced motion as the system says now: the start value, or the setting after a change made mid-visit. */
export function reducedMotionNow(): boolean {
  return motionNow ?? initEnv().reducedMotion;
}

export function getEnv(): Env | undefined {
  return env;
}
