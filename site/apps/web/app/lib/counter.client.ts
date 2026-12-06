import { apiBase, hasApi } from "./contact/api";
import { createCounter, fmtCount, rollValue, ROLL_AFTER_WIPE_MS, ROLL_MS, ROLL_NO_LOADER_MS, type Counter, type CounterView } from "./counter";
import { counterApi } from "./counterApi";
import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { stageStore, type StageStore } from "./store";

// The hero counter in the browser (phase 6j): one counter per page load (the visit is counted once, the like state
// survives a trip to a project page and back), the count-up, and the burst of job tokens when a like is given.

let counter: Counter | null = null;
/** The counter for this page load, or null when the build has no API address (the counter is then never shown). */
export function getCounter(): Counter | null {
  if (counter) return counter;
  if (!hasApi()) return null;
  // "" when the API is on the site's own origin (relative /api paths)
  counter = createCounter(counterApi(apiBase()));
  return counter;
}

/** The count-up has played this visit (once, never under reduced motion). */
let rolled = false;

/**
 * Both numbers count up once, after the loading wipe (the demo's roll): they show 0 until 400 ms after the wipe began
 * (300 ms after the page started when there is no loader, or at once if the numbers came later), then rise over 1.2 s.
 * `read` gives the numbers to reach (a like during the roll is counted). Returns a function that stops the roll and
 * writes the final numbers; `done` is called when it has finished either way.
 */
export function startRoll(
  vEl: HTMLElement,
  lEl: HTMLElement,
  read: () => CounterView | null,
  done: () => void,
  store: StageStore = stageStore,
): (() => void) | null {
  if (rolled || initEnv().reducedMotion) return null;
  rolled = true;
  const loader = document.getElementById("loader");
  // a wipe that began before the counter mounted still sets the start (wipe + 400 ms), not the no-loader 300 ms
  const waitsForWipe = !!store.getState().loaderWipe || (!!loader && getComputedStyle(loader).display !== "none");
  let t0 = 0,
    last = "";
  vEl.textContent = "0";
  lEl.textContent = "0";
  const finish = () => {
    off();
    done();
  };
  const off = registerTick((f) => {
    const v = read();
    if (!v) return;
    if (!t0) {
      const wipe = store.getState().loaderWipe;
      if (waitsForWipe && !wipe) return;
      t0 = Math.max(f.now, waitsForWipe ? wipe + ROLL_AFTER_WIPE_MS : ROLL_NO_LOADER_MS);
    }
    const a = fmtCount(rollValue(v.visitors, f.now, t0)),
      b = fmtCount(rollValue(v.likes, f.now, t0));
    if (a + b !== last) {
      last = a + b;
      vEl.textContent = a;
      lEl.textContent = b;
    }
    if (f.now - t0 >= ROLL_MS) finish();
  });
  return finish;
}

/** A few small job tokens pop out of the heart, once, when a like is given (never under reduced motion). */
export function burst(btn: HTMLElement): void {
  if (initEnv().reducedMotion || typeof btn.animate !== "function") return;
  const cols = ["var(--accent)", "var(--ink)", "var(--accent)", "var(--field)", "var(--accent)", "var(--ink)", "var(--accent)"];
  cols.forEach((c, i) => {
    const b = document.createElement("i");
    b.className = "hc-bit";
    b.style.background = c;
    btn.appendChild(b);
    const a = -Math.PI / 2 + (i - 3) * 0.5 + (i % 2 ? 0.12 : -0.1),
      d = 26 + (i % 3) * 9;
    b.animate(
      [
        { transform: "translate(0, 0) scale(0.4) rotate(0deg)", opacity: 1 },
        { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px, ${(Math.sin(a) * d).toFixed(1)}px) scale(1) rotate(${90 + i * 40}deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${(Math.cos(a) * d * 1.25).toFixed(1)}px, ${(Math.sin(a) * d * 1.25 + 6).toFixed(1)}px) scale(0.5) rotate(${160 + i * 40}deg)`, opacity: 0 },
      ],
      { duration: 640, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
    ).onfinish = () => b.remove();
  });
}
