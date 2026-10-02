import { IDENTITY, STEP_TOTAL, stepOf } from "@portfolio/content";
import { useEffect, useRef } from "react";
import { startScrollHint } from "../../lib/scrollHint.client";
import { HeroCount } from "../HeroCount";
import { StepNo } from "../StepNo";

// The hero. Its bottom line carries the step number "01 / 08" and the scroll hint (phase 6g ideas 3 and 7), and the
// visitor count and like button (phase 6j, components/HeroCount.tsx).
export function Hero() {
  const hint = useRef<HTMLElement>(null);
  useEffect(() => (hint.current ? startScrollHint(hint.current) : undefined), []);
  return (
    <section className="hero" id="hello">
      <div className="hero-text">
        <h1>{IDENTITY.hero.h1}</h1>
        <p className="hero-sub">{IDENTITY.hero.sub}</p>
      </div>
      <div className="hero-window" id="heroWindow"></div>
      <div className="hero-foot">
        <div className="hero-cue">
          <StepNo n={stepOf("hello")} total={STEP_TOTAL} />
          <span className="cue-text">{IDENTITY.hero.scrollHint}</span>
          <i className="scroll-hint" id="scrollHint" aria-hidden="true"></i>
        </div>
        <HeroCount />
        <a className="pill pill-soft" href="#projects">
          {IDENTITY.hero.seeWork}
        </a>
      </div>
    </section>
  );
}
