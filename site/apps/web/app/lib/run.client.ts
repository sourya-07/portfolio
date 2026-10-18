import { setDarkView, type DarkView } from "../three/views.client";
import { initEnv } from "./env.client";
import { glassOn, stretchRun } from "./glass";
import { jobLogState, railDarkFor } from "./ideas";
import { registerTick } from "./loop.client";
import {
  contactProgress,
  darkOnTop,
  darkScreen,
  laptopTransform,
  laptopZoom,
  runLines,
  runProgress,
  runProgressReduced,
  smooth,
} from "./motion";
import { stageStore, stillKnown } from "./store";
import { scrollHeight } from "./steadyHeight";

// The run (brief 6d; PLAN 1.1 rows M12–M15): the page side of the demo's tick() (design/demo/src/app.js
// lines 266–302), as one "dom" tick of the frame loop. Keep the behaviour and the numbers.
//
// - M12: p = clamp01(-runTop / (runHeight - H)); the laptop straightens and grows (z = smooth(0, 0.1, p))
//   until its screen covers the window; the intro fades on smooth(0, 0.05, p).
// - The dark scene's view is the scaled screen. It is computed here, in the same frame as the laptop's
//   transform, and handed to the 3D stage through setDarkView(): the stage's "draw" tick runs after every
//   "dom" tick, so the 3D inside the screen and the laptop frame always move together (no jump). Nothing
//   here waits for the stage: with no 3D (Still tier, an error) the page part plays the same.
// - M13/M14: the three lines fade in over the floating avatar, then spread and pass the camera. Phase 9a: the spread
//   (the demo's word-spacing, s * 1.4 em) moves each word sideways with a transform instead. In a centred line of n
//   words, word-spacing adds the spacing to each of the n - 1 spaces and the line stays centred, so word i ends up
//   (i - (n - 1) / 2) spacings from where it was: the same place, with no layout per frame and no layout shift
//   (word-spacing re-laid the lines out every frame: a layout shift of 0.13 over a phone scroll, over the 0.05 budget).
// - M15 + phase 6g idea 1: the job log (bottom left) types the gate the tunnel is in, letter by letter with the
//   scroll (scrolling back un-types), then ticks it; it replaced the one-word gate label (the demo's gi = -1 when
//   the log is on). Reduced motion and the Still tier: all four shown ticked. Its classes and the typed width
//   change only when the state changes (about thirty times across the tunnel).
// - Phase 6g idea 3: whether the laptop's dark frame covers the step rail's margin (railDark()), from the
//   laptop box this tick already computed.
// - body.dark-top (header over dark) is set here from the values this tick already measured, so the page
//   is not measured twice per frame; lib/darkTop.client.ts handles only pages without The run.
// - The dark view ends when the contact section's bottom leaves the top of the window (footer alone).
// - Reduced motion: no writes at all (the CSS shows the lines statically and hides the laptop and the
//   log's typing); p takes the demo's two held values, and the dark view covers the window once the run is in.
// Styles are written only when their value changes.

/** The header line (px): the header turns dark when a dark area reaches it. */
const DARK_LINE = 70;

export interface RunElements {
  section: HTMLElement;
  stage: HTMLElement;
  intro: HTMLElement;
  wrap: HTMLElement;
  laptop: HTMLElement;
  lines: HTMLElement;
  log: HTMLElement;
}

export function runElements(section: HTMLElement): RunElements | null {
  const q = (sel: string) => section.querySelector<HTMLElement>(sel);
  const stage = q(".stage"),
    intro = q(".run-intro"),
    wrap = q(".laptop-wrap"),
    laptop = q(".laptop"),
    lines = q(".run-lines"),
    log = q(".run-log");
  if (!stage || !intro || !wrap || !laptop || !lines || !log) return null;
  return { section, stage, intro, wrap, laptop, lines, log };
}

/** Writes `style[prop] = v` only when v differs from the value last written. */
function writer(el: HTMLElement, prop: "transform" | "visibility" | "opacity") {
  let last: string | null = null;
  return {
    set(v: string) {
      if (v === last) return;
      last = v;
      el.style[prop] = v;
    },
    clear() {
      last = null;
      el.style[prop] = "";
    },
  };
}

/** The laptop's dark frame covers the step rail's margin this frame (set by The run's tick, read by the rail's). */
let railDark = false;
export const runRailDark = (): boolean => railDark;

/** The job log (phase 6g idea 1): returns its per-frame update and an undo. */
function jobLog(card: HTMLElement) {
  const items = Array.from(card.querySelectorAll<HTMLElement>("li"));
  const words = items.map((li) => li.querySelector<HTMLElement>(".lg-t"));
  const slots = items.map((li) => li.querySelector<HTMLElement>(".lg-w"));
  const lengths = words.map((w) => w?.textContent?.length ?? 0);
  let widths: (number[] | undefined)[] = [],
    key = "";
  // the width of a word's first n letters, read from the page once (and again after a resize)
  const widthOf = (i: number, n: number): number => {
    let w = widths[i];
    if (!w) {
      const t = words[i]?.firstChild;
      if (!t || typeof document.createRange !== "function") return 0;
      const r = document.createRange();
      if (typeof r.getBoundingClientRect !== "function") return 0; // no layout here (a DOM without one, such as jsdom)
      const len = t.textContent?.length ?? 0,
        got = [0];
      for (let k = 1; k <= len; k++) {
        r.setStart(t, 0);
        r.setEnd(t, k);
        got.push(r.getBoundingClientRect().width);
      }
      if (!got[len]) return 0; // not laid out yet
      widths[i] = w = got;
    }
    return w[n] ?? 0;
  };
  return {
    frame(p: number, frozen: boolean, rm: boolean, resized: boolean) {
      if (resized) {
        widths = [];
        key = "";
      }
      const s = jobLogState(p, lengths, frozen, rm);
      const k = `${s.on} ${s.cur} ${s.letters} ${s.done}`;
      if (k === key) return;
      key = k;
      card.classList.toggle("on", s.on);
      items.forEach((li, i) => {
        li.classList.toggle("done", i < s.done);
        li.classList.toggle("cur", i === s.cur);
        li.classList.toggle("show", i === s.show);
      });
      if (s.cur >= 0) slots[s.cur]?.style.setProperty("--w", `${widthOf(s.cur, s.letters).toFixed(1)}px`);
    },
    clear() {
      card.classList.remove("on");
      items.forEach((li) => li.classList.remove("done", "cur", "show"));
      slots.forEach((x) => x?.style.removeProperty("--w"));
    },
  };
}

