// Phase 9b: writes build/client/sitemap.xml and build/client/robots.txt after `react-router build`.
// The pages are "/" and one per project slug (PROJECT_SLUGS from @portfolio/content, the same list the prerender uses).
// The site's address comes from VITE_SITE_URL (apps/web/.env or the build environment, Phase 10). While it is unset,
// the sitemap lists root-relative paths and robots.txt has no Sitemap line (both need an absolute address), and a
// warning is printed. Changes no HTML file, so it can run before or after scripts/csp.mjs.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnv, runnerImport } from "vite";

const app = fileURLToPath(new URL("..", import.meta.url));
const client = fileURLToPath(new URL("../build/client/", import.meta.url));

const env = loadEnv(process.env.NODE_ENV === "development" ? "development" : "production", app, "VITE_");
const base = (env.VITE_SITE_URL ?? "").trim().replace(/\/+$/, "");
// a bare origin: no path, query string, fragment or user name
if (base && !/^https?:\/\/[^/\s?#@]+$/.test(base)) throw new Error(`VITE_SITE_URL must be an origin like https://example.com, got "${base}"`);

const { module: content } = await runnerImport("@portfolio/content", { configFile: false, root: app, logLevel: "error" });
const pages = ["/", ...content.PROJECT_SLUGS.map((s) => `/work/${s}`)];

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${esc(base + p)}</loc></url>`).join("\n")}
</urlset>
`;
const robots = `User-agent: *
Allow: /
${base ? `\nSitemap: ${base}/sitemap.xml\n` : ""}`;

writeFileSync(`${client}sitemap.xml`, sitemap);
writeFileSync(`${client}robots.txt`, robots);
console.log(`seo: sitemap.xml (${pages.length} pages) and robots.txt written${base ? ` for ${base}` : ""}`);
if (!base) console.warn("seo: VITE_SITE_URL is not set: canonical, share and sitemap URLs are relative (set it for Phase 10)");
