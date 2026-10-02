import { ALONG_THE_WAY, CERTIFICATES, EDUCATION, IDENTITY, SKILLS, SKILLS_WEB } from "@portfolio/content";
import { Fragment, useRef } from "react";
import { startSkills } from "../../lib/skills.client";
import { skillItems } from "../../lib/skillsWeb";
import { useClientLayoutEffect } from "../../lib/useClientLayoutEffect";
import { Heading, SectionStep } from "./About";

// Skills and study (phase 6j: the demo's Skills B "Web", final-picks snapshot src/extras.js `skillsView`).
// Pinned layout (wide screen, mouse, normal motion): the section holds the screen and shows a web on a soft mint panel,
// SOURYA in the middle, a hub per group, a node per skill; the scroll moves the view hub to hub and the group it rests
// on is written out on the left. The study block follows below, three across. The hubs and skills are built in the
// browser (lib/skills.client.ts); the CSS already lays out the held screen before that, so a reload at depth lands right.
// Phones, touch, reduced motion, a window too short or narrow for the web, and no JavaScript: the A-style list, the
// groups on a line with a job token riding down it (with JavaScript) and each skill a small tile.
// The study block comes after the skills in the page, so the keyboard meets them in the order they are seen; in the
// list view it is still drawn first (CSS order), as in the demo.
export function Skills() {
  const section = useRef<HTMLElement>(null);
  // a layout effect, so the held screen's height and the lit group are set before the first paint
  useClientLayoutEffect(() => (section.current ? startSkills(section.current) : undefined), []);
  return (
    <section className="skills" id="skills" ref={section}>
      <div className="sec-pad">
        <SectionStep id="skills" />
        <Heading lines={IDENTITY.skillsHeading} />
        <div className="skills-grid">
          <div className="web-tall">
            <div className="web-stage">
              <div className="web-side">
                {/* the rows play their own entrance (one after another, 70 ms apart): lib/skills.client.ts */}
                <dl className="skill-rows" id="skillRows" data-own-entrance="">
                  {SKILLS.map(([k, v]) => {
                    const items = skillItems(v);
                    return (
                      <div className="skill-row fade wait" key={k}>
                        <dt>{k}</dt>
                        <dd>
                          {items.map((t, i) => (
                            <Fragment key={t}>
                              <span className="sk-item">
                                <span>{t}</span>
                              </span>
                              {i < items.length - 1 && <span className="sk-sep">, </span>}
                            </Fragment>
                          ))}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
              <div className="web" id="skWeb">
                <div className="web-world">
                  <svg className="web-lines" aria-hidden="true"></svg>
                </div>
                {/* what the pointer is on, for the eyes only: a focused hub or skill already says the same words */}
                <p className="web-read" id="webRead" aria-hidden="true"></p>
                <span className="vh" id="webKeys">
                  {SKILLS_WEB.keys}
                </span>
              </div>
            </div>
          </div>
          <div className="study fade wait" id="study">
            <div>
              <h3>{EDUCATION.heading}</h3>
              <p>{EDUCATION.text}</p>
            </div>
            <div>
              <h3>{CERTIFICATES.heading}</h3>
              <ul>
                {CERTIFICATES.items.map((c) => (
                  <li key={c.href}>
                    <a href={c.href} target="_blank" rel="noopener noreferrer">
                      {c.title}
                    </a>
                    , {c.issuer}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>{ALONG_THE_WAY.heading}</h3>
              <ul>
                {ALONG_THE_WAY.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="sk-rail" aria-hidden="true">
            <i></i>
            <b></b>
          </div>
        </div>
      </div>
    </section>
  );
}
