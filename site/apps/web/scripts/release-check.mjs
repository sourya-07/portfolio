// Phase 9c F11: the release check. Run it on the build that will be deployed, after `npm run build -w @portfolio/web`
// (which also writes build/headers.json): `npm run release-check -w @portfolio/web`. It fails (never skips) when:
//   - VITE_PROBE is set, or the debug probe (window.__stage, the avatar probe) is in any built chunk;
//   - the build has no API: VITE_API_URL was unset when the headers were made (apiMode "none"); or it is an address
//     that is not https://, or whose origin is not in any built chunk (the bundle was built without it, so the form
//     would post the visitor's message to the static host itself). An empty VITE_API_URL (apiMode "same-origin", the
//     Vercel build) is accepted only with the Vercel routes generated (build/vercel-config.json sends /api to the
//     function), because only that host serves the API on the site's own origin;
//   - a chunk still names the dev API (localhost:5181);
//   - the generated _headers file is missing or its rules differ from build/headers.json, or 404.html is missing.
// verify/security.test.ts checks the CSP hashes, links and attributes on every build; this adds the release-only rules.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { headersText } from "./csp.mjs";

const web = fileURLToPath(new URL("..", import.meta.url));
const client = join(web, "build", "client");
const problems = [];

if (process.env.VITE_PROBE) problems.push("VITE_PROBE is set: the debug probe must not ship");

const assets = join(client, "assets");
const js = existsSync(assets) ? readdirSync(assets).filter((f) => f.endsWith(".js")) : [];
if (js.length === 0) problems.push("no built chunks in build/client/assets: run the web build first");
const code = js.map((f) => [f, readFileSync(join(assets, f), "utf8")]);
for (const [f, src] of code) {
  if (src.includes("__stage") || src.includes("avatar:null")) problems.push(`the debug probe is in ${f}`);
  if (src.includes("localhost:5181")) problems.push(`${f} names the dev API (localhost:5181)`);
}

const jsonPath = join(web, "build", "headers.json");
const headersPath = join(client, "_headers");
if (!existsSync(jsonPath) || !existsSync(headersPath)) {
  problems.push("build/headers.json or build/client/_headers is missing: the build must run scripts/csp.mjs");
} else {
  const meta = JSON.parse(readFileSync(jsonPath, "utf8"));
  const api = meta.apiOrigin;
  if (meta.apiMode === "same-origin") {
    const vercel = join(web, "build", "vercel-config.json");
    const routes = existsSync(vercel) ? JSON.parse(readFileSync(vercel, "utf8")).routes : [];
    if (!routes.some((r) => r.src === "^/api(?:/.*)?$")) problems.push("same-origin API (empty VITE_API_URL) but build/vercel-config.json has no /api route: rebuild");
  } else if (!api) problems.push("VITE_API_URL was not set for this build: the form would post to the static host");
  else if (!api.startsWith("https://")) problems.push(`VITE_API_URL must be https:// (got ${api})`);
  else if (!code.some(([, src]) => src.includes(api))) problems.push(`no built chunk contains the API origin ${api}: rebuild with VITE_API_URL set`);
  // every rule, not only the CSP lines: the shared headers, the cache rules and the paths must match too
  if (!Array.isArray(meta.rules) || readFileSync(headersPath, "utf8") !== headersText(meta.rules)) {
    problems.push("build/client/_headers and build/headers.json disagree: rebuild");
  }
  if (!existsSync(join(client, "404.html"))) problems.push("build/client/404.html is missing: Cloudflare would serve index.html for unknown paths");
}

if (problems.length) {
  console.error(`release check FAILED:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  process.exit(1);
}
console.info("release check passed: no probe, the API (an https address in the bundle and in connect-src, or /api on the same origin), headers generated");
