import { CLOCK, COUNTER, IDENTITY } from "@portfolio/content";
import { useEffect, useRef, useState } from "react";
import { useClientLayoutEffect } from "../lib/useClientLayoutEffect";
import { startFootFill } from "../lib/footFill.client";
import { istTime, msToNextMinute } from "../lib/ideas";
import { HAS_COUNTER } from "./HeroCount";

// The footer. Phase 6g: the name fills in as the page ends and a ticked token lands after it (idea 4,
// lib/footFill.client.ts), and the local time in India (idea 7), read from the visitor's own clock (no request),
// written only in the browser, after mount, and again each time the minute turns, so the built HTML never holds
// a frozen time. Phase 6j: the counter's privacy note (#hcNote, the like button's description) before "Back to top".
export function Footer({ base = "" }: { base?: string }) {
  const name = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [now, setNow] = useState<Date | null>(null);

  // a layout effect, so a reload at the very end never paints one frame of the unfilled state
  useClientLayoutEffect(() => (name.current && text.current ? startFootFill(name.current, text.current) : undefined), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = setTimeout(tick, msToNextMinute(d));
    };
    tick();
    return () => clearTimeout(timer);
  }, []);

  return (
    <footer id="foot">
      <div className="foot-name" id="footName" ref={name}>
        <span className="fn-text" ref={text}>
          {IDENTITY.name}
        </span>
        <span className="foot-token" aria-hidden="true">
          <svg viewBox="0 0 16 16">
            <path d="M3.4 8.5 6.6 11.6 12.6 5" />
          </svg>
        </span>
      </div>
      <span>{IDENTITY.footer}</span>
      <span className="foot-time" id="footTime">
        {now && (
          <>
            {CLOCK.place} · <time dateTime={now.toISOString()}>{istTime(now)}</time> {CLOCK.zone}
          </>
        )}
      </span>
      {HAS_COUNTER && (
        <span className="foot-note" id="hcNote">
          {COUNTER.privacy}
        </span>
      )}
      <a href={`${base}#hello`}>Back to top</a>
    </footer>
  );
}
