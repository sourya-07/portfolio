import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { ribbonProgress } from "./motion";

// M7: the About ribbon draws itself with scroll, as the demo's measure() and tick() (design/demo/src/app.js):
// strokeDasharray = the path's length (measured on start and after each resize), and each frame
// strokeDashoffset = length * (1 - rp), rp = clamp01((H * 0.85 - aboutTop) / (aboutHeight * 0.95)).
// Under reduced motion nothing is set, so the ribbon stays fully drawn, as in the built HTML (no JavaScript).
// Writes only when the offset changes. Returns a function that removes the tick.

export function startRibbon(path: SVGPathElement, section: HTMLElement): () => void {
  // no path geometry (a DOM without SVG layout, such as jsdom): leave the ribbon fully drawn
  if (initEnv().reducedMotion || typeof path.getTotalLength !== "function") return () => {};
  let len = 1;
  let last = NaN;
  const measure = () => {
    len = path.getTotalLength();
    path.style.strokeDasharray = String(len);
    last = NaN;
  };
  const draw = (H: number) => {
    const r = section.getBoundingClientRect();
    const off = len * (1 - ribbonProgress(H, r.top, r.height));
    if (off === last) return;
    last = off;
    path.style.strokeDashoffset = String(off);
  };
  measure();
  // drawn now, not on the next frame, so a reload at depth never shows one frame of the full ribbon; and
  // again once this commit's layout effects are done (a microtask runs before paint), because on a return
  // React Router restores the scroll in a layout effect that runs after this one
  draw(window.innerHeight);
  let live = true;
  queueMicrotask(() => {
    if (live) draw(window.innerHeight);
  });
  const off = registerTick((f) => {
    if (f.resized) measure();
    draw(f.H);
  });
  return () => {
    live = false;
    off();
    path.style.strokeDasharray = "";
    path.style.strokeDashoffset = "";
  };
}
