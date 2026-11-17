import { PROJECTS, SKILLS, STORIES } from "@portfolio/content";
import { describe, expect, it } from "vitest";
import { railProgress, rovingIndex, skillItems, usedIn, usedInSay, webFits, webLayout, webMeasure, webScrollYFor, webView } from "./skillsWeb";

// Skills B "Web" (phase 6j): the demo's numbers (final-picks snapshot, src/extras.js skillsView), and the readouts.

const groups = SKILLS.map(([name, line]) => ({ name, items: skillItems(line) }));
const hubs = webLayout(groups);

describe("webLayout", () => {
  it("one hub per group on an oval (470 × 350), the first straight up, each skill a node", () => {
    expect(hubs).toHaveLength(7);
    expect(hubs[0]!.x).toBeCloseTo(0, 6);
    expect(hubs[0]!.y).toBeCloseTo(-350, 6);
    for (const h of hubs) expect((h.x / 470) ** 2 + (h.y / 350) ** 2).toBeCloseTo(1, 6);
    expect(hubs.map((h) => h.nodes.length)).toEqual(groups.map((g) => g.items.length));
    expect(hubs.reduce((n, h) => n + h.nodes.length, 0)).toBe(35);
  });
  it("the view rests a little beyond each hub (120 × 92 further out)", () => {
    expect(hubs[0]!.fx).toBeCloseTo(0, 6);
    expect(hubs[0]!.fy).toBeCloseTo(-442, 6);
  });
  it("fans a hub's skills away from the centre (the demo's radii)", () => {
    // Languages: 7 skills, fan 2.5 rad, radius 164 / 240 alternating
    const h = hubs[0]!,
      n0 = h.nodes[0]!,
      b = -Math.PI / 2 - 1.25;
    expect(n0.x).toBeCloseTo(h.x + Math.cos(b) * 164 * 1.18, 6);
    expect(n0.y).toBeCloseTo(h.y + Math.sin(b) * 164 * 0.9, 6);
    // Core: 2 skills, fan 0.52 rad, radius 150 / 226
    const core = hubs[6]!;
    expect(Math.hypot((core.nodes[1]!.x - core.x) / 1.18, (core.nodes[1]!.y - core.y) / 0.9)).toBeCloseTo(226, 6);
  });
});

describe("the held screen", () => {
  it("is H + 0.1 H + 0.2 H + 0.46 H per hub tall; the web is drawn at full size from 860 × 620", () => {
    expect(webMeasure(900, 7, 860, 768)).toEqual({ lead: 90, tail: 180, height: Math.round(900 + 90 + 180 + 7 * 900 * 0.46), zoom: 1 });
    expect(webMeasure(900, 7, 860, 768).height).toBe(4068); // measured in the demo at 1440 × 900
    expect(webMeasure(800, 7, 657, 672).height).toBe(3616); // and at 1100 × 800
    expect(webMeasure(800, 7, 657, 672).zoom).toBeCloseTo(0.764, 3); // "drawn at 77%"
  });
  it("falls back to the list when the group does not fit or the web is under 520 px wide", () => {
    expect(webFits(300, 600, 860)).toBe(true);
    expect(webFits(601.5, 600, 860)).toBe(false);
    expect(webFits(300, 600, 519)).toBe(false);
  });
  it("rests on the centre first, then moves hub to hub and lights each", () => {
    const H = 900,
      m = webMeasure(H, 7, 860, 768),
      span = m.height - H - m.lead - m.tail;
    const at = (t: number) => webView(-(m.lead + (t / 7) * span), m.height, H, m, hubs, 860, 768);
    expect(at(0).byScroll).toBe(-1);
    expect(at(0).cam).toBe("translate3d(430.0px, 384.0px, 0) scale(1.000)");
    expect(at(0.2).byScroll).toBe(-1); // on the way to the first hub
    expect(at(0.5).byScroll).toBe(0); // past half way there
    expect(at(0.9).byScroll).toBe(0);
    expect(at(0.9).cam).toBe(`translate3d(430.0px, ${(384 + 442).toFixed(1)}px, 0) scale(1.000)`);
    expect(at(3.3).byScroll).toBe(2);
    expect(at(3.9).byScroll).toBe(3);
    expect(at(7).byScroll).toBe(6);
  });
  it("a focused group's scroll position lights that group", () => {
    const H = 900,
      m = webMeasure(H, 7, 860, 768);
    for (let g = 0; g < 7; g++) {
      const y = webScrollYFor(g, 7, 1000, m.height, H, m);
      expect(webView(1000 - y, m.height, H, m, hubs, 860, 768).byScroll).toBe(g);
    }
  });
});

describe("Used in", () => {
  const say = (t: string) => usedInSay(usedIn(t, PROJECTS, STORIES), "G");
  it("names the projects whose stack or build list has the skill", () => {
    expect(say("Node.js")).toMatch(/^Used in: /);
    expect(usedIn("Node.js", PROJECTS, STORIES)).toEqual(expect.arrayContaining(["Social Media Web App", "Food Delivery App"]));
    expect(usedIn("FastAPI", PROJECTS, STORIES)).toContain("NoteBase");
  });
  it("React.js is not React Native", () => {
    expect(usedIn("React.js", PROJECTS, STORIES)).not.toContain("Food Delivery App");
    expect(usedIn("React Native", PROJECTS, STORIES)).toContain("Food Delivery App");
  });
  it("adds the Experience stories by their chips; ELOKA comes from its story only (no longer a project)", () => {
    expect(usedIn("Playwright", PROJECTS, STORIES)).toContain("Bank statements");
    expect(PROJECTS.map((p) => p.short)).not.toContain("ELOKA");
    expect(usedIn("Spring Boot", PROJECTS, STORIES)).toEqual(["ELOKA"]);
    const stories = [{ gate: "ELOKA", chips: ["Spring Boot"] }, { gate: "Credentials", chips: ["Python"] }];
    expect(usedIn("Spring Boot", [], stories)).toEqual(["ELOKA"]);
    expect(usedIn("Python", [], stories)).toEqual(["Credentials"]);
  });
  it("says the group's name where the content names no place", () => {
    expect(say("Data Structures and Algorithms")).toBe("G");
  });
});

describe("keyboard inside a hub", () => {
  it("arrows walk the group and wrap; Home and Escape go to the hub; End to the last skill", () => {
    expect(rovingIndex("ArrowRight", 0, 8)).toBe(1);
    expect(rovingIndex("ArrowDown", 7, 8)).toBe(0);
    expect(rovingIndex("ArrowLeft", 0, 8)).toBe(7);
    expect(rovingIndex("ArrowUp", 3, 8)).toBe(2);
    expect(rovingIndex("Home", 5, 8)).toBe(0);
    expect(rovingIndex("Escape", 5, 8)).toBe(0);
    expect(rovingIndex("End", 0, 8)).toBe(7);
    expect(rovingIndex("Tab", 0, 8)).toBeNull();
    expect(rovingIndex("Enter", 0, 8)).toBeNull();
  });
});

describe("the list's token", () => {
  it("reaches a row's dot as that dot passes 64% of the screen; reduced motion: at the end", () => {
    expect(railProgress(900 * 0.64, 500, 900, false)).toBe(0);
    expect(railProgress(900 * 0.64 - 250, 500, 900, false)).toBe(0.5);
    expect(railProgress(-1000, 500, 900, false)).toBe(1);
    expect(railProgress(2000, 500, 900, true)).toBe(1);
  });
});
