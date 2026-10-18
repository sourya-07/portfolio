// The glass break at the end of the run: look B "Through the last gate" of the 6 Dec redesign (the owner's pick; the
// demo's GLASS_LOOKS.b and glassUse in glass.js). Pure numbers, safe to import anywhere: the page side
// (lib/run.client.ts) stretches the run's progress with them and the 3D side (three/glassB.client.ts,
// three/pipeline.client.ts) times the break and the landing.
// While the glass is on the run is a full screen longer (720vh instead of 620vh, styles/loop.css). The progress is
// stretched by the same amount, so everything before the break happens exactly where it did; the break and the landing
// use the added part. Never with reduced motion (the run is one held pose there) and never in the Still tier.

const RUN_VH = 620;
const GLASS_VH = 720;
const stretch = (GLASS_VH - 100) / (RUN_VH - 100);

export const GLASS = {
  vh: GLASS_VH,
  /** The run's progress is multiplied by this while the glass is on (620 / 520, about 1.192). */
  stretch,
  /** How much further the stretched progress goes past 1 (about 0.192). */
  extra: stretch - 1,
  /** The stretched progress where the avatar hits the glass in the last gate. */
  hit: 1.035,
} as const;

/** The run's progress as the page and the 3D use it: stretched while the glass is on (never with reduced motion). */
export function stretchRun(p: number, glassOn: boolean, rm: boolean): number {
  return !rm && glassOn ? p * GLASS.stretch : p;
}

/** True while the page says the glass break is on (html[data-glass="on"]). Client only. */
export function glassOn(): boolean {
  return document.documentElement.dataset.glass === "on";
}

/**
 * How far the view must move up when the glass is taken back: the run loses its added part (`lost` px) at its end, so
 * only a view past the plain run's end moves (inside the run the stretched progress equals the plain one). `top` is
 * the run's top in the viewport before, `after` its plain height, `H` the viewport height.
 */
export function glassShift(top: number, after: number, lost: number, H: number): number {
  return Math.min(Math.max(-top - (after - H), 0), Math.max(lost, 0));
}

/**
 * Takes the head script's glass flag back (the visit has no 3D after all, decided at the first mount): the run returns
 * to the approved 620vh, and a view already past the run's end moves up in the same frame by what the run lost, so
 * the same content stays in view. Client only.
 */
export function dropGlass(): void {
  const html = document.documentElement;
  if (html.dataset.glass !== "on") return;
  const run = document.getElementById("run");
  const before = run?.getBoundingClientRect();
  delete html.dataset.glass;
  if (!run || !before) return;
  const after = run.getBoundingClientRect().height;
  const shift = glassShift(before.top, after, before.height - after, innerHeight);
  if (shift > 0) window.scrollBy({ top: -shift, behavior: "instant" });
}
