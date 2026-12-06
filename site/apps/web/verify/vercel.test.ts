import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { apiTarget, policyFor } from "../scripts/csp.mjs";
import { VERCEL_LIMITS, vercelConfig, vercelPaths, type VercelPage, type VercelRoute } from "../scripts/vercel-config.mjs";

// The Vercel side of the headers (scripts/vercel-config.mjs, written by scripts/csp.mjs as build/vercel-config.json)
// and the deployment folder site/scripts/vercel-output.mjs assembles from it. The routes are walked the way Vercel
// walks them before the filesystem: every matching `continue` route adds its headers; a matching route without
// `continue` ends the walk.

const web = fileURLToPath(new URL("..", import.meta.url));
const site = join(web, "..", "..");
const client = join(web, "build", "client");
const CSP = "Content-Security-Policy";

interface HeadersJson {
  apiOrigin: string | null;
  apiMode: "none" | "same-origin" | "cross-origin";
  pages: (VercelPage & { paths: string[] })[];
  rules: { path: string; headers: Record<string, string> }[];
}
const meta = JSON.parse(readFileSync(join(web, "build", "headers.json"), "utf8")) as HeadersJson;
const config = JSON.parse(readFileSync(join(web, "build", "vercel-config.json"), "utf8")) as { version: number; routes: VercelRoute[] };
const routes = config.routes;
const sharedCloudflare = meta.rules.find((r) => r.path === "/*")!.headers;

/** What the route walk gives a path: the headers set, the CSP routes that matched, and where it ended. */
function walk(path: string) {
  const headers: Record<string, string> = {};
  const cspRoutes: string[] = [];
  for (const r of routes) {
    if (r.handle) return { headers, cspRoutes, end: "filesystem" as const, route: undefined };
    if (!r.src || !new RegExp(r.src).test(path)) continue;
    Object.assign(headers, r.headers ?? {});
    if (r.headers?.[CSP]) cspRoutes.push(r.src);
    if (!r.continue) return { headers, cspRoutes, end: "stop" as const, route: r };
  }
  return { headers, cspRoutes, end: "none" as const, route: undefined };
}

describe("Vercel routes (build/vercel-config.json)", () => {
  it("is a Build Output API v3 config within Vercel's route limit, every header within the size caps", () => {
    expect(config.version).toBe(3);
    expect(routes.length).toBeLessThanOrEqual(VERCEL_LIMITS.routes);
    for (const r of routes) for (const v of Object.values(r.headers ?? {})) expect(Buffer.byteLength(v)).toBeLessThanOrEqual(VERCEL_LIMITS.headerValueBytes);
  });

  it("/api and everything under it go to the function first, before any page header", () => {
    expect(routes[0]).toEqual({ src: "^/api(?:/.*)?$", dest: "/api" });
    for (const p of ["/api", "/api/contact", "/api/contact/x/status", "/api/health"]) {
      const w = walk(p);
      expect(w.end, p).toBe("stop");
      expect(w.route?.dest, p).toBe("/api");
      expect(w.headers, p).toEqual({});
    }
    expect(walk("/apiary").route?.dest).not.toBe("/api");
  });

  it("every page path gets exactly that page's CSP (the same hashes as _headers) and the shared headers, HSTS included", () => {
    for (const page of meta.pages) {
      const { match } = vercelPaths(page.file, meta.pages.map((p) => p.file));
      for (const path of match) {
        const w = walk(path);
        expect(w.cspRoutes, path).toHaveLength(1);
        expect(w.headers[CSP], path).toBe(page.csp);
        expect(w.headers["Cache-Control"], path).toBe("no-cache");
        for (const [k, v] of Object.entries(sharedCloudflare)) if (k !== CSP) expect(w.headers[k], `${path} ${k}`).toBe(v);
      }
    }
    expect(walk("/").headers["Strict-Transport-Security"]).toBe("max-age=31536000");
  });

  it("the CSP is the one in _headers: connect-src 'self' plus the API origin only for a cross-origin build", () => {
    const home = walk("/").headers[CSP]!;
    const connect = home.split(";").map((d) => d.trim()).find((d) => d.startsWith("connect-src"));
    expect(connect).toBe(meta.apiMode === "cross-origin" ? `connect-src 'self' ${meta.apiOrigin}` : "connect-src 'self'");
  });

  it("hashed assets and fonts are immutable; any other path gets the 404 page's CSP", () => {
    const asset = readdirSync(join(client, "assets")).find((f) => f.endsWith(".js"))!;
    const notFound = meta.pages.find((p) => p.file === "404.html")!;
    for (const path of [`/assets/${asset}`, "/fonts/Figtree-OFL.txt"]) {
      const w = walk(path);
      expect(w.headers["Cache-Control"], path).toBe("public, max-age=31536000, immutable");
      expect(w.headers[CSP], path).toBe(notFound.csp);
      expect(w.cspRoutes, path).toHaveLength(1);
    }
    for (const path of ["/favicon.svg", "/robots.txt", "/no/such/page"]) {
      expect(walk(path).headers[CSP], path).toBe(notFound.csp);
      expect(walk(path).headers["Cache-Control"], path).toBe("no-cache");
    }
  });

  it("a page folder without its slash is redirected (308) to it; pretty paths are rewritten to their files", () => {
    const work = meta.pages.filter((p) => p.file.startsWith("work/"));
    expect(work.length).toBeGreaterThan(0);
    for (const p of work) {
      const dir = `/${p.file.slice(0, -"/index.html".length)}`;
      const w = walk(dir);
      expect(w.route, dir).toMatchObject({ status: 308, headers: { Location: `${dir}/` } });
      expect(walk(`${dir}/`).route?.dest, dir).toBe(`/${p.file}`);
    }
    expect(walk("/").route?.dest).toBe("/index.html");
    expect(walk("/404").route?.dest).toBe("/404.html");
  });

  it("after the filesystem, a miss gets /404.html with status 404 and the 404 page's headers; the API keeps its own 404s", () => {
    const i = routes.findIndex((r) => r.handle === "error");
    expect(routes[i - 1]).toEqual({ handle: "filesystem" });
    const miss = routes[i + 1]!;
    expect(miss).toMatchObject({ dest: "/404.html", status: 404 });
    expect(miss.headers?.[CSP]).toBe(meta.pages.find((p) => p.file === "404.html")!.csp);
    expect(miss.headers?.["Strict-Transport-Security"]).toBe("max-age=31536000");
    expect(new RegExp(miss.src!).test("/api/nope")).toBe(false);
    expect(new RegExp(miss.src!).test("/nope")).toBe(true);
  });
});

