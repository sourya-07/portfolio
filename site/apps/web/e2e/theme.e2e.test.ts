import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { THEME_COLOR, THEME_KEY, type Theme } from "../app/lib/theme";

// Dark mode, in a real browser (phase 6k, K6). Spec: docs/briefs/IMPLEMENT-DARK-EXPERIENCE-PROMPT.md section 2A.
// Needs a built site being served: E2E_BASE_URL (default http://localhost:5187). Run with vitest.e2e.config.ts.
// If the toggle is missing, the tests fail with "theme toggle not found" (not with a timeout somewhere else).

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:5187";
const TOGGLE = /^Switch to (dark|light) mode$/;
const other = (t: Theme): Theme => (t === "dark" ? "light" : "dark");
const nameFor = (shown: Theme) => `Switch to ${other(shown)} mode`;

let browser: Browser;
const contexts: BrowserContext[] = [];

beforeAll(async () => {
  browser = await chromium.launch({ channel: process.env.E2E_CHANNEL || undefined });
});
afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => {});
  await browser?.close();
});

type Opts = { scheme: Theme; reduced?: boolean; blockStorage?: boolean; print?: boolean };
async function newContext({ scheme, reduced, blockStorage }: Opts): Promise<BrowserContext> {
  const ctx = await browser.newContext({
    colorScheme: scheme,
    reducedMotion: reduced ? "reduce" : "no-preference",
    viewport: { width: 1440, height: 900 },
  });
  contexts.push(ctx);
  await ctx.addInitScript(
    ({ block }) => {
      const w = window as unknown as Record<string, unknown>;
      w.__themeLog = [] as { value: string | null; state: string }[];
      w.__csp = [] as string[];
      const csp = w.__csp as string[];
      document.addEventListener("securitypolicyviolation", (e) => {
        csp.push(`${e.violatedDirective} ${e.blockedURI}`);
      });
      new MutationObserver(() => {
        (w.__themeLog as unknown[]).push({ value: document.documentElement.getAttribute("data-theme"), state: document.readyState });
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-theme"] });
      if (block) {
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("blocked", "SecurityError");
          },
        });
      }
    },
    { block: !!blockStorage },
  );
  return ctx;
}

/** Writes the saved choice into a context's storage (as an earlier visit would have), before the page under test loads. */
async function seed(ctx: BrowserContext, value: string | null): Promise<void> {
  if (value === null) return;
  const p = await ctx.newPage();
  await p.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  await p.evaluate(({ k, v }) => localStorage.setItem(k, v), { k: THEME_KEY, v: value });
  await p.close();
}

type Watch = { errors: string[] };
async function open(ctx: BrowserContext, path = "/"): Promise<{ page: Page; watch: Watch }> {
  const page = await ctx.newPage();
  const watch: Watch = { errors: [] };
  page.on("pageerror", (e) => watch.errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    const t = m.text();
    if (/hydrat/i.test(t)) watch.errors.push(`hydration: ${t}`);
    else if (m.type() === "error" && !/Failed to load resource|ERR_CONNECTION_REFUSED/.test(t)) watch.errors.push(`console: ${t}`);
  });
  await page.goto(BASE + path, { waitUntil: "load" });
  return { page, watch };
}

const theme = (p: Page) => p.evaluate(() => document.documentElement.getAttribute("data-theme"));
const stored = (p: Page) => p.evaluate((k) => localStorage.getItem(k), THEME_KEY);
/**
 * The browser bar's colour. root.tsx renders two fixed tags with media (one per device setting); the head script adds
 * exactly one without media, first among them, and only that one follows the theme. Anything else (a second
 * media-less tag, as React 19 adds when it sees a changed tag, or a changed fixed tag) comes back as a message, so
 * every colour check below also checks the tags.
 */
const metaColor = (p: Page) =>
  p.evaluate(
    ({ light, dark }) => {
      const all = [...document.querySelectorAll('meta[name="theme-color"]')];
      const plain = all.filter((m) => !m.hasAttribute("media"));
      const fixed = all.filter((m) => m.hasAttribute("media")).map((m) => `${m.getAttribute("media")} ${m.getAttribute("content")}`);
      if (plain.length !== 1) return `${plain.length} theme-color tags without media`;
      if (all[0] !== plain[0]) return "the theme-color tag without media is not the first one";
      const want = [`(prefers-color-scheme: light) ${light}`, `(prefers-color-scheme: dark) ${dark}`];
      if (fixed.join("|") !== want.join("|")) return `fixed theme-color tags changed: ${fixed.join(", ")}`;
      return plain[0]!.getAttribute("content");
    },
    { light: THEME_COLOR.light, dark: THEME_COLOR.dark },
  );

async function toggle(p: Page, expectedName?: string) {
  const btn = p.getByRole("button", { name: TOGGLE });
  try {
    await btn.first().waitFor({ state: "attached", timeout: 5000 });
  } catch {
    throw new Error(`theme toggle not found: no button named "Switch to dark mode" or "Switch to light mode" on ${p.url()}`);
  }
  if (expectedName) expect(await p.getByRole("button", { name: expectedName, exact: true }).count()).toBe(1);
  return btn.first();
}
async function press(p: Page) {
  await (await toggle(p)).click();
}
const settled = (p: Page, want: Theme) => expect.poll(() => theme(p), { timeout: 8000 }).toBe(want);

