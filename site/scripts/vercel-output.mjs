// Writes the Vercel deployment as a Build Output API v3 folder (https://vercel.com/docs/build-output-api/v3), after
// `npm run build`. `npm run build:vercel` runs both; Vercel runs that as the build command (site/vercel.json) and
// then deploys .vercel/output exactly as written:
//   .vercel/output/config.json            the routes from apps/web/build/vercel-config.json (per-page CSP, shared
//                                         security headers, cache rules, trailing-slash redirects, 404, /api)
//   .vercel/output/static/                the built site (apps/web/build/client) without Cloudflare's _headers
//   .vercel/output/functions/api.func/    the API function: apps/api/dist/vercel (one bundled ES module plus lazy
//                                         chunks; no node_modules) and its .vc-config.json
// Usage: node scripts/vercel-output.mjs [--out <folder>]   (default: site/.vercel/output; only that folder is replaced)
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const site = fileURLToPath(new URL("..", import.meta.url));
const webBuild = join(site, "apps", "web", "build");
const client = join(webBuild, "client");
const routesFile = join(webBuild, "vercel-config.json");
const bundle = join(site, "apps", "api", "dist", "vercel");

/**
 * The function's settings (https://vercel.com/docs/build-output-api/v3/primitives#serverless-function-configuration).
 * The region comes from site/vercel.json ("regions"), so it is set in one place. maxDuration covers the request and
 * the mail sent after it under waitUntil (Resend's own deadline is 30 s); Hobby allows up to 300 s.
 */
export const FUNCTION_CONFIG = {
  runtime: "nodejs24.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  // Vercel's request helpers (req.body and friends) stay off: Express reads the body itself
  shouldAddHelpers: false,
  shouldAddSourcemapSupport: false,
  maxDuration: 60,
};

export function regions() {
  const v = JSON.parse(readFileSync(join(site, "vercel.json"), "utf8"));
  return Array.isArray(v.regions) ? v.regions : [];
}

export function writeVercelOutput(out = join(site, ".vercel", "output")) {
  for (const [path, what] of [
    [join(client, "index.html"), "the web build (npm run build)"],
    [routesFile, "apps/web/build/vercel-config.json (written by the web build's csp step)"],
    [join(bundle, "index.mjs"), "the API function bundle (npm run build -w @portfolio/api)"],
  ]) {
    if (!existsSync(path)) throw new Error(`vercel-output: ${what} is missing (${relative(site, path)})`);
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const config = JSON.parse(readFileSync(routesFile, "utf8"));
  writeFileSync(join(out, "config.json"), JSON.stringify(config, null, 2) + "\n");

  // Cloudflare's header file has no meaning on Vercel and must not be served as a page
  cpSync(client, join(out, "static"), { recursive: true, filter: (src) => relative(client, src) !== "_headers" });

  const fn = join(out, "functions", "api.func");
  cpSync(bundle, fn, { recursive: true, filter: (src) => !src.endsWith(".map") });
  const vc = { ...FUNCTION_CONFIG, ...(regions().length ? { regions: regions() } : {}) };
  writeFileSync(join(fn, ".vc-config.json"), JSON.stringify(vc, null, 2) + "\n");

  const files = readdirSync(out, { recursive: true }).length;
  return { out, routes: config.routes.length, files, functionFiles: readdirSync(fn) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const i = process.argv.indexOf("--out");
  const r = writeVercelOutput(i > 0 ? resolve(process.argv[i + 1]) : undefined);
  console.info(`vercel-output: wrote ${relative(site, r.out) || r.out} (${r.routes} routes, ${r.files} entries; function: ${r.functionFiles.join(", ")})`);
}