export function startRun(els: RunElements): () => void {
  const { section, stage, intro, wrap, laptop, lines, log } = els;
  const rm = initEnv().reducedMotion;
  const contact = () => document.getElementById("contact");
  const w = {
    laptopT: writer(laptop, "transform"),
    laptopV: writer(laptop, "visibility"),
    introO: writer(intro, "opacity"),
    introV: writer(intro, "visibility"),
    linesO: writer(lines, "opacity"),
    linesT: writer(lines, "transform"),
  };
  // the spread: each word's offset from its line's centre, in added spaces (the middle word of three never moves)
  const spread = Array.from(lines.querySelectorAll<HTMLElement>(":scope > span")).flatMap((line) => {
    const words = Array.from(line.querySelectorAll<HTMLElement>(".rw"));
    return words.map((el, i) => ({ k: i - (words.length - 1) / 2, w: writer(el, "transform") })).filter((x) => x.k !== 0);
  });
  const logger = jobLog(log);
  let darkTop: boolean | null = null,
    view: DarkView | null = null,
    lastP = NaN,
    lastC = NaN;

  const draw = (W: number, H: number, resized = false) => {
    const rr = section.getBoundingClientRect();
    const cr = contact()?.getBoundingClientRect();
    const cTop = cr?.top ?? Infinity;
    // phase 6h: with the glass break on the run is a full screen longer (720vh, not 620vh) and its progress is stretched by the same
    // amount, so everything before the break happens where it did; the break and the landing use the added part
    // phase 9b: the run's progress and the contact's arrival divide by a height that holds still through a phone toolbar
    // step (lib/steadyHeight.ts), so neither jumps under the finger; boxes on screen still use the real window height
    const Hs = scrollHeight(W, H);
    const p = rm ? runProgressReduced(cTop, Hs) : stretchRun(runProgress(rr.top, rr.height, Hs), glassOn(), false);
    const base = wrap.getBoundingClientRect();
    const l = laptopZoom(p, base, W, H, rm);
    if (!rm) {
      w.laptopT.set(laptopTransform(l));
      w.laptopV.set(p >= 0.1 ? "hidden" : "visible");
      w.introO.set(String(1 - smooth(0, 0.05, p)));
      w.introV.set(p >= 0.06 ? "hidden" : "visible");
      const s = runLines(p);
      w.linesO.set(String(s.opacity));
      w.linesT.set(`scale(${s.scale})`);
      for (const x of spread) x.w.set(`translateX(${x.k * s.spacing}em)`);
    }
    logger.frame(p, rm || stillKnown(stageStore.getState()), rm, resized); // not `frozen`: true until the tier is known
    railDark = railDarkFor(l, p, W, H, rm);
    const c = contactProgress(cTop, Hs);
    const stageTop = rm ? stage.getBoundingClientRect().top : 0;
    const entered = rm ? stageTop < H : rr.top < H;
    // header over dark (the demo's rule; under reduced motion, once the run's box is under the 70 px line)
    const dark = rm ? stageTop <= DARK_LINE : darkOnTop(p, rr.top, cTop);
    if (dark !== darkTop) {
      darkTop = dark;
      document.body.classList.toggle("dark-top", dark);
    }
    // the dark scene is drawn while The run or the contact section is on screen: once the contact section
    // has scrolled above the window (the footer alone), nothing 3D is drawn (brief 6e; the demo kept drawing)
    const past = (cr?.bottom ?? Infinity) <= 0;
    view = entered && !past ? { ...darkScreen(l, W, H), p, c } : null;
    if (p !== lastP || c !== lastC) {
      lastP = p;
      lastC = c;
      stageStore.setState((st) => ({ scroll: { ...st.scroll, run: p, contact: c } }));
    }
  };

  const offView = setDarkView(() => view);
  // drawn now and again after this commit's layout effects (React Router restores the scroll in a layout
  // effect), so a reload or return at depth never paints one frame of the wrong state
  draw(window.innerWidth, window.innerHeight);
  let running = true;
  queueMicrotask(() => {
    if (running) draw(window.innerWidth, window.innerHeight);
  });
  const off = registerTick((f) => draw(f.W, f.H, f.resized));
  return () => {
    running = false;
    off();
    offView();
    view = null;
    document.body.classList.remove("dark-top"); // the next page's own rule takes over on the next frame
    for (const x of Object.values(w)) x.clear();
    for (const x of spread) x.w.clear();
    logger.clear();
    railDark = false;
  };
}
