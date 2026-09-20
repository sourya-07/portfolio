import { expect, it } from "vitest";
import * as content from "./index";

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}

const all = strings({ ...content });

// Owner's company tools and the report header number must never appear on the site.
const DENY = [/URN/, /ekodb/i, /querygate/i, /3scale/i, /reply3/i, /creds_share/i, /server_issue_reply/i, /eps-ops-integration/i, /Desktop\/ELOKA/i];

it("has no deny-listed word in any content string", () => {
  expect(all.length).toBeGreaterThan(100);
  for (const s of all) for (const re of DENY) expect(s, `"${s}" matches ${re}`).not.toMatch(re);
});

it("keeps the ELOKA story exactly as approved (title and chips from the demo, text from docs/eloka-content.md)", () => {
  const e = content.STORIES[4];
  expect(e.gate).toBe("ELOKA");
  expect(e.title).toBe("ELOKA, a white-label portal for money transfer, bill payments and more");
  expect(e.text).toBe(
    "ELOKA lets a business offer financial services such as money transfer (DMT) and bill payments (BBPS) under its own brand. I build its partner platform: one Spring Boot service split into 18 strict modules, covering sign-up, identity checks, credit eligibility, a staff review console, field visits, e-signed agreements, payments and a double-entry ledger, with privacy built in from the first step.",
  );
  expect(e.chips).toEqual(["650+ tests", "Java, Spring Boot", "Next.js, TypeScript"]);
});

it("has five stories, three projects, five areas, four gate words", () => {
  expect(content.STORIES).toHaveLength(5);
  expect(content.PROJECTS.map((p) => p.slug)).toEqual(["social", "food", "notebase"]);
  expect(content.AREAS).toHaveLength(5);
  expect(content.GATE_WORDS).toEqual(["Received", "Checked", "Queued", "Sent"]);
  expect(content.IDENTITY.email).toBe("souryagupta2005@gmail.com");
});

// Owner, 6 Dec: ELOKA is no longer a project (it stays an Experience story). Three cards: NoteBase spans the row again.
it("has no ELOKA project, NoteBase wide again and the three-project intro", () => {
  expect(content.projectBySlug("eloka")).toBeUndefined();
  expect(content.MAPS.eloka).toBeUndefined();
  expect(content.CHAPTER_WORDS.eloka).toBeUndefined();
  expect(content.PROJECTS.filter((p) => content.isWide(p)).map((p) => p.slug)).toEqual(["notebase"]);
  expect(content.PROJECTS.some((p) => p.modules || p.note)).toBe(false);
  expect(content.IDENTITY.work.intro).toBe(
    "Three things I built end to end: a social platform, a food delivery app and an AI knowledge base.",
  );
});

it("has a module map for every project, a core plus 5–6 boxes, and an outlined chapter word from its title", () => {
  expect(content.MAP_NOTE).toBe("How it’s built — a sketch, not a screenshot.");
  expect(content.PROJECT_WORDS.howBuilt).toBe("How it’s built");
  expect(content.PROJECT_WORDS.viewProject).toBe("View project");
  for (const p of content.PROJECTS) {
    const m = content.MAPS[p.slug];
    expect(m, p.slug).toBeDefined();
    expect(m!.nodes.length).toBeGreaterThanOrEqual(6);
    expect(m!.nodes.length).toBeLessThanOrEqual(7);
    const word = content.CHAPTER_WORDS[p.slug];
    expect(p.title, p.slug).toContain(word);
  }
  expect(content.MAPS.notebase!.shape).toBe("chain");
  expect(content.MAPS.social!.nodes[0]).toEqual(["Platform core", "React · Node.js · MongoDB"]);
  expect(Object.keys(content.MAPS)).toEqual(["social", "food", "notebase"]);
  // the phase 6i words use curly quotes, never straight ones
  for (const s of strings([content.PROJECTS, content.MAPS, content.MAP_NOTE, content.PROJECT_WORDS, content.CHAPTER_WORDS])) expect(s, s).not.toMatch(/'/);
});

// The Skills web is built for seven groups: apps/web/app/styles/skills.css gives the held screen 452vh before the script
// measures it (H + 0.1 H + 0.2 H + 7 × 0.46 H) and numbers each written-out group " / 07". Change those with this.
it("has seven skill groups (skills.css: 452vh and \" / 07\")", () => {
  expect(content.SKILLS).toHaveLength(7);
});
