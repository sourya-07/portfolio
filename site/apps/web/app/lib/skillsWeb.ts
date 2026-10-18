// Skills B "Web" and the A-style list (phase 6j): the pure parts, ported with the demo's numbers
// (final-picks snapshot, src/extras.js `skillsView`). No DOM here; lib/skills.client.ts draws with these.

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const ease3 = (t: number): number => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export interface WebNode {
  t: string;
  x: number;
  y: number;
}
export interface WebHub {
  name: string;
  x: number;
  y: number;
  /** The point the view rests on for this hub: a little beyond it, away from the centre. */
  fx: number;
  fy: number;
  nodes: WebNode[];
}

/** The web, laid out once: the centre at 0,0, the hubs on an oval, each hub's skills fanned away from the centre. */
export function webLayout(groups: readonly { name: string; items: readonly string[] }[]): WebHub[] {
  const N = groups.length;
  return groups.map((g, i) => {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2,
      x = Math.cos(a) * 470,
      y = Math.sin(a) * 350,
      m = g.items.length;
    const fan = Math.min(2.5, 0.52 * (m - 1));
    const nodes = g.items.map((t, k) => {
      const b = a + (m > 1 ? (k / (m - 1) - 0.5) * fan : 0),
        r = 150 + (k % 2) * 76 + (m > 5 ? 14 : 0);
      return { t, x: x + Math.cos(b) * r * 1.18, y: y + Math.sin(b) * r * 0.9 };
    });
    return { name: g.name, x, y, nodes, fx: x + Math.cos(a) * 120, fy: y + Math.sin(a) * 92 };
  });
}

/** The slow drift of a hub (i) or of skill k of hub i: duration and delay in seconds (the demo's spread). */
export const hubDrift = (i: number): [number, number] => [6 + (i % 3), -i];
export const nodeDrift = (i: number, k: number): [number, number] => [5 + ((i * 7 + k * 3) % 5), -((i * 5 + k * 2) % 7)];

/** "Python, JavaScript" → ["Python", "JavaScript"]. */
export const skillItems = (line: string): string[] => line.split(", ");

// ----- "Used in: …": only what the site's content says (project stacks and what was built; the Eko stories' chips) -----
const base = (t: string) => t.toLowerCase().replace(/\.js$/, "");
function has(hay: string, t: string): boolean {
  const b = base(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(^|[^a-z])" + b + (b === "react" ? "(?! native)" : "") + "([^a-z]|$)").test(hay);
}

export interface UsedInProject {
  short: string;
  stack: string;
  tags: string;
  built: readonly string[];
}
export interface UsedInStory {
  gate: string;
  chips: readonly string[];
}

/** Where a skill was used: the projects whose stack, tags or build list name it, then the Experience stories whose chips
 *  do. ELOKA is named only through its story (owner, 6 Dec: no longer a project). */
export function usedIn(t: string, projects: readonly UsedInProject[], stories: readonly UsedInStory[]): string[] {
  return projects
    .filter((p) => has(`${p.stack} ${p.tags} ${p.built.join(" ")}`.toLowerCase(), t))
    .map((p) => p.short)
    .concat(stories.filter((s) => has(s.chips.join(" ").toLowerCase(), t)).map((s) => s.gate));
}

/** What a skill's readout says: where it was used, or its group's name when the content names no place. */
export const usedInSay = (used: readonly string[], group: string): string => (used.length ? "Used in: " + used.join(", ") : group);

// ----- the held screen -----
export interface WebMeasure {
  lead: number;
  tail: number;
  /** The tall box's height (px): the screen, the rests before and after, and 0.46 of a screen per hub. */
  height: number;
  /** How large the web is drawn: 1 on a wide screen, less where the window is smaller than 860 × 620. */
  zoom: number;
}
export function webMeasure(H: number, n: number, vw: number, vh: number): WebMeasure {
  const lead = H * 0.1,
    tail = H * 0.2;
  return { lead, tail, height: Math.round(H + lead + tail + n * H * 0.46), zoom: Math.min(1, vw / 860, vh / 620) };
}

/** The web is shown only where the written-out group fits the held screen and the window is at least 520 px wide. */
export const webFits = (listH: number, room: number, webW: number): boolean => !(listH > room + 1 || webW < 520);

export interface WebView {
  /** CSS transform of the world: the view moves from the centre to the first hub, then hub to hub. */
  cam: string;
  /** The group the scroll has reached (-1: none yet, the view rests on the centre). */
  byScroll: number;
}
/** The view for the tall box's top (r.top) and height; the view rests on each hub for a moment. */
export function webView(top: number, height: number, H: number, m: WebMeasure, hubs: readonly WebHub[], vw: number, vh: number): WebView {
  const N = hubs.length;
  const t = clamp01((-top - m.lead) / Math.max(1, height - H - m.lead - m.tail)) * N,
    i = Math.min(N - 1, Math.floor(t)),
    k = ease3(clamp01((t - i - 0.1) / 0.55));
  const from = i ? hubs[i - 1]! : { fx: 0, fy: 0 },
    to = hubs[i]!;
  const cam = `translate3d(${(vw / 2 - lerp(from.fx, to.fx, k) * m.zoom).toFixed(1)}px, ${(vh / 2 - lerp(from.fy, to.fy, k) * m.zoom).toFixed(1)}px, 0) scale(${m.zoom.toFixed(3)})`;
  return { cam, byScroll: t <= 0.02 ? -1 : k > 0.5 ? i : i - 1 };
}

/** Where the page must be for group g to be lit (keyboard focus on one of its hubs or skills). */
export const webScrollYFor = (g: number, n: number, pageTop: number, height: number, H: number, m: WebMeasure): number =>
  pageTop + m.lead + ((g + 0.8) / n) * (height - H - m.lead - m.tail);

// ----- keyboard: the hubs are the tab stops; the arrow keys walk the focused hub's own skills -----
/**
 * The index to focus inside one group (0 = its hub, 1.. = its skills) after a key, or null when the key is not one of
 * these: Arrow Right / Down next, Arrow Left / Up previous (both wrap), Home and Escape the hub, End the last skill.
 */
export function rovingIndex(key: string, at: number, count: number): number | null {
  if (count < 1) return null;
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return (at + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return (at - 1 + count) % count;
    case "Home":
    case "Escape":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

// ----- the A-style list: the groups hang on a line and a job token rides down it with the scroll -----
/** How far down the line the token is (0..1): it reaches each row's dot as that dot passes 64% of the screen. */
export const railProgress = (dotTop: number, railH: number, H: number, reduced: boolean): number =>
  reduced ? 1 : clamp01((H * 0.64 - dotTop) / Math.max(1, railH));
