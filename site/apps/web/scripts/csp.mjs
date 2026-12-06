// Phase 9c F2: the static host's headers, made from the built HTML after every `react-router build`.
//
// React Router and React put several inline <script>s in every page (the flags script, scroll restoration,
// the router context, the module loader, streaming helpers; phase 9b adds a JSON-LD block), and some of them
// change with every build. A CSP that allows them one by one must therefore be made from the files that ship.
//
// Steps:
//   1. Copies build/client/404/index.html to build/client/404.html: Cloudflare (the chosen host, see
//      docs/HOSTING-OPTIONS.md) serves a root 404.html for unknown paths; without it, it would serve index.html.
//   2. Reads every .html under build/client and hashes each inline <script> body (SHA-256 of its exact text;
//      non-executed types such as application/ld+json are hashed too, which is harmless).
//   3. Writes build/client/_headers in Cloudflare's form (path line, then indented headers), one CSP per page:
//        /*            shared headers, Cache-Control: no-cache, and the 404 page's CSP (unknown paths match
//                      only this rule and are served 404.html)
//        each page     `! Content-Security-Policy` (detaches the /* one), then that page's own CSP, with only
//                      its own hashes; one line holding every page's hashes would pass the 2,000-character limit
//        /assets/*, /fonts/*  `! Cache-Control`, then immutable (hashed or never-changing files)
//      Cloudflare joins a header set by two matching rules with a comma, hence the detach lines. Rules apply in
//      file order, so /* comes first. Deploy _headers in the same upload as the HTML.
//   4. Writes build/headers.json: the same rules as data, for the Phase 10 step (outside build/client, never served).
//   5. Writes build/vercel-config.json: the same headers for Vercel (scripts/vercel-config.mjs), as Build Output API
//      routes; site/scripts/vercel-output.mjs puts it into .vercel/output/config.json.
//
// connect-src holds the exact origin of VITE_API_URL, read the way Vite reads it (the shell first, then
// apps/web/.env files for the production mode). `apiMode` says which of three it is:
//   cross-origin  VITE_API_URL is an address: connect-src 'self' plus that origin;
//   same-origin   VITE_API_URL is set but empty (the Vercel build): the API is at /api on the site, connect-src 'self';
//   none          VITE_API_URL is unset: connect-src 'self', no API (fine for a local build, refused by the release
//                 check, scripts/release-check.mjs).
// verify/security.test.ts checks that every inline script of every page has its hash in that page's policy.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { vercelConfig } from "./vercel-config.mjs";

const web = fileURLToPath(new URL("..", import.meta.url));
const client = join(web, "build", "client");
/** Cloudflare's limit for one line of _headers. */
export const MAX_LINE = 2000;

/** Every inline <script> body in an HTML string (scripts with a src attribute are left out: 'self' covers them). */
export function inlineScripts(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    if (!/\bsrc\s*=/i.test(m[1])) out.push(m[2]);
  }
  return out;
}

/** The CSP source for one inline script: 'sha256-<base64>' of its UTF-8 text, as the browser computes it. */
export const scriptHash = (body) => `'sha256-${createHash("sha256").update(body, "utf8").digest("base64")}'`;

/** Step 1: the root 404.html Cloudflare serves for unknown paths, a copy of the prerendered /404 page. */
function copyNotFound() {
  const from = join(client, "404", "index.html");
  if (!existsSync(from)) throw new Error("csp: build/client/404/index.html is missing; the /404 prerender must run");
  copyFileSync(from, join(client, "404.html"));
}

/**
 * The API as the build sees VITE_API_URL: { mode, origin }. origin is the API's own origin (cross-origin), else null.
 * Throws on a value that is not a URL.
 */
export function apiTarget(env = loadEnv("production", web, "VITE_")) {
  // loadEnv gives the shell's VITE_* first, then apps/web/.env, .env.production and their .local files
  const raw = env.VITE_API_URL;
  if (raw === undefined) return { mode: "none", origin: null };
  const v = raw.trim();
  if (!v) return { mode: "same-origin", origin: null };
  return { mode: "cross-origin", origin: new URL(v).origin };
}

/**
 * The paths a built HTML file is served at on Cloudflare: index.html → "/"; work/x/index.html → "/work/x" and
 * "/work/x/"; any other x.html → "/x.html" and "/x" (Cloudflare drops the .html). A path two files share
 * ("/404" from 404.html and 404/index.html, the same page) gets one rule.
 */
export function servedPaths(file) {
  const p = "/" + file.split(sep).join("/");
  if (p === "/index.html") return ["/"];
  if (p.endsWith("/index.html")) {
    const dir = p.slice(0, -"/index.html".length);
    return [dir, `${dir}/`];
  }
  return [p, p.slice(0, -".html".length)];
}

