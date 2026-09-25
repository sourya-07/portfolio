import { IDENTITY, MAPS, PROJECT_WORDS, projectBySlug } from "@portfolio/content";
import { useEffect, useRef, type MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ModuleMap } from "../components/ModuleMap";
import { NotFound } from "../components/NotFound";
import { ProjectArt } from "../components/ProjectArt";
import { FLY_EASE, landFly, leaveVeil, PAGE_FADE_MS, type CardState, type FocusCardState } from "../lib/cardFly.client";
import { isLandingEntry } from "../lib/env.client";
import { startFlowMaps } from "../lib/moduleMap.client";
import { notFoundMeta, projectMeta } from "../lib/seo";
import { useClientLayoutEffect } from "../lib/useClientLayoutEffect";
import type { Route } from "./+types/work";

// phase 9b: title, description, canonical link and share tags (lib/seo.ts); an unknown slug is a not-found page
export function meta({ params }: Route.MetaArgs) {
  const p = projectBySlug(params.slug);
  return p ? projectMeta(p) : notFoundMeta();
}

// A real page laid out like the demo's project overlay: no site header, a fixed "Back" pill top left, the title as h1. No 3D code and no loader here: the home route owns the scene.
// M11 arrival (lib/cardFly.client.ts): after a card's fly the page fades in over it (0.45 s, like the demo's
// overlay); a direct landing shows the same page at once. After a client-side arrival focus goes to "Back"
// (the demo focused #backBtn). "Back" returns the way the demo closed its overlay: to the exact spot with
// navigate(-1) when we came from the home page, else to "/#projects"; the home page then focuses the card.
// Escape does the same. Leaving, the page fades out over home (leaveVeil), as the demo's overlay did.
export default function Work({ params }: Route.ComponentProps) {
  const p = projectBySlug(params.slug);
  const main = useRef<HTMLElement>(null);
  const back = useRef<HTMLAnchorElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const key = location.key;
  const fromHome = (location.state as Partial<CardState> | null)?.fromHome === true;

  // before the first paint, so the page never shows for a frame above the fly at full strength
  useClientLayoutEffect(() => {
    if (landFly()) main.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: PAGE_FADE_MS, easing: FLY_EASE });
  }, [key]);

  // leaving (Back pill, browser Back, Escape): a copy of the page fades out over home, like the demo's overlay
  useClientLayoutEffect(() => {
    const node = main.current;
    return () => leaveVeil(node);
  }, []);

  // Escape closes the page like the demo (app.js keydown): back to the exact spot, or to /#projects
  const slug = p?.slug;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
      if (fromHome) void navigate(-1);
      else void navigate("/#projects", { state: { focusCard: slug } satisfies FocusCardState });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [fromHome, navigate, slug]);

  // phase 6i: "How it's built" draws in when scrolled to, then its dots travel (lib/moduleMap.client.ts)
  useEffect(() => (main.current ? startFlowMaps(main.current) : undefined), [slug]);

  useEffect(() => {
    // a direct landing (or reload) keeps focus at the document start, so it looks exactly as the HTML
    if (!isLandingEntry(key)) back.current?.focus({ preventScroll: true });
  }, [key]);

  const onBack = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!fromHome || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    void navigate(-1);
  };

  if (!p) return <NotFound />;
  const map = MAPS[p.slug];
  const focus: FocusCardState = { focusCard: p.slug };
  return (
    <main id="main" tabIndex={-1} className="work-page" ref={main}>
      <div className="overlay-in">
        {/* phase 6g idea 7: the Esc key, which also closes the page, shown where there is a keyboard (fine pointer) */}
        <Link className="pill pill-ink back" to="/#projects" state={focus} onClick={onBack} ref={back} aria-keyshortcuts="Escape">
          <span className="arr" aria-hidden="true"></span>
          Back
          <kbd className="key" aria-hidden="true">
            Esc
          </kbd>
        </Link>
        <h1 className="h-xl">{p.title}</h1>
        <div className="pp-grid">
          <div>
            <div className="pp-block">
              <h2>What it is</h2>
              <p>{p.what}</p>
            </div>
            <div className="pp-block">
              <h2>What I built</h2>
              <ul>
                {p.built.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
            <div className="pp-block">
              <h2>Stack</h2>
              <p>{p.stack}</p>
            </div>
            {p.links.length ? (
              <div className="pp-links">
                {p.links.map(([t, u]) => (
                  <a className="pill pill-ink" href={u} target="_blank" rel="noopener noreferrer" key={u}>
                    {t} <span className="dot"></span>
                  </a>
                ))}
              </div>
            ) : null}
            {/* phase 6i: a private project shows a line instead of links */}
            {p.note ? <p className="pp-note">{p.note}</p> : null}
          </div>
          <div className="pp-pic">
            <ProjectArt kind={p.art} title={p.title} />
            <span className="ph-note">{IDENTITY.work.placeholderNote}</span>
          </div>
        </div>
        {/* phase 6i: "How it's built" on every project page, and a module list under it where a project has one (none since ELOKA left the projects, 6 Dec) */}
        {map ? (
          <section className="pp-wide pp-how" aria-labelledby="ppHow">
            <h2 className="pp-h" id="ppHow">
              {PROJECT_WORDS.howBuilt}
            </h2>
            <ModuleMap map={map} note label={`${p.title}: ${PROJECT_WORDS.howBuilt.toLowerCase()}`} />
          </section>
        ) : null}
        {p.modules?.length ? (
          <section className="pp-wide" aria-labelledby="ppMods">
            <h2 className="pp-h" id="ppMods">
              {PROJECT_WORDS.modules(p.modules.length)}
            </h2>
            <ol className="pp-mods">
              {p.modules.map(([name, line]) => (
                <li key={name}>
                  <b>{name}</b>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </main>
  );
}
