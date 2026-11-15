import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import Home from "./home";

const css = (name: string) => readFileSync(new URL(`../styles/${name}`, import.meta.url), "utf8");

it("renders the hero statement and every menu target", () => {
  const html = renderToString(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
  expect(html).toContain("Sourya builds AI, backend systems and automation.");
  for (const id of ["hello", "about", "areas", "experience", "projects", "skills", "run", "contact"]) {
    expect(html).toContain(`id="${id}"`);
  }
  expect(html).toContain('id="heroWindow"');
  expect(html).toContain('id="stage"');
});

it("renders the 6g pieces in the built HTML: step numbers, rail, job log, markers, the copy pill's plain link", () => {
  const html = renderToString(
    <MemoryRouter>
      <Home />
    </MemoryRouter>,
  );
  const nums = [...html.matchAll(/<p class="step-no[^"]*" aria-hidden="true"><b>(\d\d)<\/b> \/ <!-- -->08<\/p>/g)].map((m) => m[1]);
  expect(nums).toEqual(["01", "02", "03", "04", "05", "06", "07", "08"]);
  expect(html).toContain('<div class="rail" id="rail" aria-hidden="true">');
  expect(html).toMatch(/<ol class="run-log" id="runLog" aria-label="Gates">/);
  expect([...html.matchAll(/<mark class="mk">([^<]+)<\/mark>/g)].map((m) => m[1])).toEqual([
    "full-stack products",
    "retrieval and LLM-backed tools",
    "keep running with nobody watching",
  ]);
  expect(html).toContain('<a class="pill pill-copy" id="emailPill" href="mailto:souryagupta2005@gmail.com">');
  expect(html).not.toContain('role="button"'); // a plain link until the page is interactive
  expect(html).toContain('<ul class="areas-index fade wait" id="areasIndex">');
  expect(html).not.toContain("areas-bar");
});

it("renders the header and the footer line", () => {
  const header = renderToString(<Header />);
  expect(header).toContain('id="menuBtn"');
  expect(header).toContain('aria-expanded="false"');
  expect(header).toContain("Let&#x27;s talk");
  const footer = renderToString(<Footer />);
  expect(footer).toContain("© 2026 Sourya. Built with Node.js, TypeScript, three.js and Postgres.");
  expect(footer).toContain('<span class="foot-time" id="footTime"></span>'); // the time is written in the browser only
});

it("hides the loader without JavaScript and under reduced motion or noload", () => {
  expect(css("loader.css")).toMatch(/html:not\(\.js\) #loader, html\.rm #loader, html\.noload #loader \{ display: none; \}/);
});

it("hides entrances only under html.js:not(.rm)", () => {
  const s = css("sections.css");
  expect(s).toContain("html.js:not(.rm) .rise.wait > span");
  expect(s).toContain("html.js:not(.rm) .fade.wait");
  expect(s).not.toMatch(/^\.(rise|fade)\.wait/m);
});

it("ships the Mint look only", () => {
  const all = ["tokens", "base", "header", "sections", "run", "contact", "footer", "steps", "daylight", "loader", "project", "phone"]
    .map((n) => css(`${n}.css`))
    .join("\n");
  expect(all).not.toContain("data-look");
  expect(all).not.toContain("demoBar");
  expect(css("tokens.css")).toContain('--font: "Figtree", "Figtree Fallback", system-ui, sans-serif;');
});
