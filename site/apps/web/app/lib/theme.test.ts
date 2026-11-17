import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { FLAGS_SCRIPT } from "./headScript";
import {
  decideStart,
  decideTheme,
  otherTheme,
  THEME_COLOR,
  THEME_HEAD_SCRIPT,
  themeForLook,
  themeFromQuery,
  toggleLabel,
  type Theme,
} from "./theme";

// Dark mode (phase 6k, K3): the rule (docs/plans/DARK-MODE.md K.2) and the head-script parity (K.11).

describe("decideTheme", () => {
  const cases: [unknown, boolean, Theme][] = [
    [null, false, "light"],
    [null, true, "dark"],
    ["light", false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["dark", true, "dark"],
    ["junk", false, "light"],
    ["junk", true, "dark"],
  ];
  it.each(cases)("choice %j, device dark %s -> %s", (choice, deviceDark, want) => {
    expect(decideTheme({ choice, deviceDark })).toBe(want);
  });

  it("ignores every value that is not exactly light or dark", () => {
    for (const choice of ["", "Dark", " dark", "LIGHT", "auto", "device", undefined, 1, {}, true]) {
      expect(decideTheme({ choice, deviceDark: true })).toBe("dark");
      expect(decideTheme({ choice, deviceDark: false })).toBe("light");
    }
  });
});

describe("the small helpers", () => {
  it("reads ?theme= only as an exact light or dark parameter", () => {
    expect(themeFromQuery("?theme=dark")).toBe("dark");
    expect(themeFromQuery("?theme=light")).toBe("light");
    expect(themeFromQuery("?tier=high&theme=dark")).toBe("dark");
    expect(themeFromQuery("?theme=light&tier=high")).toBe("light");
    expect(themeFromQuery("")).toBeNull();
    expect(themeFromQuery("?theme=darker")).toBeNull();
    expect(themeFromQuery("?theme=blue")).toBeNull();
    expect(themeFromQuery("?mytheme=dark")).toBeNull();
    expect(themeFromQuery("?themes=dark")).toBeNull();
  });

  it("has dark only for the Mint look", () => {
    expect(themeForLook("mint", "dark")).toBe("dark");
    expect(themeForLook("night", "dark")).toBe("light");
    expect(themeForLook(null, "dark")).toBe("light");
    expect(themeForLook("signal", "light")).toBe("light");
  });

  it("names the pill by what a press does (the demo's words)", () => {
    expect(otherTheme("light")).toBe("dark");
    expect(otherTheme("dark")).toBe("light");
    expect(toggleLabel("light")).toBe("Switch to dark mode");
    expect(toggleLabel("dark")).toBe("Switch to light mode");
  });

  it("orders the start rule: ?theme=, then the saved choice, then the device", () => {
    expect(decideStart({ stored: "light", search: "?theme=dark", deviceDark: false, look: "mint" })).toEqual({ theme: "dark", choice: "dark" });
    expect(decideStart({ stored: "light", search: "", deviceDark: true, look: "mint" })).toEqual({ theme: "light", choice: "light" });
    expect(decideStart({ stored: "junk", search: "", deviceDark: true, look: "mint" })).toEqual({ theme: "dark", choice: "device" });
    expect(decideStart({ stored: "dark", search: "", deviceDark: false, look: "night" })).toEqual({ theme: "light", choice: "dark" });
  });
});

// ---------- head-script parity: the real FLAGS_SCRIPT text, run in a fake page, against decideStart() ----------

const THROWS = Symbol("storage blocked");

type Page = { attrs: Map<string, string>; classes: Set<string>; meta: Map<string, string>; metas: number; firstInHead: boolean; reads: string[] };

/**
 * Runs FLAGS_SCRIPT's real text in a fresh context with fake globals (no DOM needed) and returns what it left on <html>
 * and the theme-color meta it added (React's two fixed tags with media are not in this fake head: the script never
 * reads them).
 */
function runHead({ stored, search, deviceDark, look }: { stored: unknown; search: string; deviceDark: boolean; look: string | null }): Page {
  const attrs = new Map<string, string>();
  if (look !== null) attrs.set("data-look", look);
  const classes = new Set<string>();
  const meta = new Map<string, string>();
  let metas = 0;
  let firstInHead = false;
  const headFirst = { existing: true };
  const reads: string[] = [];
  const documentElement = {
    getAttribute: (n: string) => attrs.get(n) ?? null,
    setAttribute: (n: string, v: string) => void attrs.set(n, String(v)),
    classList: { add: (...c: string[]) => c.forEach((x) => classes.add(x)), contains: (c: string) => classes.has(c) },
  };
  const document = {
    documentElement,
    head: {
      firstChild: headFirst,
      insertBefore: (el: { tag?: string }, before: unknown) => {
        if (el.tag === "meta") {
          metas++;
          firstInHead = before === headFirst;
        }
      },
    },
    querySelector: () => null,
    createElement: (tag: string) =>
      tag === "meta" ? { tag, setAttribute: (n: string, v: string) => void meta.set(n, String(v)) } : { getContext: () => null },
  };
  const localStorage = {
    getItem: (k: string) => {
      reads.push(k);
      if (stored === THROWS) throw new Error("SecurityError");
      return stored;
    },
  };
  const matchMedia = (q: string) => ({ matches: q === "(prefers-color-scheme: dark)" ? deviceDark : false });
  runInNewContext(FLAGS_SCRIPT, {
    document,
    location: { search, hash: "" },
    localStorage,
    matchMedia,
    history: {},
    navigator: {},
    performance: { getEntriesByType: () => [{ type: "navigate" }] },
  });
  return { attrs, classes, meta, metas, firstInHead, reads };
}

describe("head script parity (FLAGS_SCRIPT vs decideStart)", () => {
  const storedValues: unknown[] = [null, "light", "dark", "junk", "", "Dark", THROWS];
  const searches = ["", "?theme=light", "?theme=dark", "?theme=blue", "?theme=darker", "?themes=dark", "?tier=high&theme=dark", "?theme=light&noload=1"];
  const looks = ["mint", "night", null];

  it("gives the same theme, choice and bar colour for every input", () => {
    let n = 0;
    for (const stored of storedValues)
      for (const deviceDark of [false, true])
        for (const search of searches)
          for (const look of looks) {
            const page = runHead({ stored, search, deviceDark, look });
            const want = decideStart({ stored: stored === THROWS ? null : stored, search, deviceDark, look });
            const label = JSON.stringify({ stored: String(stored), deviceDark, search, look });
            expect(page.attrs.get("data-theme"), label).toBe(want.theme);
            expect(page.attrs.get("data-theme-choice"), label).toBe(want.choice);
            expect(page.meta.get("content"), label).toBe(THEME_COLOR[want.theme]);
            expect(page.meta.get("name"), label).toBe("theme-color");
            expect(page.meta.has("media"), label).toBe(false);
            expect(page.metas, label).toBe(1);
            expect(page.firstInHead, label).toBe(true);
            n++;
          }
    expect(n).toBe(storedValues.length * 2 * searches.length * looks.length);
  });

  it("covers the four start cases of the e2e plan (device light/dark x saved/none)", () => {
    expect(runHead({ stored: null, search: "", deviceDark: false, look: "mint" }).attrs.get("data-theme")).toBe("light");
    expect(runHead({ stored: null, search: "", deviceDark: true, look: "mint" }).attrs.get("data-theme")).toBe("dark");
    expect(runHead({ stored: "light", search: "", deviceDark: true, look: "mint" }).attrs.get("data-theme")).toBe("light");
    expect(runHead({ stored: "dark", search: "", deviceDark: false, look: "mint" }).attrs.get("data-theme")).toBe("dark");
  });

  it("reads only the one key, survives blocked storage, and keeps the other flags working", () => {
    const page = runHead({ stored: THROWS, search: "?motion=reduced", deviceDark: true, look: "mint" });
    expect(page.reads).toEqual(["theme"]);
    expect(page.attrs.get("data-theme")).toBe("dark");
    expect([...page.classes]).toEqual(expect.arrayContaining(["js", "scroll-js", "rm", "stacked"]));
  });

  it("sets the theme as the script's first step and stays one plain script", () => {
    expect(FLAGS_SCRIPT.startsWith(`(function(){var d=document.documentElement,q=location.search;${THEME_HEAD_SCRIPT}d.classList.add(`)).toBe(true);
    expect(FLAGS_SCRIPT).not.toMatch(/<\/script/i);
    expect(FLAGS_SCRIPT).not.toContain("localStorage.setItem"); // nothing is saved before a press
  });
});
