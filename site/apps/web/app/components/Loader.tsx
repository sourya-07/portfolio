import { useEffect, useRef, useState } from "react";
import { stageStore } from "../lib/store";

// The demo's loader() (app.js): a 1,100 ms ease-out-cubic fill and counter, then a diagonal
// wipe (.out, 0.55 s) and removal after 650 ms. Runs once per visit. Render it only on the
// home route; leave it out for /work/* pages. Visible only under html.js without rm / noload
// (styles/loader.css), so without JavaScript it never covers the page.
// M1 hand-off (PLAN 1.1, our version): the moment the wipe starts is put in the stage store; the hero
// scene then grows its first token out of the window and springs it home (three/hero.client.ts).
// Nothing waits for it: the wipe and the page run exactly as before.
// A visit that starts on another page never plays it later (evaluated once, on the landing page).
// When it finishes, the node stays in the page with display: none (class "done", never a style attribute) instead of being removed: a finger
// that went down on the loader keeps it as its touch target, and a removed (detached) target would
// swallow the touchend, leaving the hero's pointer stuck where the finger last was.
let played = typeof window !== "undefined" && window.location.pathname !== "/";

export function Loader() {
  // skipped: never shown this visit (render nothing); done: played to the end (kept, hidden)
  const [skipped] = useState(played);
  const [done, setDone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const count = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const L = root.current;
    const barEl = bar.current;
    const countEl = count.current;
    if (!L || !barEl || !countEl) return;
    if (getComputedStyle(L).display === "none") {
      played = true;
      return;
    }
    played = true;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const t0 = performance.now();
    const dur = 1100;
    const step = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      const e = 1 - Math.pow(1 - k, 3);
      barEl.style.transform = `scaleX(${e})`;
      countEl.textContent = String(Math.round(e * 100)).padStart(3, "0");
      if (k < 1) {
        frame = requestAnimationFrame(step);
      } else {
        L.classList.add("out");
        stageStore.setState({ loaderWipe: performance.now() });
        timer = setTimeout(() => {
          setDone(true);
        }, 650);
      }
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (skipped) return null;
  return (
    <div id="loader" aria-hidden="true" ref={root} className={done ? "out done" : undefined}>
      <div className="bar">
        <i ref={bar} />
      </div>
      <div className="count" ref={count}>
        000
      </div>
    </div>
  );
}
