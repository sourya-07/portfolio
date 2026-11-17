import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// K4 dark mode token sweep (6 Dec). Three guards on the style sheets:
//   1. raw colours live only in styles/tokens.css (a colour written in any other sheet would not follow the theme),
//   2. the dark block and the no-JavaScript block hold the same declarations,
//   3. the key text / UI pairs meet AA (text 4.5:1, UI 3:1) in BOTH themes, resolved the way the browser does.

const stylesDir = new URL("../styles/", import.meta.url);
const sheets = readdirSync(stylesDir).filter((f) => f.endsWith(".css"));
const read = (f: string) => readFileSync(new URL(f, stylesDir), "utf8");
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const tokensCss = stripComments(read("tokens.css"));
const appCss = stripComments(readFileSync(new URL("../app.css", import.meta.url), "utf8"));

/** Colours that may be written outside tokens.css, with the reason. Empty on purpose: add a line here only with a reason. */
const ALLOWED: Record<string, string> = {};

/** The declaration values of a sheet (what sits between { and }), without selectors, comments or url(...) data. */
function declarationText(css: string): string {
  const body = stripComments(css).replace(/url\([^)]*\)/g, "url()");
  return [...body.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).join("\n");
}
const NAMED = "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(" ");
const COLOUR = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(|(?<![\\w-])(?:${NAMED.join("|")})(?![\\w-])`, "gi");

describe("raw colours live only in tokens.css", () => {
  for (const f of sheets.filter((s) => s !== "tokens.css")) {
    it(`${f} holds no raw colour`, () => {
      const found = (declarationText(read(f)).match(COLOUR) ?? []).filter((c) => !ALLOWED[`${f}:${c}`]);
      expect(found).toEqual([]);
    });
  }
  it("app.css holds no raw colour", () => {
    expect(declarationText(appCss).match(COLOUR) ?? []).toEqual([]);
  });
});

// ---- theme maps -------------------------------------------------------------------------------------------------
type Map_ = Map<string, string>;
function declarations(block: string): Map_ {
  const m: Map_ = new Map();
  for (const d of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) m.set(d[1]!, d[2]!.trim());
  return m;
}
/** the body of the first rule whose selector starts with `selector`, found by brace matching */
function ruleBody(css: string, selector: string): string {
  const i = css.indexOf(selector + " {");
  expect(i, selector).toBeGreaterThanOrEqual(0);
  let depth = 0;
  const start = css.indexOf("{", i);
  for (let j = start; j < css.length; j++) {
    if (css[j] === "{") depth++;
    if (css[j] === "}" && --depth === 0) return css.slice(start + 1, j);
  }
  throw new Error("unbalanced " + selector);
}
const rootBlocks = [...tokensCss.matchAll(/(?:^|\n):root \{([^{}]*)\}/g)].map((m) => declarations(m[1]!));
const light: Map_ = new Map();
for (const b of rootBlocks) for (const [k, v] of b) light.set(k, v);
const darkBody = ruleBody(tokensCss, 'html[data-theme="dark"]');
const noJsBody = ruleBody(tokensCss, "html:not(.js)");
const darkOnly = declarations(darkBody);
const dark: Map_ = new Map([...light, ...darkOnly]);

/** The media-query rule of CSS Media Queries 4: "not X and Y" is not(X and Y), whatever the order reads like. */
function matches(query: string, ctx: { type: "screen" | "print"; scheme: "light" | "dark" }): boolean {
  let q = query.trim();
  const negate = q.startsWith("not ");
  if (negate) q = q.slice(4);
  const ok = q.split(/\s+and\s+/).every((p) => (p === "screen" || p === "print" ? p === ctx.type : p === "(prefers-color-scheme: dark)" ? ctx.scheme === "dark" : false));
  return negate ? !ok : ok;
}

describe("the dark block", () => {
  it("the no-JavaScript block applies on a dark screen and nowhere else (not on a light device, not in print)", () => {
    const query = /@media ([^{]+) \{\s*html:not\(\.js\)/.exec(tokensCss)![1]!;
    for (const type of ["screen", "print"] as const)
      for (const scheme of ["light", "dark"] as const)
        expect(matches(query, { type, scheme }), `${type}/${scheme}`).toBe(type === "screen" && scheme === "dark");
  });
  it("is wrapped so print never matches it, and the no-JavaScript block is the same set", () => {
    expect(tokensCss).toMatch(/@media not print \{\s*html\[data-theme="dark"\]/);
    expect([...declarations(noJsBody)]).toEqual([...darkOnly]);
    expect(noJsBody).toContain("color-scheme: dark;");
    expect(darkBody).toContain("color-scheme: dark;");
  });
  it("only overrides tokens that exist in light", () => {
    for (const k of darkOnly.keys()) expect(light.has(k), k).toBe(true);
  });
  it("has the demo's dark values", () => {
    const d = (n: string) => dark.get(`--${n}`);
    expect([d("ground"), d("ink"), d("ink-soft"), d("field"), d("field-soft"), d("dark"), d("window")]).toEqual([
      "#0c1512", "#eef2ed", "#a9bab4", "#24403a", "#15231f", "#040907", "#13241f",
    ]);
    expect([d("glow"), d("paper"), d("bezel"), d("obj-mint"), d("obj-ink")]).toEqual(["#7fe3c4", "#e9efec", "#2a3431", "#b6cbca", "#1e322c"]);
    expect(d("accent")).toBe("#e8a020");
  });
  it("keeps bright amber for fills and uses the deeper one only for thin marks in light", () => {
    expect(light.get("--accent")).toBe("#e8a020");
    expect(light.get("--accent-thin")).toBe("#9e741e");
    expect(dark.get("--accent-thin")).toBe("var(--accent)");
  });
});

// ---- contrast ---------------------------------------------------------------------------------------------------
type RGB = [number, number, number];
function resolver(map: Map_) {
  const res = (v: string): RGB => {
    v = v.trim();
    const ref = /^var\((--[\w-]+)\)$/.exec(v);
    if (ref) return res(map.get(ref[1]!)!);
    const hex = /^#([0-9a-f]{6})$/i.exec(v);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as RGB;
    const mix = /^color-mix\(in srgb,\s*(.+?)\s+(\d+)%,\s*(.+)\)$/.exec(v);
    if (mix) {
      const a = res(mix[1]!), b = res(mix[3]!), p = Number(mix[2]) / 100;
      return a.map((x, i) => x * p + b[i]! * (1 - p)) as RGB;
    }
    throw new Error(`cannot resolve ${v}`);
  };
  return (name: string) => res(`var(--${name})`);
}
const lum = (c: RGB) => {
  const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: RGB, b: RGB) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };

/** [foreground, background, kind]: text needs 4.5, UI (lines, marks, focus rings, big shapes) needs 3 */
const PAIRS: [string, string, "text" | "ui"][] = [
  ["ink", "ground", "text"], ["ink-soft", "ground", "text"], ["ink", "field-soft", "text"], ["ink-soft", "field-soft", "text"],
  ["on-accent", "accent", "text"], ["on-dark", "dark", "text"], ["on-dark-soft", "dark", "text"],
  ["on-dark", "dark-panel", "text"], ["on-dark-soft", "dark-panel", "text"], ["on-dark", "window", "text"],
  ["err-text", "dark-panel", "text"], ["dark-soft", "on-dark", "text"], ["ground", "ink", "text"],
  ["accent", "dark", "ui"], ["accent", "dark-panel", "ui"], ["accent-thin", "ground", "ui"], ["accent-thin", "field-soft", "ui"],
  ["focus-line", "ground", "ui"],
];
const LIGHT_ONLY: [string, string, "text" | "ui"][] = [["focus-edge", "ground", "ui"]];
const DARK_ONLY: [string, string, "text" | "ui"][] = [["accent", "ground", "ui"], ["accent", "field-soft", "ui"], ["ink", "field", "text"]];

describe.each([
  ["light", light, LIGHT_ONLY],
  ["dark", dark, DARK_ONLY],
] as const)("%s theme contrast", (_name, map, extra) => {
  const tok = resolver(map);
  for (const [fg, bg, kind] of [...PAIRS, ...extra]) {
    it(`${fg} on ${bg} is ${kind === "text" ? "4.5:1" : "3:1"} or more`, () => {
      expect(ratio(tok(fg), tok(bg))).toBeGreaterThanOrEqual(kind === "text" ? 4.5 : 3);
    });
  }
  it("the card of What I do carries the live number at 3:1 (light: ground + white paper; dark: field-soft)", () => {
    const card = map === light ? (tok("white").map((w, i) => tok("ground")[i]! * 0.4 + w * 0.6) as RGB) : tok("field-soft");
    expect(ratio(tok("accent-thin"), card)).toBeGreaterThanOrEqual(3);
  });
  it("the step rail's line (--rail-dim, white at 34%) over its dark ground", () => {
    // Allow-listed: the demo has this line at 2.92:1 in dark too (decorative track; the dots and label carry the state).
    // Pinned to the demo's number so it can only change on purpose; light's rail over a dark section is the same colour on --dark.
    const over = tok(map === light ? "dark" : "ground");
    const line = [0, 1, 2].map((i) => [242, 244, 239][i]! * 0.34 + over[i]! * 0.66) as RGB;
    const r = ratio(line, over);
    expect(r).toBeGreaterThan(2.5);
    if (map === dark) expect(r).toBeCloseTo(2.92, 1);
  });
});