/** One page's policy. */
export function policyFor(hashes, api) {
  const https = api === null || api.startsWith("https://");
  return [
    ["default-src", "'self'"],
    ["script-src", "'self'", ...hashes],
    // no 'unsafe-inline': the built pages have no style attribute (F10); scripts set styles through the CSSOM
    ["style-src", "'self'"],
    ["img-src", "'self'", "data:"],
    ["font-src", "'self'"],
    ["connect-src", "'self'", ...(api ? [api] : [])],
    ["base-uri", "'none'"],
    ["form-action", "'none'"],
    ["frame-ancestors", "'none'"],
    ["object-src", "'none'"],
    ["frame-src", "'none'"],
    ["worker-src", "'none'"],
    ["manifest-src", "'self'"],
    // a local http API (e2e builds) would be upgraded to https and break; production APIs are https anyway
    ...(https ? [["upgrade-insecure-requests"]] : []),
  ]
    .map((d) => d.join(" "))
    .join("; ");
}

export const SHARED = {
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "accelerometer=(), autoplay=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), usb=(), browsing-topics=()",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  // HTTPS only from the first visit on (GOING-LIVE.md step 11); no includeSubDomains/preload: the owner's domain may hold
  // other subdomains, and preload is a one-way list
  "Strict-Transport-Security": "max-age=31536000",
};
const CSP = "Content-Security-Policy";
export const IMMUTABLE = "public, max-age=31536000, immutable";
export const NO_CACHE = "no-cache";

/** The _headers file for these rules (scripts/release-check.mjs writes it again from build/headers.json to compare). */
export const headersText = (rules) =>
  rules
    .map((r) => [r.path, ...r.detach.map((h) => `  ! ${h}`), ...Object.entries(r.headers).map(([k, v]) => `  ${k}: ${v}`)].join("\n"))
    .join("\n\n") + "\n";

export function buildHeaders() {
  copyNotFound();
  const files = readdirSync(client, { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".html"))
    .sort();
  const target = apiTarget();
  const api = target.origin;
  let scripts = 0;
  const pages = files.map((file) => {
    const bodies = inlineScripts(readFileSync(join(client, file), "utf8"));
    scripts += bodies.length;
    const hashes = [...new Set(bodies.map(scriptHash))].sort();
    return { file: file.split(sep).join("/"), paths: servedPaths(file), hashes, csp: policyFor(hashes, api) };
  });
  const notFound = pages.find((p) => p.file === "404.html");
  // each rule: { path, detach: [header names removed from earlier rules], headers: { name: value } }
  const rules = [
    { path: "/*", detach: [], headers: { ...SHARED, "Cache-Control": NO_CACHE, [CSP]: notFound.csp } },
    ...[...new Map(pages.flatMap((p) => p.paths.map((path) => [path, { path, detach: [CSP], headers: { [CSP]: p.csp } }]))).values()],
    { path: "/assets/*", detach: ["Cache-Control"], headers: { "Cache-Control": IMMUTABLE } },
    { path: "/fonts/*", detach: ["Cache-Control"], headers: { "Cache-Control": IMMUTABLE } },
  ];
  const text = headersText(rules);
  const long = text.split("\n").find((l) => l.length > MAX_LINE);
  if (long) throw new Error(`csp: a _headers line is ${long.length} characters, over Cloudflare's ${MAX_LINE}: ${long.slice(0, 80)}…`);
  if (rules.length > 100) throw new Error(`csp: ${rules.length} _headers rules, over Cloudflare's 100`);
  const allHashes = [...new Set(pages.flatMap((p) => p.hashes))].sort();
  const vercel = vercelConfig({ pages, shared: SHARED, immutable: IMMUTABLE, noCache: NO_CACHE, unionCsp: policyFor(allHashes, api) });
  return { text, rules, pages, scripts, apiOrigin: api, apiMode: target.mode, vercel };
}

function main() {
  const out = buildHeaders();
  writeFileSync(join(client, "_headers"), out.text);
  const json = join(web, "build", "headers.json");
  mkdirSync(dirname(json), { recursive: true });
  writeFileSync(
    json,
    JSON.stringify(
      {
        note: "Generated by apps/web/scripts/csp.mjs from build/client/**/*.html. Regenerate with every build; deploy with the HTML.",
        apiOrigin: out.apiOrigin,
        apiMode: out.apiMode,
        pages: out.pages,
        rules: out.rules,
      },
      null,
      2,
    ) + "\n",
  );
  writeFileSync(join(web, "build", "vercel-config.json"), JSON.stringify(out.vercel.config, null, 2) + "\n");
  const hashes = new Set(out.pages.flatMap((p) => p.hashes)).size;
  const longest = Math.max(...out.text.split("\n").map((l) => l.length));
  console.info(
    `csp: ${hashes} script hashes from ${out.scripts} inline scripts in ${out.pages.length} HTML files (404.html copied); ` +
      `${out.rules.length} rules, longest line ${longest}/${MAX_LINE}; connect-src API ${out.apiOrigin ?? (out.apiMode === "same-origin" ? "(same origin: /api)" : "(none: VITE_API_URL unset)")}; ` +
      `Vercel: ${out.vercel.routeCount} routes, ${out.vercel.mode} CSP; ` +
      `wrote ${relative(web, join(client, "_headers"))}, ${relative(web, json)} and build/vercel-config.json`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
