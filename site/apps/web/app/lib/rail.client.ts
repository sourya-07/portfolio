import { STEPS, stepNo } from "@portfolio/content";
import { initEnv } from "./env.client";
import { railLabelOut, railPlace, stepIndex, stepMarks, topLine } from "./ideas";
import { layoutVersion, watchLayout } from "./layoutVersion.client";
import { registerTick } from "./loop.client";
import { runRailDark } from "./run.client";
import { stageStore, type StageStore } from "./store";

// The step rail (phase 6g idea 3, the demo's `steps`). The page is one job going through eight steps; the token's
// place is the scroll: from one dot to the next while that section goes by. A "dom" tick of the frame loop, no
// scroll listener: section positions are read on start, after a resize and when the page changes size
// (lib/layoutVersion.client.ts); each frame then costs one comparison and, when the token moved, one transform.
// - Pinned layout: the rail in the right margin; its label slides out for RAIL_LABEL_MS at each new step (timed by
//   the frame loop's clock); it turns light while the laptop's dark frame covers the margin and stays light to the
//   end (The run's tick decides, lib/run.client.ts).
// - Stacked layout (phones, touch, reduced motion): the top line grows with the page; under reduced motion it moves
//   in eight steps, never glides.
// - The menu's row of the current step gets aria-current="location" (the real "you are here"; the rail is decoration).

export interface RailElements {
  rail: HTMLElement;
  fill: HTMLElement;
  token: HTMLElement;
  label: HTMLElement;
  dots: HTMLElement[];
  top: HTMLElement;
}

export function startRail(els: RailElements, store: StageStore = stageStore): () => void {
  const { rail, fill, token, label, dots, top } = els;
  const env = initEnv();
  const pinned = env.layout === "pinned";
  const N = STEPS.length;
  const secs = STEPS.map((s) => document.getElementById(s.id));
  const links = () => Array.from(document.querySelectorAll<HTMLElement>("#menuCard a[data-step]"));
  const [labelNo, labelText] = [label.querySelector("b"), label.querySelector("span")];
  const unwatch = watchLayout();
  let at: number[] = [],
    max = 1,
    len = 0,
    seen = 0,
    idx = -1,
    shownAt = -Infinity,
    labelOn = false,
    lastPos = "",
    lastTop = "",
    dark = false;

  const measure = (H: number) => {
    seen = layoutVersion();
    max = Math.max(1, document.documentElement.scrollHeight - H);
    at = stepMarks(
      secs.map((s) => (s ? s.getBoundingClientRect().top + window.scrollY : max)),
      H,
      max,
    );
    len = rail.offsetHeight;
    lastPos = lastTop = "";
  };

  const setIndex = (i: number, quiet: boolean, now: number) => {
    idx = i;
    for (const a of links()) {
      if (Number(a.dataset.step) === i) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    }
    dots.forEach((d, k) => d.classList.toggle("past", k <= i));
    if (quiet || !pinned) return;
    // the label slides out for a moment when a new step is reached
    if (labelNo) labelNo.textContent = stepNo(i);
    if (labelText) labelText.textContent = STEPS[i]?.label ?? "";
    label.classList.add("on");
    labelOn = true;
    shownAt = now;
  };

  const draw = (H: number, now: number, resized: boolean, y: number) => {
    if (resized || seen !== layoutVersion()) measure(H);
    const i = stepIndex(y, at);
    if (i !== idx) setIndex(i, idx < 0, now);
    if (labelOn && !railLabelOut(shownAt, now)) {
      labelOn = false;
      label.classList.remove("on");
    }
    if (pinned) {
      const t = railPlace(y, at, i);
      const pos = (t * len).toFixed(1);
      if (pos !== lastPos) {
        lastPos = pos;
        token.style.transform = `translate3d(0, ${pos}px, 0)`;
        fill.style.transform = `scaleY(${t.toFixed(4)})`;
      }
      const d = runRailDark();
      if (d !== dark) {
        dark = d;
        rail.classList.toggle("dark", d);
      }
    } else {
      const v = topLine(y, max, i, N, env.reducedMotion).toFixed(4);
      if (v !== lastTop) {
        lastTop = v;
        top.style.transform = `scaleX(${v})`;
      }
    }
  };

  // placed now and again after this commit's layout effects (React Router restores the scroll in one), so a
  // reload or return at depth never paints the token at the top first
  let live = true;
  draw(window.innerHeight, performance.now(), true, window.scrollY);
  queueMicrotask(() => {
    if (live) draw(window.innerHeight, performance.now(), false, window.scrollY);
  });
  const off = registerTick((f) => draw(f.H, f.now, f.resized, store.getState().scroll.y));

  return () => {
    live = false;
    off();
    unwatch();
    for (const a of links()) a.removeAttribute("aria-current");
    token.style.transform = fill.style.transform = top.style.transform = "";
    rail.classList.remove("dark");
    label.classList.remove("on");
    dots.forEach((d) => d.classList.remove("past"));
  };
}
