import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import * as c from "@portfolio/content";

const client = fileURLToPath(new URL("../build/client/", import.meta.url));
const read = (f: string) => readFileSync(join(client, f), "utf8");
const decode = (h: string) =>
  h.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}

describe("home page (build/client/index.html)", () => {
  // the About lede carries three <mark>s (phase 6g idea 5), and the run's lines one box per word (phase 9a):
  // compare the words without them
  const html = decode(read("index.html"))
    .replace(/<mark class="mk">|<\/mark>/g, "")
    .replace(/<span class="rw">([^<]*)<\/span>/g, "$1");
  // the tracker's lines and the live (sending / failure) words appear only after a send
  const contactStatic = { ...c.CONTACT, tracker: undefined, live: undefined };
  const expected = strings({
    identity: c.IDENTITY,
    stories: c.STORIES,
    areas: c.AREAS,
    // phase 6j: each skill is its own tile (the list) and text (the web's written-out group)
    skills: c.SKILLS.map(([k, v]) => [k, ...v.split(", ")]),
    edu: c.EDUCATION,
    certs: c.CERTIFICATES,
    along: c.ALONG_THE_WAY,
    run: c.RUN,
    contact: contactStatic,
    trackerStatic: [c.CONTACT.tracker.title, c.CONTACT.tracker.steps],
    cards: c.PROJECTS.map((p) => [p.tags, p.short, p.what]),
    // phase 6i: the chapters' outlined words, "View project" and the diagram panels
    chapters: [c.CHAPTER_WORDS, c.PROJECT_WORDS.viewProject, c.MAPS],
  });

  it("contains every content string", () => {
    expect(expected.length).toBeGreaterThan(100);
    for (const s of expected) expect(html, s).toContain(s);
  });

  it("links the three project pages", () => {
    for (const p of c.PROJECTS) expect(html).toContain(`href="/work/${p.slug}"`);
  });
});

const THREE_MARK = /THREE\.WebGLRenderer/; // console strings that survive minification of three.js
/** An external import of three (or a three/... subpath): `from "three"`, `import "three"`, `import("three")`, `require("three")`. */
const THREE_IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']three(?:\/[^"']*)?["']/;
const jsLinks = (html: string) => [...new Set([...html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]!))];
const gz = (f: string) => gzipSync(readFileSync(join(client, f))).length;
const KB = 1024;

