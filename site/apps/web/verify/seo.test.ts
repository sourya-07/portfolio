import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { IDENTITY, PROJECT_SLUGS, PROJECTS } from "@portfolio/content";

// Phase 9b: search and share basics in the built files (after `npm run build`, which runs scripts/seo.mjs).
const client = fileURLToPath(new URL("../build/client/", import.meta.url));
const read = (f: string) => readFileSync(join(client, f), "utf8");
const decode = (h: string) =>
  h.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const head = (html: string) => html.slice(0, html.indexOf("</head>"));

/** Every <tag ...> in the head as an attribute map. */
function tags(html: string, tag: string): Record<string, string>[] {
  return [...head(html).matchAll(new RegExp(`<${tag}\\b([^>]*)>`, "g"))].map((m) =>
    Object.fromEntries([...m[1]!.matchAll(/([\w:-]+)="([^"]*)"/g)].map((a) => [a[1]!, decode(a[2]!)])),
  );
}
const metaContent = (html: string, key: "name" | "property", value: string) => tags(html, "meta").find((t) => t[key] === value)?.content;
const title = (html: string) => decode(/<title>([^<]*)<\/title>/.exec(head(html))?.[1] ?? "");
const canonical = (html: string) => tags(html, "link").find((t) => t.rel === "canonical")?.href;

/** Width and height from a PNG's IHDR chunk. */
function pngSize(file: string): [number, number] {
  const b = readFileSync(join(client, file));
  expect(b.subarray(1, 4).toString("latin1"), `${file} is a PNG`).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

const SITE = (process.env.VITE_SITE_URL ?? "").trim().replace(/\/+$/, "");
const pages = [
  { path: "/", file: "index.html", image: "home" },
  ...PROJECTS.map((p) => ({ path: `/work/${p.slug}`, file: `work/${p.slug}/index.html`, image: p.slug })),
];

describe("every page has search and share tags", () => {
  it.each(pages)("$path", ({ path, file, image }) => {
    const html = read(file);
    expect(title(html), "title").not.toBe("");
    expect(metaContent(html, "name", "description"), "description").toBeTruthy();
    expect(canonical(html), "canonical").toBe(`${SITE}${path}`);
    expect(metaContent(html, "property", "og:url")).toBe(`${SITE}${path}`);
    expect(metaContent(html, "property", "og:title")).toBe(title(html));
    expect(metaContent(html, "property", "og:description")).toBe(metaContent(html, "name", "description"));
    expect(metaContent(html, "property", "og:image")).toBe(`${SITE}/og/${image}.png`);
    expect(metaContent(html, "name", "twitter:card")).toBe("summary_large_image");
    expect(metaContent(html, "name", "twitter:image")).toBe(`${SITE}/og/${image}.png`);
    expect(metaContent(html, "name", "robots")).toBeUndefined();
    expect(metaContent(html, "name", "theme-color")).toBe("#f2f4ef");
    // one of each: the root meta must not add a second title or description
    expect(head(html).match(/<title>/g)).toHaveLength(1);
    expect(tags(html, "meta").filter((t) => t.name === "description")).toHaveLength(1);
  });

  it("uses the content words", () => {
    const home = read("index.html");
    expect(metaContent(home, "name", "description")).toBe(IDENTITY.hero.sub);
    for (const p of PROJECTS) {
      const html = read(`work/${p.slug}/index.html`);
      expect(title(html)).toBe(`${p.title} | ${IDENTITY.name}`);
      expect(metaContent(html, "name", "description")).toBe(p.what);
    }
  });
});

describe("JSON-LD Person on the home page", () => {
  const blocks = [...read("index.html").matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]!);

  it("is one data block with the name, job title and public profile links, and no email", () => {
    expect(blocks).toHaveLength(1);
    const ld = JSON.parse(blocks[0]!) as Record<string, unknown>;
    expect(ld).toMatchObject({ "@context": "https://schema.org", "@type": "Person", name: IDENTITY.name, jobTitle: "AI Automation Intern" });
    expect(ld.sameAs).toEqual(Object.values(IDENTITY.links));
    expect(blocks[0]).not.toContain(IDENTITY.email);
  });

  it("is only on the home page", () => {
    for (const p of PROJECT_SLUGS) expect(read(`work/${p}/index.html`)).not.toContain("application/ld+json");
  });
});

describe("the not-found page", () => {
  const html = read("404/index.html");
  it("is noindex, with no canonical link", () => {
    expect(metaContent(html, "name", "robots")).toBe("noindex");
    expect(canonical(html)).toBeUndefined();
    expect(title(html)).toBe(`Page not found | ${IDENTITY.name}`);
  });
});

describe("sitemap.xml and robots.txt", () => {
  it("the sitemap lists every page and nothing else", () => {
    const xml = read("sitemap.xml");
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual(pages.map((p) => `${SITE}${p.path}`));
    expect(xml).not.toContain("404");
  });

  it("robots.txt allows crawling and names the sitemap when the site URL is set", () => {
    const txt = read("robots.txt");
    expect(txt).toMatch(/^User-agent: \*$/m);
    expect(txt).not.toMatch(/^Disallow: \/$/m);
    if (SITE) expect(txt).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    else expect(txt).not.toContain("Sitemap:");
  });
});

describe("icons and share pictures", () => {
  it("links the favicon set from every page", () => {
    for (const { file } of pages) {
      const links = tags(read(file), "link");
      expect(links.find((l) => l.rel === "icon" && l.type === "image/svg+xml")?.href).toBe("/favicon.svg");
      expect(links.find((l) => l.rel === "icon" && l.sizes === "32x32")?.href).toBe("/favicon-32.png");
      expect(links.find((l) => l.rel === "apple-touch-icon")?.href).toBe("/apple-touch-icon.png");
      expect(links.find((l) => l.rel === "manifest")?.href).toBe("/site.webmanifest");
    }
  });

  it("has the icon files at their sizes", () => {
    expect(read("favicon.svg")).toContain("<svg");
    expect(existsSync(join(client, "favicon.ico"))).toBe(true);
    expect(pngSize("favicon-32.png")).toEqual([32, 32]);
    expect(pngSize("apple-touch-icon.png")).toEqual([180, 180]);
    const manifest = JSON.parse(read("site.webmanifest")) as { icons: { src: string; sizes: string }[] };
    for (const i of manifest.icons) {
      const n = Number(i.sizes.split("x")[0]);
      expect(pngSize(i.src.slice(1))).toEqual([n, n]);
    }
  });

  it("has a 1200×630 share picture for every page", () => {
    for (const { image } of pages) expect(pngSize(`og/${image}.png`)).toEqual([1200, 630]);
  });
});
