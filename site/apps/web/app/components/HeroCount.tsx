import { COUNTER } from "@portfolio/content";
import { useRef, useState, useSyncExternalStore } from "react";
import { hasApi } from "../lib/contact/api";
import { counterView, fmtCount, initialCounter } from "../lib/counter";
import { burst, getCounter, startRoll } from "../lib/counter.client";
import { useClientLayoutEffect } from "../lib/useClientLayoutEffect";

// The hero counter (phase 6j; the demo's `counter`, final-picks snapshot src/extras.js): "1,284 visitors" and the heart
// pill on the hero's bottom line, between the scroll cue and "See my work" (phones: the visitors line drops below).
// It stays hidden (its place kept, so nothing moves) until the first numbers come from the API; it never shows a made-up
// number. Both numbers count up once; a like fills the heart, adds one and pops a few job tokens; a second press takes
// it back. The privacy note it points to is in the footer (#hcNote). With no API address in the build it is not there.

/** The build has an API (VITE_API_URL, empty for the same origin; the dev server's own fallback): the same on the server and in the browser. */
export const HAS_COUNTER = hasApi();

export function HeroCount() {
  return HAS_COUNTER ? <Count /> : null;
}

const noop = () => () => {};

function Count() {
  const c = typeof document === "undefined" ? null : getCounter();
  const s = useSyncExternalStore(c ? c.subscribe : noop, c ? c.get : () => initialCounter, () => initialCounter);
  const v = counterView(s);
  const vEl = useRef<HTMLElement>(null);
  const lEl = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const rolling = useRef<(() => void) | null>(null);
  const started = useRef(false);
  const view = useRef(v);
  const [said, setSaid] = useState(""); // announced only after a press, never on load

  // the visit is counted once per page load, then the numbers are read (again on each return to this page)
  useClientLayoutEffect(() => {
    void c?.load();
  }, [c]);

  // the numbers on screen: written here and by the count-up, never by React, so the two never fight over the text
  useClientLayoutEffect(() => {
    view.current = v;
    if (!v || !vEl.current || !lEl.current || rolling.current) return; // while it rolls, the count-up reads view.current
    if (!started.current) {
      started.current = true;
      rolling.current = startRoll(vEl.current, lEl.current, () => view.current, () => (rolling.current = null));
      if (rolling.current) return;
    }
    vEl.current.textContent = fmtCount(v.visitors);
    lEl.current.textContent = fmtCount(v.likes);
  }, [v]);

  // leaving the page mid-roll: stop it
  useClientLayoutEffect(() => () => rolling.current?.(), []);

  const press = () => {
    if (!c || !v) return;
    const liking = !v.liked;
    rolling.current?.(); // a press ends the count-up: the real numbers at once
    c.press();
    setSaid(liking ? `Liked. ${fmtCount(v.likes + 1)} ${COUNTER.likes}` : `Like removed. ${fmtCount(Math.max(0, v.likes - 1))} ${COUNTER.likes}`);
    if (liking && btn.current) burst(btn.current);
  };

  return (
    <div className={v ? "hero-count ready" : "hero-count"}>
      <p className="hc-visits">
        <span className="vh">{v ? `${fmtCount(v.visitors)} ${COUNTER.visitors}` : ""}</span>
        <span aria-hidden="true">
          <b id="hcVisits" ref={vEl}></b> {COUNTER.visitors}
        </span>
      </p>
      <button
        className="hc-like"
        id="hcLike"
        type="button"
        ref={btn}
        aria-pressed={v ? v.liked : false}
        aria-label={v ? `${COUNTER.like}, ${fmtCount(v.likes)} ${COUNTER.likes}` : COUNTER.like}
        aria-describedby="hcNote"
        onClick={press}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 13.7 2.7 8.5a3.2 3.2 0 0 1 4.5-4.6l.8.8.8-.8a3.2 3.2 0 0 1 4.5 4.6Z" />
        </svg>
        <span className="hc-n" id="hcLikes" aria-hidden="true" ref={lEl}></span>
      </button>
      <span className="vh" role="status" aria-live="polite">
        {said}
      </span>
    </div>
  );
}