describe("3D stage (phase 4c)", () => {
  const html = read("index.html");
  const assets = readdirSync(join(client, "assets")).filter((f) => f.endsWith(".js"));
  const threeChunks = assets.filter((f) => THREE_MARK.test(readFileSync(join(client, "assets", f), "utf8")));

  it("the built home page starts in the Still state: no canvas, no 3D classes", () => {
    expect(html).not.toContain("<canvas");
    expect(html).toMatch(/<body>/);
    expect(html).not.toMatch(/<html[^>]*class=/);
  });

  it("three.js is in one lazily loaded chunk, never in the JS the page loads up front", () => {
    expect(threeChunks).toHaveLength(1);
    const upFront = jsLinks(html);
    expect(upFront.length).toBeGreaterThan(0);
    for (const f of upFront) expect(readFileSync(join(client, f), "utf8"), f).not.toMatch(THREE_MARK);
    expect(upFront.some((f) => f.endsWith(threeChunks[0]!))).toBe(false);
  });

  it("the server build has no three.js, bundled or imported", () => {
    const server = fileURLToPath(new URL("../build/server/", import.meta.url));
    if (!existsSync(server)) return;
    const files = readdirSync(server, { recursive: true, encoding: "utf8" }).filter((f) => /\.[cm]?js$/.test(f));
    for (const f of files) {
      const code = readFileSync(join(server, f), "utf8");
      expect(code, f).not.toMatch(THREE_MARK);
      expect(code, f).not.toMatch(THREE_IMPORT);
    }
  });

  it("stays within the budgets: up-front JS <= 250 KB gz, 3D chunk <= 350 KB gz", () => {
    const upFront = jsLinks(html).reduce((sum, f) => sum + gz(f), 0);
    const three = gz(`assets/${threeChunks[0]!}`);
    console.info(`up-front JS ${(upFront / KB).toFixed(1)} KB gz; 3D chunk ${(three / KB).toFixed(1)} KB gz`);
    expect(upFront).toBeLessThanOrEqual(250 * KB);
    expect(three).toBeLessThanOrEqual(350 * KB);
  });

  // phase 9a: text never waits for 3D. Opening the first WebGL context in <head> held the first paint by about 30-50 ms
  // on a laptop; the head script now opens its test context only where a scroll position is restored (a reload,
  // back/forward) or a #hash places the page, the cases the glass flag is set early for (phase 6h). The built script
  // is run here against stand-ins for the browser.
  describe("phase 9a: the head script's glass flag", () => {
    type Run = { nav?: string | null; hash?: string; search?: string; gl2?: boolean; opens?: boolean; saveData?: boolean };
    const flags = (f: string) => {
      const head = read(f).split("</head>")[0]!;
      const body = [...head.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]!).find((b) => b.includes("data-glass"));
      expect(body, f).toBeDefined();
      return (r: Run) => {
        const attrs: Record<string, string> = {};
        const classes = new Set<string>();
        let contexts = 0;
        const document = {
          documentElement: {
            classList: { add: (...c: string[]) => c.forEach((x) => classes.add(x)), contains: (c: string) => classes.has(c) },
            setAttribute: (k: string, v: string) => (attrs[k] = v),
            getAttribute: (k: string) => attrs[k] ?? (k === "data-look" ? "mint" : null),
          },
          // the theme part of the script (phase 6k) puts its own theme-color meta first in <head>
          head: { firstChild: null, insertBefore: () => undefined },
          createElement: () => ({
            setAttribute: () => undefined,
            getContext: () => {
              contexts++;
              return r.opens === false ? null : { getExtension: () => ({ loseContext() {} }) };
            },
          }),
        };
        const performance = { getEntriesByType: () => (r.nav === null ? [] : [{ type: r.nav ?? "navigate" }]) };
        runInNewContext(body!, {
          document,
          location: { search: r.search ?? "", hash: r.hash ?? "" },
          navigator: { connection: r.saveData ? { saveData: true } : undefined },
          matchMedia: () => ({ matches: false }),
          history: {},
          performance,
          ...(r.gl2 === false ? {} : { WebGL2RenderingContext: function WebGL2RenderingContext() {} }),
        });
        return { glass: attrs["data-glass"] ?? null, contexts };
      };
    };
    for (const f of ["index.html", "work/social/index.html", "404.html"]) {
      it(`${f}: a visit from the top only looks WebGL2 up (no context before the first paint)`, () => {
        const run = flags(f);
        expect(run({})).toEqual({ glass: "on", contexts: 0 });
        expect(run({ opens: false })).toEqual({ glass: "on", contexts: 0 }); // the mount's dropGlass() takes it back
        expect(run({ gl2: false })).toEqual({ glass: null, contexts: 0 });
        expect(run({ saveData: true })).toEqual({ glass: null, contexts: 0 });
        expect(run({ search: "?tier=still" })).toEqual({ glass: null, contexts: 0 });
        expect(run({ search: "?tier=medium", gl2: false })).toEqual({ glass: "on", contexts: 0 });
      });
      it(`${f}: where a scroll position is restored or a #hash places the page, a context must really open (as before)`, () => {
        const run = flags(f);
        for (const r of [{ nav: "reload" }, { nav: "back_forward" }, { nav: null }, { hash: "#contact" }]) {
          expect(run(r), JSON.stringify(r)).toEqual({ glass: "on", contexts: 1 });
          expect(run({ ...r, opens: false }), JSON.stringify(r)).toEqual({ glass: null, contexts: 1 });
        }
      });
    }
  });

  // phase 9a: the run's lines spread with one transform per word; an animated word-spacing laid them out again every
  // frame and shifted the layout (CLS 0.13 over a phone scroll, over the 0.05 budget)
  it("phase 9a: the run's lines are one box per word in the HTML, and no style animates word-spacing", () => {
    // each line whole for screen readers, the word boxes hidden from them
    expect(decode(read("index.html"))).toMatch(/<p class="run-lines" id="runLines"><span><span class="vh">[^<]+<\/span><span aria-hidden="true"><span class="rw">/);
    const css = readdirSync(join(client, "assets")).filter((f) => f.endsWith(".css"));
    for (const f of css) expect(readFileSync(join(client, "assets", f), "utf8"), f).not.toMatch(/word-spacing/);
  });

  // fix 9e: without JavaScript the run is one screen with the ring-and-avatar still behind the lines, not 620vh of empty dark
  it("fix 9e: the run carries one lazy no-JavaScript still, theme by prefers-color-scheme, files present, hidden with JS", () => {
    const html = read("index.html");
    const pic = html.match(/<picture class="nojs-pic" aria-hidden="true">([\s\S]*?)<\/picture>/);
    expect(pic, "nojs picture").not.toBeNull();
    expect(html.indexOf('class="nojs-pic"')).toBeGreaterThan(html.indexOf('id="stage"'));
    expect(html.indexOf('class="nojs-pic"')).toBeLessThan(html.indexOf('id="laptopWrap"'));
    const body = pic![1]!;
    expect(body).toContain('media="(prefers-color-scheme: dark) and (max-width: 700px)"');
    expect(body).toMatch(/<img [^>]*loading="lazy"/);
    expect(body).toMatch(/<img [^>]*alt=""/);
    expect(body).not.toMatch(/style=/);
    const files = [...body.matchAll(/(?:srcSet|srcset|src)="(\/stills\/[^"]+)"/g)].map((m) => m[1]!);
    expect(files.length).toBe(13);
    for (const f of files) expect(existsSync(join(client, f.slice(1))), f).toBe(true);
    const css = readdirSync(join(client, "assets")).filter((f) => f.endsWith(".css")).map((f) => readFileSync(join(client, "assets", f), "utf8")).join("");
    expect(css).toMatch(/\.nojs-pic\{display:none\}/);
    expect(css).toMatch(/html:not\(\.js\) \.run\{height:auto\}/);
  });
});

