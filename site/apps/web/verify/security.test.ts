import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import * as c from "@portfolio/content";

// Phase 9c (web): checks on the built HTML and the headers that scripts/csp.mjs generated from it.
// F1 the form cannot send before the script is ready; F2 every inline script is allowed by its hash and by
// nothing looser; F3 outside links open with noopener noreferrer; F10 no style or on… attribute in any page.
// The release-only rules (no probe, an https API address) are in scripts/release-check.mjs (F11).

const web = fileURLToPath(new URL("..", import.meta.url));
const client = join(web, "build", "client");
const htmlFiles = readdirSync(client, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".html"));
const pages = htmlFiles.map((f) => [f, readFileSync(join(client, f), "utf8")] as const);

interface Page {
  file: string;
  paths: string[];
  hashes: string[];
  csp: string;
}
interface Rule {
  path: string;
  detach: string[];
  headers: Record<string, string>;
}
interface HeadersJson {
  apiOrigin: string | null;
  pages: Page[];
  rules: Rule[];
}
const jsonPath = join(web, "build", "headers.json");
const headersPath = join(client, "_headers");
const meta = JSON.parse(readFileSync(jsonPath, "utf8")) as HeadersJson;
const headersText = readFileSync(headersPath, "utf8");
const CSP = "Content-Security-Policy";

/** The policy as directive → sources. */
function directives(csp: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const part of csp.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) out.set(name, sources);
  }
  return out;
}
const sha256 = (s: string) => `'sha256-${createHash("sha256").update(s, "utf8").digest("base64")}'`;
/** The rules of the _headers file as written: path → its detach lines and headers, in file order. */
const written = headersText
  .trim()
  .split(/\n\n+/)
  .map((block) => {
    const [path, ...lines] = block.split("\n");
    return {
      path: path!,
      detach: lines.filter((l) => l.startsWith("  ! ")).map((l) => l.slice(4)),
      headers: Object.fromEntries(lines.filter((l) => !l.startsWith("  ! ")).map((l) => [l.trim().split(": ")[0]!, l.trim().slice(l.trim().indexOf(": ") + 2)])),
    };
  });
/** The CSP a browser gets on a path: the last matching rule that sets it (each page rule detaches the /* one first). */
const cspAt = (path: string) => [...written].reverse().find((r) => (r.path === path || r.path === "/*") && r.headers[CSP])?.headers[CSP];

