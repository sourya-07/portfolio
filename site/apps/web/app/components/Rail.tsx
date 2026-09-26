import { STEPS } from "@portfolio/content";
import { useRef } from "react";
import { startRail } from "../lib/rail.client";
import { useClientLayoutEffect } from "../lib/useClientLayoutEffect";

// The step rail (phase 6g idea 3) on wide screens with a mouse, and its phone version, a thin line along the top
// edge (styles/steps.css picks one by the layout mode). Decoration only: the headings and the menu say the same in
// real text, so both are hidden from screen readers and nothing here can be pressed. Home page only.
export function Rail() {
  const rail = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  // a layout effect: the token and the line are placed before the first paint of a reload at depth
  useClientLayoutEffect(() => {
    const r = rail.current,
      t = top.current?.firstElementChild as HTMLElement | null;
    const fill = r?.querySelector<HTMLElement>(".rail-line i"),
      token = r?.querySelector<HTMLElement>(".rail-token"),
      label = r?.querySelector<HTMLElement>(".rail-label");
    if (!r || !t || !fill || !token || !label) return;
    return startRail({ rail: r, fill, token, label, dots: Array.from(r.querySelectorAll<HTMLElement>(".rail-dots li")), top: t });
  }, []);
  return (
    <>
      <div className="rail" id="rail" aria-hidden="true" ref={rail}>
        <div className="rail-line">
          <i id="railFill"></i>
        </div>
        <ol className="rail-dots" id="railDots">
          {STEPS.map((s) => (
            <li key={s.id}></li>
          ))}
        </ol>
        <div className="rail-token" id="railToken">
          <span className="rail-label" id="railLabel">
            <b></b> <span></span>
          </span>
        </div>
      </div>
      <div className="topline" id="topLine" aria-hidden="true" ref={top}>
        <i></i>
      </div>
    </>
  );
}