describe("project pages", () => {
  for (const p of c.PROJECTS) {
    it(`/work/${p.slug} has its title, text, stack and links`, () => {
      const html = decode(read(`work/${p.slug}/index.html`));
      for (const s of [p.title, p.what, p.stack, ...p.built, ...p.links.map((l) => l[1])]) expect(html, s).toContain(s);
      expect(html).toContain("Skip to content");
    });
    // phase 6i: every page has its map under "How it's built"; a project with modules or a note also shows them (none now)
    it(`/work/${p.slug} has its module map${p.modules ? ", its module list" : ""}${p.note ? " and its note" : ""}`, () => {
      const html = decode(read(`work/${p.slug}/index.html`));
      const map = c.MAPS[p.slug]!;
      for (const s of [c.PROJECT_WORDS.howBuilt, c.MAP_NOTE, ...map.nodes.flat().filter(Boolean)]) expect(html, s).toContain(s);
      for (const [name, line] of p.modules ?? []) expect(html, name).toContain(`<li><b>${name}</b><span>${line}</span></li>`);
      if (p.modules) expect(html).toContain(c.PROJECT_WORDS.modules(p.modules.length));
      if (p.note) expect(html).toContain(p.note);
      if (!p.links.length) expect(html).not.toContain("pp-links");
    });
    it(`/work/${p.slug} loads no scene or loader code`, () => {
      const html = read(`work/${p.slug}/index.html`);
      expect(html).not.toContain('id="loader"');
      const chunks = [...html.matchAll(/(?:href|src)="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]!);
      for (const f of chunks) expect(readFileSync(join(client, f), "utf8")).not.toMatch(/from"three"|THREE\./);
      expect(html).not.toContain("mount.client");
    });
  }
});

describe("not found", () => {
  it("writes a 404 page and the SPA fallback", () => {
    expect(existsSync(join(client, "404/index.html"))).toBe(true);
    expect(decode(read("404/index.html"))).toContain("This page does not exist.");
    expect(existsSync(join(client, "__spa-fallback.html"))).toBe(true);
    expect(statSync(join(client, "404/index.html")).size).toBeGreaterThan(0);
    expect(readdirSync(client).length).toBeGreaterThan(0);
  });
});

describe("check hooks (brief 6e)", () => {
  // the capture scripts build with VITE_PROBE=1; the real build must not carry window.__stage or the probe
  it.skipIf(process.env.VITE_PROBE)("the default build has no __stage hook and no avatar probe", () => {
    const js = readdirSync(join(client, "assets")).filter((f) => f.endsWith(".js"));
    expect(js.length).toBeGreaterThan(0);
    for (const f of js) {
      const src = readFileSync(join(client, "assets", f), "utf8");
      expect(src, f).not.toContain("__stage");
      expect(src, f).not.toContain("avatar:null"); // the probe's empty result
    }
  });
});

describe("contact (phase 8)", () => {
  const js = readdirSync(join(client, "assets")).filter((f) => f.endsWith(".js"));

  // the dev server's API default must never ship: a visitor's own localhost is not our API. Skipped only when
  // VITE_API_URL itself is that address (host localhost, port 5181), as for the local e2e builds.
  const namesLocalApi = (() => {
    try {
      const u = new URL(process.env.VITE_API_URL ?? "");
      return u.hostname === "localhost" && u.port === "5181";
    } catch {
      return false;
    }
  })();
  it.skipIf(namesLocalApi)("the build has no localhost:5181 unless VITE_API_URL names it", () => {
    for (const f of js) expect(readFileSync(join(client, "assets", f), "utf8"), f).not.toContain("localhost:5181");
  });

  // the web imports only @portfolio/shared/limits: the schema library (zod) stays out of the page's up-front JS
  it("the up-front JS has no zod", () => {
    for (const f of jsLinks(read("index.html"))) {
      const src = readFileSync(join(client, f), "utf8");
      expect(src, f).not.toContain("ZodError");
      expect(src, f).not.toMatch(/\$Zod[A-Z]/);
    }
  });
});
