import { useRef, type ReactNode } from "react";
import { DAYLIGHT_FIELDS } from "../lib/ideas";
import { startDaylight } from "../lib/daylight.client";
import { useClientLayoutEffect } from "../lib/useClientLayoutEffect";

// The light sections (About to Skills) share one background layer: background A "Daylight" (phase 6g,
// lib/daylight.client.ts). Decoration: nothing in it is read out or can be pressed. It sits on the flat ground under
// all content and appears only with JavaScript (styles/daylight.css); without it the ground is flat, as before.
export function Daylight({ children }: { children: ReactNode }) {
  const light = useRef<HTMLDivElement>(null);
  useClientLayoutEffect(() => (light.current ? startDaylight(light.current) : undefined), []);
  return (
    <div className="light" id="light" ref={light}>
      <div className="bg" id="bg" aria-hidden="true">
        <div className="bg-a">
          {DAYLIGHT_FIELDS.map((f, i) => (
            <i className={f.kind === "mint" ? "f-mint" : "f-warm"} key={i}></i>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}
