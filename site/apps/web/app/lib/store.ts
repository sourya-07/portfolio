import { createStore } from "zustand/vanilla";
import type { LayoutMode, Tier } from "./env.client";
import type { Step, TrackerStage } from "./contact/queue";

// One small store for the stage. Safe to import on the server: nothing here touches `window`.
// React components never subscribe per frame; the render loop reads `stageStore.getState()`.

export interface ScrollState {
  /** Page scroll in CSS pixels, read once per frame by the loop (app/lib/loop.client.ts). */
  y: number;
  /** Scroll speed in px per frame, smoothed as the demo: vel += ((y - lastY) - vel) * 0.25. */
  vel: number;
  /** Progress through the run, 0..1. */
  run: number;
  /** How far the contact section has come in, 0..1. */
  contact: number;
}

export interface StageState {
  tier: Tier;
  /** Pixel ratio cap of the current quality level (2, 1.5 or 1.25; see LEVELS in three/tier.client.ts). */
  pixelRatio: number;
  layout: LayoutMode;
  reducedMotion: boolean;
  /** Pointer in CSS pixels from the top-left; x = -9999 when outside the window. */
  pointer: { x: number; y: number };
  /** reducedMotion or tier "still": nothing moves. */
  frozen: boolean;
  scroll: ScrollState;
  /** performance.now() when the loader's wipe began (components/Loader.tsx), or 0: no loader this visit. */
  loaderWipe: number;
  /** Count of cheer requests (lib/cheer.ts), 0: none yet. Each increase is one request; the mounted stage plays it. */
  cheerAt: number;
  /**
   * The sent message as a 3D token (phase 8): the stage the tracker is showing for the current send, or
   * null (no message, or "Send another"). `seq` changes with every send. Written by the contact form only
   * when the shown stage changes; the dark scene reads it each frame.
   */
  mail: MailState | null;
}

export interface MailState {
  seq: number;
  stage: TrackerStage;
  step: Step;
}

/**
 * The Still tier, once the 3D mount has decided it. The store starts at tier "still" (and frozen) with pixel ratio 2
 * until then; the Still level's pixel ratio is 0 (LEVELS in three/tier.client.ts). Effects that must not show their
 * still end state before the tier is known (the job log on a reload inside the tunnel) read this, not `frozen`.
 */
export const stillKnown = (s: Pick<StageState, "tier" | "pixelRatio">): boolean => s.tier === "still" && s.pixelRatio === 0;

export const initialStageState = (): StageState => ({
  tier: "still",
  pixelRatio: 2,
  layout: "stacked",
  reducedMotion: false,
  pointer: { x: -9999, y: -9999 },
  frozen: true,
  scroll: { y: 0, vel: 0, run: 0, contact: 0 },
  loaderWipe: 0,
  cheerAt: 0,
  mail: null,
});

export const createStageStore = () => createStore<StageState>()(() => initialStageState());
export type StageStore = ReturnType<typeof createStageStore>;

export const stageStore: StageStore = createStageStore();