describe("start: one theme from first paint", () => {
  const cases: { device: Theme; saved: Theme | null; want: Theme }[] = [
    { device: "light", saved: null, want: "light" },
    { device: "dark", saved: null, want: "dark" },
    { device: "light", saved: "dark", want: "dark" },
    { device: "dark", saved: "light", want: "light" },
  ];
  for (const c of cases) {
    it(`device ${c.device}, saved ${c.saved ?? "none"} -> ${c.want}, no flash, clean console`, async () => {
      const ctx = await newContext({ scheme: c.device });
      await seed(ctx, c.saved);
      const { page, watch } = await open(ctx);
      await page.waitForTimeout(1200); // let the page settle after load: nothing may change the theme later
      const log = await page.evaluate(() => (window as unknown as { __themeLog: { value: string | null; state: string }[] }).__themeLog);
      expect(new Set(log.map((e) => e.value))).toEqual(new Set([c.want]));
      expect(log.filter((e) => e.state !== "loading"), "data-theme changed after parsing").toEqual([]);
      expect(await theme(page)).toBe(c.want);
      expect(await metaColor(page)).toBe(THEME_COLOR[c.want]);
      expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
      expect(watch.errors).toEqual([]);
      expect(await stored(page), "a start must not write the choice").toBe(c.saved);
      await toggle(page, nameFor(c.want));
    });
  }
});

describe("the toggle", () => {
  it("flips, renames itself, saves, and the reload keeps it", async () => {
    const ctx = await newContext({ scheme: "light" });
    const { page, watch } = await open(ctx);
    await press(page);
    await settled(page, "dark");
    expect(await page.getByRole("button", { name: "Switch to light mode", exact: true }).count()).toBe(1);
    expect(await stored(page)).toBe("dark");
    expect(await metaColor(page)).toBe(THEME_COLOR.dark);
    await page.reload({ waitUntil: "load" });
    expect(await theme(page)).toBe("dark");
    await press(page);
    await settled(page, "light");
    expect(await page.getByRole("button", { name: "Switch to dark mode", exact: true }).count()).toBe(1);
    expect(await stored(page)).toBe("light");
    expect(await metaColor(page)).toBe(THEME_COLOR.light);
    expect(watch.errors).toEqual([]);
  });

  it("a second tab follows the change through the storage event", async () => {
    const ctx = await newContext({ scheme: "light" });
    const a = await open(ctx);
    const b = await open(ctx);
    await press(a.page);
    await settled(a.page, "dark");
    await settled(b.page, "dark");
    expect(await b.page.getByRole("button", { name: "Switch to light mode", exact: true }).count()).toBe(1);
    expect(await metaColor(b.page)).toBe(THEME_COLOR.dark);
  });

  it("with storage blocked the press still flips and nothing throws", async () => {
    const ctx = await newContext({ scheme: "light", blockStorage: true });
    const { page, watch } = await open(ctx);
    expect(await theme(page)).toBe("light");
    await press(page);
    await settled(page, "dark");
    await press(page);
    await settled(page, "light");
    expect(watch.errors).toEqual([]);
  });

  it("reduced motion: the flip is instant (same task as the press)", async () => {
    const ctx = await newContext({ scheme: "light", reduced: true });
    const { page } = await open(ctx);
    await toggle(page);
    const r = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => /^Switch to (dark|light) mode$/.test(x.getAttribute("aria-label") ?? x.textContent ?? ""));
      b?.click();
      const h = document.documentElement;
      return { theme: h.getAttribute("data-theme"), fading: h.classList.contains("theme-vt") || h.classList.contains("theme-fade") };
    });
    expect(r).toEqual({ theme: "dark", fading: false });
  });

  it("without reduced motion the flip arrives within the 600 ms fade", async () => {
    const ctx = await newContext({ scheme: "light" });
    const { page } = await open(ctx);
    await press(page);
    await expect.poll(() => theme(page), { timeout: 1500 }).toBe("dark");
  });
});

describe("?theme= and the device", () => {
  it("?theme=dark forces dark for this view and saves nothing", async () => {
    const ctx = await newContext({ scheme: "light" });
    const { page, watch } = await open(ctx, "/?theme=dark");
    expect(await theme(page)).toBe("dark");
    expect(await metaColor(page)).toBe(THEME_COLOR.dark);
    expect(await stored(page)).toBeNull();
    expect(watch.errors).toEqual([]);
  });

  it("?theme=dark beats a saved light, which stays saved", async () => {
    const ctx = await newContext({ scheme: "light" });
    await seed(ctx, "light");
    const { page } = await open(ctx, "/?theme=dark");
    expect(await theme(page)).toBe("dark");
    expect(await stored(page)).toBe("light");
  });

  it("a device change is followed when nothing is saved", async () => {
    const ctx = await newContext({ scheme: "light" });
    const { page } = await open(ctx);
    await page.emulateMedia({ colorScheme: "dark" });
    await settled(page, "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await settled(page, "light");
    expect(await stored(page)).toBeNull();
  });

  it("a device change is ignored when a choice is saved", async () => {
    const ctx = await newContext({ scheme: "light" });
    await seed(ctx, "light");
    const { page } = await open(ctx);
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(1500);
    expect(await theme(page)).toBe("light");
  });
});

describe("print", () => {
  it("is always light, even when the page is dark", async () => {
    const ctx = await newContext({ scheme: "dark" });
    const { page } = await open(ctx);
    expect(await theme(page)).toBe("dark");
    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    const c = await page.evaluate(() => {
      const lum = (css: string) => {
        const m = css.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const [r, g, b, a = 1] = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
        return { l: (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255, a };
      };
      return { bg: lum(getComputedStyle(document.body).backgroundColor), fg: lum(getComputedStyle(document.body).color) };
    });
    if (c.bg && c.bg.a > 0) expect(c.bg.l, "print background must be light").toBeGreaterThan(0.85);
    expect(c.fg?.l ?? 0, "print text must be dark").toBeLessThan(0.35);
  });
});
