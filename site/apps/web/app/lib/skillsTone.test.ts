import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The light tone of the Skills web (phase 6j follow-up, owner's pick of 6 Dec): the --web-* tokens in styles/tokens.css
// and the rules in styles/skills.css. The demo's contrast table (design/shots/skills-tone/index.html) is the reference:
// every colour is resolved here the way the browser does (var(), color-mix in srgb) and measured.

const tokensCss = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");
const skillsCss = readFileSync(new URL("../styles/skills.css", import.meta.url), "utf8");

const raw = new Map<string, string>();
// the light values only: the dark block (inside @media not print, styles/tokens.css) repeats the names with dark values
for (const m of tokensCss.split("@media not print")[0]!.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) raw.set(m[1]!, m[2]!.trim());

type RGB = [number, number, number];
/** The value of a token as srgb 0..255, following var() and color-mix(in srgb, A p%, B). */
function resolve(v: string): RGB {
  v = v.trim();
  const ref = /^var\((--[\w-]+)\)$/.exec(v);
  if (ref) return resolve(raw.get(ref[1]!)!);
  const hex = /^#([0-9a-f]{6})$/i.exec(v);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as RGB;
  const mix = /^color-mix\(in srgb,\s*(.+?)\s+(\d+)%,\s*(.+)\)$/.exec(v);
  if (mix) {
    const a = resolve(mix[1]!);
    const b = resolve(mix[3]!);
    const p = Number(mix[2]!) / 100;
    return a.map((x, i) => x * p + b[i]! * (1 - p)) as RGB;
  }
  throw new Error(`cannot resolve ${v}`);
}
const tok = (name: string) => resolve(`var(--${name})`);
const hexOf = (c: RGB) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
const lum = (c: RGB) => {
  const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: RGB, b: RGB) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };
/** a colour laid over the panel, as the table does (the dim fills are already opaque mixes) */
const panel = () => tok("web-bg");

describe("the --web-* tokens resolve to the demo's light tone", () => {
  it("has the demo's resolved colours", () => {
    expect(hexOf(tok("web-bg"))).toBe("#dfe7e3");
    expect(hexOf(tok("web-line"))).toBe("#6b7c79");
    expect(hexOf(tok("web-line-lit"))).toBe("#9e741e");
    expect(hexOf(tok("web-dim-hub-bg"))).toBe("#d3dfdb");
    expect(hexOf(tok("web-dim-node-bg"))).toBe("#e3eae5");
    expect(hexOf(tok("web-hub-lit-bg"))).toBe("#e8a020");
    expect(hexOf(tok("web-hot-bg"))).toBe("#0f1f1a");
    expect(raw.get("--web-line-lit-w")).toBe("2.5px");
    expect(raw.get("--web-line-hot-w")).toBe("3px");
    expect(raw.get("--web-dim-opacity")).toBe("1");
  });

  it("meets AA: text 4.5:1, lines, edges and fills 3:1 (the demo's table)", () => {
    const text: [string, string, number][] = [
      ["web-me-ink", "web-me-bg", 15.4],
      ["web-hub-ink", "web-hub-bg", 10.06],
      ["web-node-ink", "web-node-bg", 15.4],
      ["web-hub-lit-ink", "web-hub-lit-bg", 7.7],
      ["web-hot-ink", "web-hot-bg", 15.4],
      ["web-dim-ink", "web-dim-hub-bg", 6.59],
      ["web-dim-ink", "web-dim-node-bg", 7.37],
    ];
    for (const [fg, bg, want] of text) {
      const r = ratio(tok(fg), tok(bg));
      expect(r, `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      expect(r).toBeCloseTo(want, 1);
    }
    const ui: [string, number][] = [
      ["web-line", 3.48], ["web-line-dim", 3.48], ["web-line-lit", 3.35], ["web-line-hot", 13.55],
      ["web-dot", 13.55], ["web-hot-bg", 13.55], ["web-me-bg", 13.55], ["web-focus-edge", 13.55],
    ];
    for (const [t, want] of ui) {
      const r = ratio(tok(t), panel());
      expect(r, `${t} on the panel`).toBeGreaterThanOrEqual(3);
      expect(r).toBeCloseTo(want, 1);
    }
  });

  it("amber alone would not carry the lit group: that is why the lit lines and edges are deeper", () => {
    expect(ratio(tok("accent"), panel())).toBeLessThan(3);
    expect(ratio(tok("web-line-lit"), panel())).toBeGreaterThan(3);
  });
});

describe("skills.css paints the web from the tokens only", () => {
  const web = skillsCss.slice(skillsCss.indexOf("the web: the section holds the screen"));
  it("keeps no dark-window colour in the web rules", () => {
    const code = web.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(code).not.toMatch(/var\(--(window|on-dark|dark)\)/);
    expect(code).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(code).not.toMatch(/stroke-opacity/);
  });
  it("has no tone switch", () => {
    expect(skillsCss + tokensCss).not.toMatch(/data-skills-tone|skillsTone/);
  });
  it("steps the other groups back by colour, not by opacity", () => {
    expect(skillsCss).toMatch(/\.web\.has-lit \.web-hub:not\(\.lit\) i \{ opacity: var\(--web-dim-opacity\)/);
  });
});
