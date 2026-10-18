import { initEnv } from "./env.client";
import { COUNT_MS, COUNT_STAGGER_MS, countUpText, easeOutCubic, markStrokes } from "./ideas";
import { registerTick } from "./loop.client";

// About (phase 6g idea 5, the demo's `marks`): a mint stroke grows behind three phrases of the lede, one after
// another, as the paragraph comes up to the middle of the screen; the four numbers roll up once when they come
// into view. Only a background grows (--mk on each <mark>, 0..1): the words keep their colour and are never
// hidden; without JavaScript and under reduced motion the strokes are simply there (CSS default 1) and the numbers
// do not roll. The real number is always in the page for screen readers (a visually hidden copy); the rolling
// copy is aria-hidden. Both are driven by the frame loop; the strokes are written only when a value changes.

/** The numbers have rolled this visit (the home page is rendered again after a project page). */
let rolled = false;

export function startMarks(lede: HTMLElement, stats: HTMLElement): () => void {
  if (initEnv().reducedMotion) return () => {};
  const marks = Array.from(lede.querySelectorAll<HTMLElement>("mark.mk"));
  const eyes = Array.from(stats.querySelectorAll<HTMLElement>(".stat-eye"));
  let last = "",
    offRoll: (() => void) | null = null;

  const offStrokes = registerTick((f) => {
    const r = lede.getBoundingClientRect();
    if (r.bottom < -200 || r.top > f.H + 200) return; // far from the screen: nothing to redraw
    const v = markStrokes(f.H, r.top, r.height, marks.length),
      key = v.join();
    if (key === last) return;
    last = key;
    marks.forEach((m, i) => m.style.setProperty("--mk", v[i] ?? "1"));
  });

  // the numbers roll once, the first time the cards come into view
  const roll = () => {
    rolled = true;
    const full = eyes.map((e) => e.textContent ?? "");
    let t0 = 0;
    offRoll = registerTick((f) => {
      if (!t0) t0 = f.now;
      let running = false;
      eyes.forEach((e, i) => {
        const k = (f.now - t0 - i * COUNT_STAGGER_MS) / COUNT_MS;
        if (k < 1) running = true;
        const text = k >= 1 ? full[i]! : countUpText(full[i]!, easeOutCubic(k));
        if (e.textContent !== text) e.textContent = text;
      });
      if (!running) {
        offRoll?.();
        offRoll = null;
      }
    });
  };
  const seen = new IntersectionObserver(
    (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      roll();
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  if (!rolled) seen.observe(stats);

  return () => {
    offStrokes();
    offRoll?.();
    seen.disconnect();
    marks.forEach((m) => m.style.removeProperty("--mk"));
  };
}