describe("the API mode from VITE_API_URL (scripts/csp.mjs)", () => {
  it("unset: no API; empty: the same origin; an address: cross-origin", () => {
    expect(apiTarget({})).toEqual({ mode: "none", origin: null });
    expect(apiTarget({ VITE_API_URL: "" })).toEqual({ mode: "same-origin", origin: null });
    expect(apiTarget({ VITE_API_URL: " " })).toEqual({ mode: "same-origin", origin: null });
    expect(apiTarget({ VITE_API_URL: "https://api.example.com/x/" })).toEqual({ mode: "cross-origin", origin: "https://api.example.com" });
  });

  it("same origin: connect-src is 'self' only (the API is on the page's own origin) and https is enforced", () => {
    const csp = policyFor(["'sha256-a'"], apiTarget({ VITE_API_URL: "" }).origin);
    expect(csp).toContain("connect-src 'self';");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(policyFor([], "https://api.example.com")).toContain("connect-src 'self' https://api.example.com;");
  });
});

describe("vercelConfig limits", () => {
  const pages: VercelPage[] = [
    { file: "index.html", hashes: ["'sha256-a'"], csp: "script-src 'self' 'sha256-a'" },
    { file: "work/x/index.html", hashes: ["'sha256-b'"], csp: "script-src 'self' 'sha256-b'" },
    { file: "404.html", hashes: ["'sha256-c'"], csp: "script-src 'self' 'sha256-c'" },
  ];
  const base = { pages, shared: { "X-Frame-Options": "DENY" }, immutable: "immutable", noCache: "no-cache", unionCsp: "script-src 'self' 'sha256-a' 'sha256-b' 'sha256-c'" };

  it("one CSP per page when it fits", () => {
    expect(vercelConfig(base).mode).toBe("per-page");
  });

  it("falls back to one policy with every hash when per-page routes would pass the route limit", () => {
    const perPage = vercelConfig(base).routeCount;
    const r = vercelConfig({ ...base, limits: { ...VERCEL_LIMITS, routes: perPage - 1 } });
    expect(r.mode).toBe("union");
    expect(r.config.routes.filter((x) => x.headers?.[CSP])).toEqual([
      { src: "^/.*$", headers: { [CSP]: base.unionCsp }, continue: true },
      expect.objectContaining({ dest: "/404.html", status: 404 }),
    ]);
  });

  it("throws when even one policy does not fit", () => {
    expect(() => vercelConfig({ ...base, limits: { ...VERCEL_LIMITS, headerValueBytes: 10 } })).toThrow(/do not fit/);
  });
});

// The API function bundle exists after the full build (npm run build at site/, as in `npm run ci`).
const bundleBuilt = existsSync(join(site, "apps", "api", "dist", "vercel", "index.mjs"));

describe("the deployment folder (site/scripts/vercel-output.mjs)", () => {
  it.skipIf(!bundleBuilt)("holds config.json, the static site without _headers, and the API function with its settings", () => {
    const out = mkdtempSync(join(tmpdir(), "portfolio-vercel-output-"));
    try {
      execFileSync(process.execPath, [join(site, "scripts", "vercel-output.mjs"), "--out", out], { stdio: "pipe" });
      expect(JSON.parse(readFileSync(join(out, "config.json"), "utf8"))).toEqual(config);
      expect(existsSync(join(out, "static", "index.html"))).toBe(true);
      expect(existsSync(join(out, "static", "404.html"))).toBe(true);
      expect(existsSync(join(out, "static", "_headers"))).toBe(false);
      const fn = join(out, "functions", "api.func");
      expect(existsSync(join(fn, "index.mjs"))).toBe(true);
      expect(readdirSync(fn).some((f) => f.endsWith(".map"))).toBe(false);
      const vc = JSON.parse(readFileSync(join(fn, ".vc-config.json"), "utf8")) as Record<string, unknown>;
      expect(vc).toMatchObject({ handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false, runtime: "nodejs24.x", regions: ["sin1"] });
      expect(vc.maxDuration).toBeLessThanOrEqual(300); // Hobby's ceiling
      const files = readdirSync(out, { recursive: true }).length;
      expect(files).toBeLessThan(15_000); // Vercel's per-deployment file limit
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
