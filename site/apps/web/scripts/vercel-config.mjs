// The Vercel side of scripts/csp.mjs: the same per-page CSP (same hashes), the same shared security headers (HSTS
// included) and the same cache rules as Cloudflare's _headers, written as the routes of a Build Output API v3
// config.json (https://vercel.com/docs/build-output-api/v3/configuration). site/scripts/vercel-output.mjs copies it
// into .vercel/output/config.json with the static files and the API function.
//
// Why routes generated at build time and not "headers" in site/vercel.json: the inline-script hashes change with
// the built HTML, and vercel.json is read before the build runs, so it could only ever hold the previous build's
// hashes. A build that writes .vercel/output is deployed exactly as written.
//
// The routes, in order:
//   1. /api and /api/* go to the API function (its own headers: helmet, CORS, no-store); nothing below applies.
//   2. A page folder without its trailing slash (/work/x) is redirected (308) to /work/x/, like Cloudflare Pages.
//   3. Shared security headers on every other path; Cache-Control: immutable for /assets/* and /fonts/* (hashed or
//      never-changing files), no-cache for everything else (HTML is checked again on every visit).
//   4. Each page's own CSP on the paths it is served at; the 404 page's CSP on every other path.
//   5. Pretty paths to their files (/ → /index.html, /work/x/ → /work/x/index.html, /404 → /404.html).
//   6. The static files; then a miss gets /404.html with status 404 and its headers.

/**
 * Vercel limits this file must stay within (https://vercel.com/docs/limits): 2,048 routes per deployment. The header
 * sizes are this project's own caps, well under what browsers and proxies accept, so a policy never gets cut.
 */
export const VERCEL_LIMITS = {
  routes: 2048,
  /** One header value (a page's CSP). */
  headerValueBytes: 8 * 1024,
  /** All headers this config sets on one response. */
  responseHeaderBytes: 16 * 1024,
};

const CSP = "Content-Security-Policy";
const API_ROUTE = "^/api(?:/.*)?$";
/** The function's path in .vercel/output/functions (api.func). */
export const API_FUNCTION = "/api";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bytes = (s) => Buffer.byteLength(s, "utf8");

/**
 * How Vercel serves one built HTML file (same page as on Cloudflare): `match` is every path that serves it,
 * `pretty` the paths rewritten to it, `redirect` a bare folder path sent to its slash form.
 *   index.html          → "/" and "/index.html"
 *   work/x/index.html   → "/work/x/" and "/work/x/index.html"; "/work/x" redirects to "/work/x/"
 *   x.html              → "/x" and "/x.html"
 */
export function vercelPaths(file, allFiles = []) {
  if (file === "index.html") return { match: ["/", "/index.html"], pretty: [["/", "/index.html"]], redirect: null };
  if (file.endsWith("/index.html")) {
    const dir = `/${file.slice(0, -"/index.html".length)}`;
    // "/404" is also 404.html's own pretty path: that file wins it, as on Cloudflare (same page either way)
    const taken = allFiles.includes(`${dir.slice(1)}.html`);
    return { match: [`${dir}/`, `/${file}`], pretty: [[`${dir}/`, `/${file}`]], redirect: taken ? null : [dir, `${dir}/`] };
  }
  const bare = `/${file.slice(0, -".html".length)}`;
  return { match: [bare, `/${file}`], pretty: [[bare, `/${file}`]], redirect: null };
}

/** An anchored regex for a list of exact paths. */
const exact = (paths) => `^(?:${paths.map(esc).join("|")})$`;

/**
 * The config.json for these pages ({ file, hashes, csp } from csp.mjs). `shared` are the shared security headers,
 * `immutable` / `noCache` the two Cache-Control values. If one CSP per page would pass a limit, every page gets one
 * policy holding all the hashes (`unionCsp`) instead; if even that does not fit, it throws.
 */
export function vercelConfig({ pages, shared, immutable, noCache, unionCsp, limits = VERCEL_LIMITS }) {
  const files = pages.map((p) => p.file);
  const notFound = pages.find((p) => p.file === "404.html");
  if (!notFound) throw new Error("vercel-config: 404.html is missing");
  const served = pages.map((p) => ({ ...p, ...vercelPaths(p.file, files) }));

  const head = [
    { src: API_ROUTE, dest: API_FUNCTION },
    ...served.filter((p) => p.redirect).map((p) => ({ src: exact([p.redirect[0]]), status: 308, headers: { Location: p.redirect[1] } })),
    { src: "^/.*$", headers: { ...shared }, continue: true },
    { src: "^/(?:assets|fonts)/.*$", headers: { "Cache-Control": immutable }, continue: true },
    { src: "^/(?!(?:assets|fonts)/).*$", headers: { "Cache-Control": noCache }, continue: true },
  ];
  const tail = [
    ...served.flatMap((p) => p.pretty.map(([from, to]) => ({ src: exact([from]), dest: to }))),
    { handle: "filesystem" },
    { handle: "error" },
    // the API answers its own 404s; any other miss gets the 404 page
    { src: "^(?!/api(?:/|$)).*$", dest: "/404.html", status: 404, headers: { ...shared, "Cache-Control": noCache, [CSP]: notFound.csp } },
  ];

  const perPage = [
    ...served.map((p) => ({ src: exact(p.match), headers: { [CSP]: p.csp }, continue: true })),
    // every path no page is served at (images, the manifest, a path that turns into a 404): the 404 page's policy
    { src: `^(?!(?:${served.flatMap((p) => p.match).map(esc).join("|")})$).*$`, headers: { [CSP]: notFound.csp }, continue: true },
  ];
  const union = [{ src: "^/.*$", headers: { [CSP]: unionCsp }, continue: true }];

  const problems = (routes) => {
    const out = [];
    if (routes.length > limits.routes) out.push(`${routes.length} routes, over Vercel's ${limits.routes}`);
    for (const r of routes) {
      for (const [k, v] of Object.entries(r.headers ?? {})) {
        if (bytes(v) > limits.headerValueBytes) out.push(`${k} on ${r.src} is ${bytes(v)} bytes, over ${limits.headerValueBytes}`);
      }
    }
    // the most one response can collect: shared + cache + its CSP (or the 404 route's own set)
    const worst = Math.max(
      ...routes.filter((r) => r.headers).map((r) => Object.entries(r.headers).reduce((n, [k, v]) => n + bytes(k) + bytes(v) + 4, 0)),
    );
    const sharedBytes = Object.entries(shared).reduce((n, [k, v]) => n + bytes(k) + bytes(v) + 4, 0) + bytes(immutable) + 20;
    if (worst + sharedBytes > limits.responseHeaderBytes) out.push(`up to ${worst + sharedBytes} header bytes on one response, over ${limits.responseHeaderBytes}`);
    return out;
  };

  let mode = "per-page";
  let routes = [...head, ...perPage, ...tail];
  const first = problems(routes);
  if (first.length) {
    mode = "union";
    routes = [...head, ...union, ...tail];
    const second = problems(routes);
    if (second.length) throw new Error(`vercel-config: the headers do not fit Vercel's limits even with one policy: ${second.join("; ")}`);
  }
  return { config: { version: 3, routes }, mode, routeCount: routes.length };
}
