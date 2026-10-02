import { IDENTITY, STEP_TOTAL, stepOf, type StepId } from "@portfolio/content";
import { useEffect, useRef } from "react";
import { markedParts } from "../../lib/ideas";
import { startMarks } from "../../lib/marks.client";
import { startRibbon } from "../../lib/ribbon.client";
import { useClientLayoutEffect } from "../../lib/useClientLayoutEffect";
import { StepNo } from "../StepNo";

const RIBBON_PATH =
  "M 1500 150 C 1290 110, 1060 150, 960 300 C 860 450, 620 330, 360 400 C 110 470, 90 660, 300 690 C 520 720, 640 560, 560 470 C 500 400, 380 470, 420 640 C 470 860, 250 980, 520 1040 C 820 1100, 1200 1090, 1500 960";

export function Heading({ lines }: { lines: readonly string[] }) {
  return (
    <h2 className="h-xl">
      {lines.map((l) => (
        <span className="rise wait" key={l}>
          <span>{l}</span>
        </span>
      ))}
    </h2>
  );
}

/** "03 / 08" for a section, rising with its heading's entrance. */
export function SectionStep({ id }: { id: StepId }) {
  return <StepNo n={stepOf(id)} total={STEP_TOTAL} className="fade wait" />;
}

const LEDE = markedParts(IDENTITY.about.lede, IDENTITY.about.marks);

export function About() {
  const section = useRef<HTMLElement>(null);
  const ribbon = useRef<SVGPathElement>(null);
  const lede = useRef<HTMLParagraphElement>(null);
  const stats = useRef<HTMLUListElement>(null);
  // M7: the ribbon draws with scroll (lib/ribbon.client.ts). The built HTML shows it fully drawn.
  // A layout effect, so a client-side return with About in view never paints one frame of the full ribbon.
  useClientLayoutEffect(() => {
    if (!section.current || !ribbon.current) return;
    return startRibbon(ribbon.current, section.current);
  }, []);
  // phase 6g idea 5: the marker strokes and the numbers that roll up once (lib/marks.client.ts)
  useEffect(() => (lede.current && stats.current ? startMarks(lede.current, stats.current) : undefined), []);
  return (
    <section className="about" id="about" ref={section}>
      <svg className="ribbon" id="ribbon" viewBox="0 0 1440 1100" preserveAspectRatio="none" aria-hidden="true">
        <path d={RIBBON_PATH} ref={ribbon} />
      </svg>
      <div className="sec-pad">
        <SectionStep id="about" />
        <Heading lines={IDENTITY.about.statement} />
        <div className="about-grid">
          <div></div>
          <div className="fade wait">
            <p className="lede" id="lede" ref={lede}>
              {LEDE.map((part, i) =>
                part.mark ? (
                  <mark className="mk" key={i}>
                    {part.text}
                  </mark>
                ) : (
                  part.text
                ),
              )}
            </p>
            <a className="pill pill-ink" href="#areas">
              {IDENTITY.about.cta} <span className="dot"></span>
            </a>
          </div>
        </div>
        <ul className="stats" id="stats" ref={stats}>
          {IDENTITY.stats.map((s) => (
            <li className="stat fade wait" key={s.value}>
              {/* the real number for screen readers, and a copy that rolls up for the eye (phase 6g) */}
              <b>
                <span className="vh">{s.value}</span>
                <span className="stat-eye" aria-hidden="true">
                  {s.value}
                </span>
              </b>
              <span>{s.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="sec-gap"></div>
    </section>
  );
}
