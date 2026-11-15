import { MAPS, PROJECTS } from "@portfolio/content";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import Work from "../../routes/work";
import type { Route } from "../../routes/+types/work";
import { Projects } from "./Projects";

const decode = (h: string) => h.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/<!-- -->/g, "");

it("renders the three projects as cards and chapters in the built HTML: numbers, line, chips, View project, panels", () => {
  const html = decode(renderToString(<MemoryRouter><Projects /></MemoryRouter>));
  expect(html).toContain("Three things I built end to end: a social platform, a food delivery app and an AI knowledge base.");
  const cards = [...html.matchAll(/<a class="card fade wait( wide)?" data-slug="([a-z]+)" data-cursor="view" href="\/work\/\2"/g)].map((m) => [m[2], !!m[1]]);
  // three cards: NoteBase, the third, spans the row (the approved three-project grid)
  expect(cards).toEqual([["social", false], ["food", false], ["notebase", true]]);
  expect([...html.matchAll(/<span class="card-no" aria-hidden="true"><b>(\d\d)<\/b><i> \/ 03<\/i><\/span>/g)].map((m) => m[1])).toEqual(["01", "02", "03"]);
  for (const p of PROJECTS) {
    expect(html).toContain(`<p class="card-what">${p.what}</p>`);
    expect(html).toContain(`<span class="card-tech">${p.tags}</span>`);
  }
  // each card's title is a heading under "Projects"
  expect(html.match(/<h3 class="card-title">[^<]+<\/h3>/g)).toHaveLength(3);
  expect(html.match(/<span class="card-cue">View project <span class="dot"><\/span><\/span>/g)).toHaveLength(3);
  // the outlined words, and one dark diagram panel per project (their own draw-in: not the page's entrance observer)
  expect(html).toContain('<div class="pj-words" aria-hidden="true"><span>Social</span><span>Delivery</span><span>NoteBase</span></div>');
  expect(html).toContain('<div class="pj-maps" data-own-entrance="" aria-hidden="true">');
  expect(html.match(/<figure class="mm mm-dark mm-play wait" data-shape="(hub|chain)">/g)).toHaveLength(3);
  expect(html).toContain('<figure class="mm mm-dark mm-play wait" data-shape="chain">');
  expect(html.match(/<i class="mm-tok" aria-hidden="true"><\/i>/g)).toHaveLength(3);
  expect(html).not.toMatch(/style="/); // no inline style attributes in the section
});

const page = (slug: string) =>
  decode(renderToString(<MemoryRouter initialEntries={[`/work/${slug}`]}><Work {...({ params: { slug } } as unknown as Route.ComponentProps)} /></MemoryRouter>));

it("every project page has its map under “How it’s built”, with the note; boxes in the core-first order", () => {
  for (const p of PROJECTS) {
    const html = page(p.slug);
    expect(html).toContain('<h2 class="pp-h" id="ppHow">How it’s built</h2>');
    expect(html).not.toContain("<h3"); // heading order: h1, then h2 (9b)
    expect(html).toContain('<main id="main" tabindex="-1"'); // the skip link target can take focus (9b)
    expect(html).toContain('<figcaption class="mm-note">How it’s built — a sketch, not a screenshot.</figcaption>');
    const titles = [...html.matchAll(/<div class="mm-node(?: mm-core)?" data-n="(\d)" role="listitem"><b>([^<]+)<\/b>/g)].map((m) => [Number(m[1]), m[2]] as const);
    expect(titles.map((t) => t[0])).toEqual(MAPS[p.slug]!.nodes.map((_, i) => i));
    expect(titles.map((t) => t[1])).toEqual(MAPS[p.slug]!.nodes.map((nd) => nd[0]));
    // read as a named list of boxes; the columns are layout only
    expect(html).toContain(`aria-label="${p.title}: how it’s built"`);
    expect(html).toContain('<div class="mm-grid" role="list">');
    expect(html.match(/<div class="mm-col" role="presentation">/g)).toHaveLength(2);
  }
});

it("there is no ELOKA project page; the others keep their links and have no module list or note", () => {
  expect(PROJECTS.map((p) => p.slug)).not.toContain("eloka");
  const social = page("social");
  expect(social).toContain('class="pp-links"');
  expect(social).not.toContain("pp-mods");
  expect(social).not.toContain("pp-note");
});
