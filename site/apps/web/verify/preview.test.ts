import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { preview, type PreviewServer } from "vite";
import { PROJECT_SLUGS, PROJECTS } from "@portfolio/content";

// `vite preview` must hand a direct load of /work/<slug> the project's own prerendered file, like the host does
// (vite.config.ts previewTrailingSlash). Without it, its SPA fallback served the home index.html there and the page
// hydrated as home with the loader stuck at "000". Runs against the built files (after `npm run build`).
const root = fileURLToPath(new URL("..", import.meta.url));
let server: PreviewServer;
let base = "";

beforeAll(async () => {
  // port 0: the system picks a free one, so this never collides with a preview someone else is running
  server = await preview({ root, logLevel: "silent", preview: { port: 0, strictPort: false, open: false } });
  base = server.resolvedUrls!.local[0]!.replace(/\/$/, "");
});
afterAll(async () => {
  await server?.close();
});

const titleOf = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "";

describe("vite preview serves each project page at its own address", () => {
  it.each(PROJECT_SLUGS)("/work/%s redirects to its folder address, which is the project's page, not home", async (slug) => {
    const bare = await fetch(`${base}/work/${slug}?x=1`, { redirect: "manual" });
    expect(bare.status).toBe(308);
    expect(bare.headers.get("location")).toBe(`/work/${slug}/?x=1`);

    const html = await (await fetch(`${base}/work/${slug}`)).text();
    const name = PROJECTS.find((p) => p.slug === slug)!.title;
    expect(titleOf(html).replace(/&amp;/g, "&")).toContain(name);
    expect(html).not.toContain('id="loader"');
  });

  it("leaves the home page and files alone", async () => {
    const home = await fetch(`${base}/`, { redirect: "manual" });
    expect(home.status).toBe(200);
    expect(await home.text()).toContain('id="loader"');
    expect((await fetch(`${base}/robots.txt`, { redirect: "manual" })).status).toBe(200);
  });
});
