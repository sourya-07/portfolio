import { CURSOR } from "@portfolio/content";
import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { FLY_REMOVE_MS, PAGE_FADE_MS } from "../lib/cardFly.client";
import { startCursor, type CursorHandle } from "../lib/cursor.client";

// The custom cursor (phase 6j): a dot on the pointer, a trailing ring, and the amber "View" disc over projects.
// Decoration only (aria-hidden); it shows only once a mouse moves (html.cur-on), so phones, touch and no JavaScript
// keep the system cursor. Rendered on every page (lib/cursor.client.ts, styles/cursor.css).
// A route change puts a new page under a still pointer: what is under it is looked up again at once, and again when
// the card's fly (or the closing page's fade) has gone, so "View" never stays on after a card opened its page.
export function Cursor() {
  const box = useRef<HTMLDivElement>(null);
  const handle = useRef<CursorHandle | null>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    if (!box.current) return;
    const h = startCursor(box.current);
    handle.current = h;
    return () => {
      h.stop();
      handle.current = null;
    };
  }, []);
  useEffect(() => {
    handle.current?.recheck();
    const timers = [FLY_REMOVE_MS, PAGE_FADE_MS].map((ms) => window.setTimeout(() => handle.current?.recheck(), ms + 60));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pathname]);
  return (
    <div id="cur" aria-hidden="true" ref={box}>
      <div className="cur-ring">
        <i></i>
      </div>
      <div className="cur-view">
        <i>{CURSOR.view}</i>
      </div>
      <div className="cur-dot">
        <i></i>
      </div>
    </div>
  );
}