describe("CSP generated from the build (phase 9c F2, Cloudflare _headers)", () => {
  it("copies the 404 page to build/client/404.html, which Cloudflare serves for unknown paths", () => {
    expect(readFileSync(join(client, "404.html"), "utf8")).toBe(readFileSync(join(client, "404", "index.html"), "utf8"));
  });

  it("wrote _headers and headers.json for every built page, as the same rules, within Cloudflare's limits", () => {
    expect(pages.length).toBeGreaterThanOrEqual(5);
    expect(meta.pages.map((p) => p.file).sort()).toEqual(htmlFiles.map((f) => f.split("\\").join("/")).sort());
    expect(written).toEqual(meta.rules);
    expect(written.length).toBeLessThanOrEqual(100);
    for (const line of headersText.split("\n")) expect(line.length, line.slice(0, 60)).toBeLessThanOrEqual(2000);
  });

  it("/* comes first with the shared headers, no-cache and the 404 page's CSP; each page detaches it and sets its own", () => {
    const [all, ...rest] = written;
    expect(all!.path).toBe("/*");
    for (const h of ["Referrer-Policy", "Permissions-Policy", "X-Content-Type-Options", "X-Frame-Options"]) expect(all!.headers[h], h).toBeTruthy();
    expect(all!.headers["Cache-Control"]).toBe("no-cache");
    expect(all!.headers[CSP]).toBe(meta.pages.find((p) => p.file === "404.html")!.csp);
    for (const p of meta.pages) {
      for (const path of p.paths) {
        const rule = rest.find((r) => r.path === path)!;
        expect(rule.detach, path).toEqual([CSP]);
        expect(cspAt(path), path).toBe(p.csp);
      }
    }
    for (const path of ["/", "/404", ...c.PROJECTS.flatMap((p) => [`/work/${p.slug}`, `/work/${p.slug}/`])]) expect(cspAt(path), path).toBeTruthy();
    for (const path of ["/assets/*", "/fonts/*"]) {
      const rule = rest.find((r) => r.path === path)!;
      expect(rule.detach).toEqual(["Cache-Control"]);
      expect(rule.headers["Cache-Control"]).toBe("public, max-age=31536000, immutable");
    }
  });

  it("every inline script of every built page (JSON-LD included) has its hash in that page's own policy", () => {
    let n = 0;
    for (const [f, html] of pages) {
      const page = meta.pages.find((p) => p.file === f.split("\\").join("/"))!;
      const allowed = new Set(directives(page.csp).get("script-src"));
      for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
        if (/\bsrc\s*=/i.test(m[1]!)) continue;
        n++;
        expect(allowed.has(sha256(m[2]!)), `${f}: inline script without its hash: ${m[2]!.slice(0, 80)}`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it("allows nothing looser: no unsafe-inline, unsafe-eval or strict-dynamic; styles only from 'self'", () => {
    for (const p of meta.pages) {
      const policy = directives(p.csp);
      const scriptSrc = policy.get("script-src")!;
      expect(scriptSrc[0]).toBe("'self'");
      for (const s of scriptSrc.slice(1)) expect(s).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
      expect(p.csp).not.toMatch(/unsafe-inline|unsafe-eval|unsafe-hashes|strict-dynamic|\*/);
      expect(policy.get("style-src")).toEqual(["'self'"]);
      expect(policy.has("style-src-attr")).toBe(false);
      expect(policy.get("default-src")).toEqual(["'self'"]);
      expect(policy.get("frame-ancestors")).toEqual(["'none'"]);
      expect(policy.get("form-action")).toEqual(["'none'"]);
      expect(policy.get("base-uri")).toEqual(["'none'"]);
      expect(policy.get("object-src")).toEqual(["'none'"]);
      // the exact origin of VITE_API_URL when the build had one
      expect(policy.get("connect-src")).toEqual(meta.apiOrigin ? ["'self'", meta.apiOrigin] : ["'self'"]);
    }
  });

  it("no page has a style attribute or an on… event attribute (F10: the strict style-src holds)", () => {
    for (const [f, html] of pages) {
      expect(html, f).not.toMatch(/<[a-z][^>]*\sstyle\s*=/i);
      expect(html, f).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);
    }
  });
});

describe("links and the contact form (phase 9c F1, F3)", () => {
  it("every outside link and every target=_blank link has rel noopener noreferrer", () => {
    let n = 0;
    for (const [f, html] of pages) {
      for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
        if (!/\shref="https?:\/\//i.test(tag) && !/\starget="_blank"/i.test(tag)) continue;
        n++;
        const rel = (/\srel="([^"]*)"/i.exec(tag)?.[1] ?? "").split(/\s+/);
        expect(rel.includes("noopener") && rel.includes("noreferrer"), `${f}: ${tag}`).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(0);
  });

  it("the built form posts to # and its Send button is disabled until the script is ready; a noscript line points to email", () => {
    const html = readFileSync(join(client, "index.html"), "utf8");
    const form = /<form\b[^>]*id="contactForm"[^>]*>/.exec(html)?.[0] ?? "";
    expect(form).toMatch(/\smethod="post"/);
    expect(form).toMatch(/\saction="#"/);
    const formBody = html.slice(html.indexOf(form), html.indexOf("</form>", html.indexOf(form)));
    expect(formBody).toMatch(/<button\b[^>]*type="submit"[^>]*\sdisabled=""/);
    expect(formBody).toMatch(/<noscript>[\s\S]*href="mailto:[^"]+"[\s\S]*<\/noscript>/);
  });
});
