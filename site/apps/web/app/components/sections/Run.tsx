import { GATE_WORDS, RUN, STEP_TOTAL, stepOf } from "@portfolio/content";
import { Fragment, useRef } from "react";
import { runElements, startRun } from "../../lib/run.client";
import { STILL_SIZES, stillSources, stillSrc } from "../../lib/stillPictures";
import { useClientLayoutEffect } from "../../lib/useClientLayoutEffect";
import { StepNo } from "../StepNo";

// The run: laptop zoom (light page to dark world), the floating avatar and three lines, and the job log that
// types each gate's word as the tunnel passes it (lib/run.client.ts). `.run` is 620vh in CSS and collapses
// under html.rm, where the lines show statically and the log shows all four ticked.
// The job log's words are whole, real text all the time; the typing is only a mask that follows the scroll.
export function Run() {
  const section = useRef<HTMLElement>(null);
  // a layout effect, so a reload or return at depth never paints one frame of the unplayed run
  useClientLayoutEffect(() => {
    const els = section.current && runElements(section.current);
    return els ? startRun(els) : undefined;
  }, []);
  return (
    <section className="run" id="run" ref={section}>
      <div className="stage" id="stage">
        <div className="run-intro" id="runIntro">
          <div className="run-title step-host">
            <StepNo n={stepOf("run")} total={STEP_TOTAL} className="up" />
            <h2 className="h-xl">
              {RUN.heading[0]}
              <br />
              {RUN.heading[1]}
            </h2>
          </div>
          <p>{RUN.intro}</p>
        </div>
        {/* fix 9e: without JavaScript the run is one dark screen with the ring-and-avatar still behind the three lines
            (styles/run.css). Lazy and display:none once html.js is set, so a visitor with JavaScript never fetches it. */}
        <picture className="nojs-pic" aria-hidden="true">
          {stillSources("ring", "scheme").map((s) => (
            <source key={s.srcset} type={s.type} media={s.media || undefined} srcSet={s.srcset} width={s.width} height={s.height} />
          ))}
          <img src={stillSrc("ring", "wide", "light", "webp")} width={STILL_SIZES.ring.wide[0]} height={STILL_SIZES.ring.wide[1]} alt="" loading="lazy" decoding="async" />
        </picture>
        <div className="laptop-wrap" id="laptopWrap" aria-hidden="true">
          <div className="laptop" id="laptop">
            <div className="laptop-screen" id="laptopScreen"></div>
          </div>
        </div>
        {/* phase 9a: each word is its own box, so the spread (M14) moves words with transforms instead of word-spacing:
            the same picture without a layout (and a layout shift) every frame (lib/run.client.ts) */}
        <p className="run-lines" id="runLines">
          {RUN.lines.map((l) => (
            <span key={l}>
              {/* the whole line for screen readers (some read inline-block boxes one word at a time); the word boxes are
                  the picture only */}
              <span className="vh">{l}</span>
              <span aria-hidden="true">
                {l.split(" ").map((word, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span className="rw">{word}</span>
                  </Fragment>
                ))}
              </span>
            </span>
          ))}
        </p>
        <ol className="run-log" id="runLog" aria-label={RUN.logLabel}>
          {GATE_WORDS.map((w) => (
            <li key={w}>
              <span className="lg-i" aria-hidden="true">
                <svg className="lg-go" viewBox="0 0 16 16">
                  <path d="M6 3.5 10.5 8 6 12.5" />
                </svg>
                <svg className="lg-tick" viewBox="0 0 16 16">
                  <path d="M2.8 8.6 6.3 12 13.2 4.6" />
                </svg>
              </span>
              <span className="lg-w">
                <span className="lg-t">{w}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
