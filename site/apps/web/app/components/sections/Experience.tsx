import { IDENTITY, STORIES } from "@portfolio/content";
import { useRef } from "react";
import { startDeck } from "../../lib/deck.client";
import { useClientLayoutEffect } from "../../lib/useClientLayoutEffect";
import { Heading, SectionStep } from "./About";

const two = (i: number) => String(i + 1).padStart(2, "0");

// Experience, direction A "Deck" (owner's pick, 6 Dec; lib/deck.client.ts, lib/deck.ts, styles/experience.css).
// Without JS the stories are plain readable articles in a list. With it: where the section holds the screen (wide
// screen, mouse, normal motion) the stories are a pile of sheets; the one in front is read while the scroll builds its
// picture, then it files itself into its slot (top right) and the next comes forward. Phones and touch: each sheet
// slides up over the one before. Reduced motion (or a window too short for the sheets): the sheets in a column, every
// picture complete and still.
// Each story also holds its tag (number and short name), a screen for its picture (empty here: the script draws into
// it; its size comes from the CSS, so nothing shifts) and a veil; all three are hidden from screen readers, so the words
// read are the approved ones. Every story stays in the accessibility tree (a sheet that is not shown is only
// transparent). The slots are buttons, as the old track's gates were: each one scrolls to its story, so keyboard and
// screen reader users can reach all five; the story a press reaches is announced once. The token (M8) lands in the
// first slot as the section comes up.
export function Experience() {
  const section = useRef<HTMLElement>(null);
  // a layout effect, so a reload or return at depth never paints one frame of the unplayed deck
  useClientLayoutEffect(() => (section.current ? startDeck(section.current) : undefined), []);
  return (
    <section className="exp" id="experience" ref={section}>
      <div className="exp-sticky">
        <div className="exp-head">
          <SectionStep id="experience" />
          <Heading lines={[IDENTITY.experience.heading]} />
          <p className="exp-role">{IDENTITY.experience.role}</p>
        </div>
        <ol className="xp-slots" aria-label={IDENTITY.experience.gatesLabel}>
          {STORIES.map((s, i) => (
            <li key={s.gate}>
              <button type="button" className="xp-slot" aria-controls={`story-${i}`}>
                <b aria-hidden="true">{two(i)}</b>
                <span>{s.gate}</span>
                <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                  <path d="M2.8 8.6 6.3 12 13.2 4.6" />
                </svg>
              </button>
            </li>
          ))}
        </ol>
        <i className="xp-token" aria-hidden="true"></i>
        <div className="stories" id="stories">
          {STORIES.map((s, i) => (
            <article className="story" id={`story-${i}`} key={s.gate}>
              <h3>{s.title}</h3>
              <div className="story-panel">
                <p>{s.text}</p>
                <ul className="chips">
                  {s.chips.map((c) => (
                    <li className="chip" key={c}>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              <span className="xp-tag" aria-hidden="true">
                <b>{two(i)}</b>
                <i></i>
                <span>{s.gate}</span>
              </span>
              <div className="xp-screen" aria-hidden="true"></div>
              <i className="xp-veil" aria-hidden="true"></i>
            </article>
          ))}
        </div>
        {/* filled only after a slot press (lib/deck.client.ts), so scrolling through the stories stays quiet */}
        <p className="vh exp-live" aria-live="polite"></p>
      </div>
    </section>
  );
}
