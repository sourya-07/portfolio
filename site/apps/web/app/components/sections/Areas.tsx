import { AREAS, IDENTITY } from "@portfolio/content";
import { useRef } from "react";
import { areaId } from "../../lib/areaId";
import { startAreas } from "../../lib/areas.client";
import { useClientLayoutEffect } from "../../lib/useClientLayoutEffect";
import { Heading, SectionStep } from "./About";

// Without JS, in the stacked layout (phones, touch, reduced motion) and on a wide but short window,
// the areas are a column of cards. Pinned layout: the section holds the screen and the cards turn past on a drum
// (lib/areas.client.ts). On the heading's line the five card titles stand in
// a row with a mint pill on the current one, sliding and stretching with the scroll (phase 6g idea 2; it
// replaced the thin progress bar). Each name is a link to its card; under about 1150 px the row wraps under the
// heading. The row exists only in the pinned view.
// On the arc (owner's pick, 6 Dec; lib/areasArc.ts, styles/areasArc.css): each card also has its number with a thin
// rule, a panel for its line drawing (empty here: lib/areasArc.client.ts draws into it; the panel's size comes from
// the CSS, so nothing shifts) and a veil for the dimming. All three are hidden from screen readers.
export function Areas() {
  const section = useRef<HTMLElement>(null);
  // a layout effect, so the section's height and the row's place are set before the first paint
  useClientLayoutEffect(() => (section.current ? startAreas(section.current) : undefined), []);
  // data-n: the card count; styles/sections.css turns it into --areas-n for the CSS height used before the script
  // measures (a data attribute, not a style attribute, so the CSP needs no 'unsafe-inline': phase 9c F10)
  return (
    <section className="areas" id="areas" ref={section} data-n={AREAS.length}>
      <div className="areas-sticky">
        <div className="sec-pad">
          <div className="areas-head">
            <div className="areas-title">
              <SectionStep id="areas" />
              <Heading lines={[IDENTITY.areasHeading]} />
            </div>
            <ul className="areas-index fade wait" id="areasIndex">
              {AREAS.map((a) => (
                <li key={a.title}>
                  <a href={`#${areaId(a.title)}`}>{a.title}</a>
                </li>
              ))}
            </ul>
          </div>
          <div className="area-rows" id="areaRows">
            {AREAS.map((a, i) => (
              <article className="area fade wait" id={areaId(a.title)} key={a.title}>
                <span className="area-no" aria-hidden="true">
                  <b>{String(i + 1).padStart(2, "0")}</b>
                  <i>
                    <u></u>
                  </i>
                </span>
                <h3>{a.title}</h3>
                <div>
                  <p>{a.text}</p>
                  <ul className="chips">
                    {a.tech.map((t) => (
                      <li className="chip" key={t}>
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <span className="area-viz" aria-hidden="true"></span>
                <i className="area-veil" aria-hidden="true"></i>
              </article>
            ))}
          </div>
        </div>
      </div>
      <div className="areas-gap sec-gap"></div>
    </section>
  );
}
