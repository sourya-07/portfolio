import type { Tier } from "../lib/env.client";

// Tier choice and the frame monitor. Policy (phase 4d, no-downgrade rule; supersedes PLAN 2.7's
// "phones start at Medium"): the demo never picked a tier and showed High everywhere, so every
// device with WebGL2 starts at High, phones included. Slow frames step the quality down in levels
// instead; it never steps back up during a visit.

interface NavigatorInfo {
  connection?: { saveData?: boolean };
}

export interface TierInputs {
  override: Tier | null;
  webgl2: boolean;
  saveData: boolean;
}

/** `?tier=` wins. Else Still without WebGL2 or with save-data; else High (every device, phones included). */
export function decideTier(i: TierInputs): Tier {
  if (i.override) return i.override;
  if (!i.webgl2 || i.saveData) return "still";
  return "high";
}

/** True when a WebGL2 context can be created. The test context is released at once. */
export function hasWebGL2(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function readTierInputs(override: Tier | null): TierInputs {
  const nav = navigator as Navigator & NavigatorInfo;
  return {
    override,
    // only probe for WebGL2 when the tier is not forced
    webgl2: override ? true : hasWebGL2(),
    saveData: nav.connection?.saveData === true,
  };
}

/**
 * Quality levels, best first. The frame monitor moves one level down at a time:
 * 0 High at pixel ratio 2 → 1 High at 1.5 → 2 Medium at 1.25 (tunnel 26 gates / 150 blocks) → 3 Still.
 */
export const LEVELS = [
  { tier: "high", pixelRatio: 2 },
  { tier: "high", pixelRatio: 1.5 },
  { tier: "medium", pixelRatio: 1.25 },
  { tier: "still", pixelRatio: 0 },
] as const satisfies ReadonlyArray<{ tier: Tier; pixelRatio: number }>;

export type Level = 0 | 1 | 2 | 3;
export const STILL_LEVEL: Level = 3;

/** The first level of a tier: High starts at pixel ratio 2. */
export function levelOf(tier: Tier): Level {
  return tier === "high" ? 0 : tier === "medium" ? 2 : 3;
}

export const MONITOR = {
  windowMs: 2000,
  windows: 3,
  /** Steps 1 and 2 (High 2 → High 1.5 → Medium) happen below this average. */
  highMin: 45,
  /** Step 3 (Medium → Still) happens below this average. */
  mediumMin: 24,
} as const;

export interface FrameMonitor {
  /** Call once per drawn frame with the real time since the previous drawn frame (ms). */
  sample(ms: number, level: Level): Level | null;
  /** Call when drawing pauses (tab hidden, no 3D on screen): the next frame starts a fresh window. */
  reset(): void;
}

/**
 * Rolling average over 2 s windows. Three slow windows in a row step one level down
 * (below 45 fps from levels 0 and 1, below 24 fps from level 2). Never steps up.
 * `sample` returns the new level when a step happens, else null.
 */
export function createFrameMonitor(): FrameMonitor {
  let frames = 0,
    elapsed = 0,
    slow = 0;
  return {
    sample(ms, level) {
      if (level >= STILL_LEVEL) return null;
      // a long gap is a pause (e.g. a tab switch the loop missed), not a slow frame
      if (ms > 1000) {
        frames = 0;
        elapsed = 0;
        return null;
      }
      frames++;
      elapsed += ms;
      if (elapsed < MONITOR.windowMs) return null;
      const fps = (frames * 1000) / elapsed;
      frames = 0;
      elapsed = 0;
      const min = level < 2 ? MONITOR.highMin : MONITOR.mediumMin;
      slow = fps < min ? slow + 1 : 0;
      if (slow < MONITOR.windows) return null;
      slow = 0;
      return (level + 1) as Level;
    },
    reset() {
      frames = 0;
      elapsed = 0;
    },
  };
}
