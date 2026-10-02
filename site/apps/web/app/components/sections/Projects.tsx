import { CHAPTER_WORDS, IDENTITY, MAPS, PROJECT_WORDS, PROJECTS, isWide } from "@portfolio/content";
import { useEffect, useRef, type MouseEvent } from "react";
import { Link, NavigationType, useLocation, useNavigate, useNavigationType } from "react-router";
import { openCard, takeOpenedCard, type FocusCardState } from "../../lib/cardFly.client";
import { startCardLean } from "../../lib/cardLean.client";
import { startChapters, type Chapters } from "../../lib/chapters.client";
import { useClientLayoutEffect } from "../../lib/useClientLayoutEffect";
import { ModuleMap } from "../ModuleMap";
import { ProjectArt } from "../ProjectArt";
import { Heading, SectionStep } from "./About";

const two = (v: number) => String(v).padStart(2, "0");

// Phase 6i, Projects B "Chapters" (owner's pick, 6 Dec; the snapshot's design/demo/src/extras.js). One set of markup,
// two views (styles/chapters.css):
// - Pinned layout (wide screen, mouse, normal motion) where a chapter fits the screen: the stage holds the screen and
//   each project is a chapter, with its diagram panel played by the scroll and a huge outlined word behind
//   (lib/chapters.client.ts).
// - Everywhere else (phones, touch, reduced motion, no JavaScript, a short window): the cards, two to a row on a wide
//   screen with the third (NoteBase, `wide`) across the row, and one column on a phone, each with a large number.
// Every card is the real link, with `data-cursor="view"` for the custom cursor (phase 6j).
export function Projects() {
  const section = useRef<HTMLElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const chapters = useRef<Chapters | null>(null);
  const navigate = useNavigate();
  const arrival = useLocation().state as FocusCardState | null;
  const navType = useNavigationType();

  // the chapters: measured and drawn before the first paint
  useClientLayoutEffect(() => {
    if (!section.current) return;
    const c = startChapters(section.current);
    chapters.current = c;
    return () => {
      c.stop();
      chapters.current = null;
    };
  }, []);

  // M9: cards lean with scroll speed (High tier, pinned layout, no reduced motion).
  useEffect(() => {
    const pics = Array.from(cards.current?.querySelectorAll<HTMLElement>(".card-pic") ?? []);
    return startCardLean(pics);
  }, []);

  // Back from a project page: focus the card that was opened (the demo's closeOverlay() did), without scrolling.
  useEffect(() => {
    const opened = takeOpenedCard();
    const slug = arrival?.focusCard ?? (navType === NavigationType.Pop ? opened : null);
    if (!slug) return;
    cards.current?.querySelector<HTMLElement>(`a[data-slug="${CSS.escape(slug)}"]`)?.focus({ preventScroll: true });
    // on arrival only: a later state change on this page is not a return
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // M11: a plain click flies the picture to full screen, then navigates (from the diagram panel in the chapters).
  // Modifier keys and middle clicks keep normal link behaviour (new tab, new window, download).
  const onClick = (e: MouseEvent<HTMLAnchorElement>, slug: string) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const card = e.currentTarget;
    openCard(card, slug, (to, opts) => navigate(to, opts), chapters.current?.flyFrom(card));
  };

  const n = PROJECTS.length;
  return (
    <section className="work" id="projects" ref={section}>
      <div className="sec-pad">
        <div className="work-head">
          <div>
            <SectionStep id="projects" />
            <Heading lines={[IDENTITY.work.heading]} />
          </div>
          <p className="fade wait">{IDENTITY.work.intro}</p>
        </div>
        <div className="cards" id="cards" ref={cards}>
          <div className="pj-stage">
            <div className="pj-words" aria-hidden="true">
              {PROJECTS.map((p) => (
                <span key={p.slug}>{CHAPTER_WORDS[p.slug] ?? p.short}</span>
              ))}
            </div>
            <div className="pj-left">
              <div className="pj-list">
                {PROJECTS.map((p, i) => (
                  <Link
                    className={`card fade wait${isWide(p) ? " wide" : ""}`}
                    to={`/work/${p.slug}`}
                    data-slug={p.slug}
                    data-cursor="view"
                    prefetch="intent"
                    onClick={(e) => onClick(e, p.slug)}
                    key={p.slug}
                  >
                    <div className="card-pic">
                      <ProjectArt kind={p.art} title={p.title} />
                      <span className="ph-note">{IDENTITY.work.placeholderNote}</span>
                    </div>
                    <div className="card-tags">
                      <span className="card-tech">{p.tags}</span>
                      <span className="card-no" aria-hidden="true">
                        <b>{two(i + 1)}</b>
                        <i> / {two(n)}</i>
                      </span>
                    </div>
                    <h3 className="card-title">{p.short}</h3>
                    <p className="card-what">{p.what}</p>
                    <span className="card-chips" aria-hidden="true">
                      {p.tags.split(" · ").map((t) => (
                        <span className="chip" key={t}>
                          {t}
                        </span>
                      ))}
                    </span>
                    <span className="card-cue">
                      {PROJECT_WORDS.viewProject} <span className="dot"></span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            {/* the diagram panels play their own draw-in (lib/chapters.client.ts), not the page's entrance observer; they are
                decoration here (the real map, named, is on the project page) */}
            <div className="pj-maps" data-own-entrance="" aria-hidden="true">
              {PROJECTS.map((p) => {
                const map = MAPS[p.slug];
                return (
                  <div className="pj-map" key={p.slug}>
                    {map ? <ModuleMap map={map} dark play /> : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="work-gap"></div>
    </section>
  );
}
