import { type BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight, InstancedMesh, Material, Mesh, type Object3D, PerspectiveCamera, Points, Scene, Vector2 } from "three";
import { describe, expect, it } from "vitest";
import { buildAvatar, POSES } from "../three/avatar.client";
import { COMPANION } from "../three/companion.client";
import { buildDark } from "../three/dark.client";
import { buildGlassB } from "../three/glassB.client";
import { GLASS_COLORS, glassColors } from "../three/glassPalette.client";
import { glassHexEdge, glassPattern, glassTiles, type GlassBreak, type GlassView } from "../three/glassShared.client";
import { buildHero } from "../three/hero.client";
import { companionFits, COMPANION_MIN_PAD, PAGE_IDS } from "../three/pipeline.client";
import { TECH } from "../three/tech.client";
import { LoopColor, TILE } from "../three/tiles.client";
import { disposeTree, type Palette } from "../three/tokens.client";
import { GLASS, glassShift, stretchRun } from "./glass";

// Phase 6h (Pipeline loop, tunnel icons, glass break, companion): the parts that build or compute without a GPU or a
// page. The tiles' mark picture needs a 2D canvas, so the icons and the loop itself are checked in a browser.

const pal: Palette = {
  ground: "#f2f4ef",
  ink: "#0f1f1a",
  field: "#b6cbca",
  accent: "#e8a020",
  dark: "#07100d",
  window: "#10201b",
  onDark: "#f2f4ef",
  paper: "#fbfbf8",
};

describe("glass numbers (lib/glass.ts)", () => {
  it("are look B's (demo GLASS_LOOKS.b): a 720vh run, progress stretched by (720 - 100) / (620 - 100), the hit at 1.035", () => {
    expect(GLASS.vh).toBe(720);
    expect(GLASS.stretch).toBeCloseTo(620 / 520, 12);
    expect(GLASS.extra).toBeCloseTo(620 / 520 - 1, 12);
    expect(GLASS.hit).toBe(1.035);
    expect(Object.keys(GLASS).sort()).toEqual(["extra", "hit", "stretch", "vh"]); // no other look's numbers are left
  });
  it("the run is 720vh with the glass in styles/loop.css and 620vh without it in styles/run.css; the colours match", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(new URL("../styles/loop.css", import.meta.url), "utf8"),
      run = readFileSync(new URL("../styles/run.css", import.meta.url), "utf8");
    expect(css).toContain('html[data-glass="on"]:not(.rm) .run { height: 720vh; }');
    expect(css).not.toMatch(/670vh|data-glass-look/);
    expect(run).toContain(".run { position: relative; height: 620vh; }");
    // the glass colours (phase 6k: with every other colour in styles/tokens.css): each light custom property holds the
    // value of the palette table, and no other is left
    const tokens = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8"),
      light = tokens.slice(0, tokens.indexOf("@media"));
    for (const [name, value] of Object.values(GLASS_COLORS)) expect(light).toMatch(new RegExp(`${name}: ${value};`));
    expect(light.match(/--glass-[a-z-]+:/g)).toHaveLength(Object.keys(GLASS_COLORS).length);
    expect(css).not.toMatch(/--glass-[a-z-]+:/);
    expect(glassColors().glow).toBe("#5cbeb0"); // no document (the tests): the table's own values
  });
  it("stretches the run only with the glass on and never with reduced motion", () => {
    expect(stretchRun(0.5, true, false)).toBeCloseTo(0.5 * GLASS.stretch, 12);
    expect(stretchRun(0.5, false, false)).toBe(0.5);
    expect(stretchRun(0.37, true, true)).toBe(0.37);
    // everything before the break happens where it did: the same scroll in pixels gives the same progress
    const H = 900,
      run = (vh: number) => (vh / 100) * H - H;
    const y = 0.6 * run(620);
    expect(stretchRun(y / run(720), true, false)).toBeCloseTo(0.6, 12);
  });
  it("taking the glass back moves the view only past the plain run's end, by at most the screen the run lost", () => {
    const H = 900,
      after = 6.2 * H,
      lost = 1.0 * H;
    expect(glassShift(500, after, lost, H)).toBe(0); // above the run
    expect(glassShift(-3000, after, lost, H)).toBe(0); // inside: the stretched progress equals the plain one
    expect(glassShift(-(after - H) - 200, after, lost, H)).toBe(200); // in the added part
    expect(glassShift(-20000, after, lost, H)).toBe(lost); // below the run: the whole screen
  });
});

describe("tunnel icon marks (three/tech.client.ts)", () => {
  it("has the demo's 35 one-tone marks, each one SVG path, filling the 7 x 5 picture", () => {
    expect(TECH.length).toBe(35);
    expect(TILE.cols * TILE.rows).toBe(TECH.length);
    for (const [name, d] of TECH) {
      expect(name.length).toBeGreaterThan(0);
      expect(d).toMatch(/^[Mm][\d.-]/);
    }
    expect(new Set(TECH.map(([n]) => n)).size).toBe(35);
  });
});

describe("loop colour (three/tiles.client.ts LoopColor)", () => {
  const C = LoopColor;
  const ground = C.parse(pal.ground),
    dark = C.parse(pal.dark);
  const onLight = [C.parse("#3d4c47"), C.parse(pal.ink)],
    onDark = [C.parse("#a9bab4"), C.parse(pal.onDark)];
  const glows = [C.parse("rgba(246, 168, 34, 0.14)"), C.parse("rgba(92, 190, 176, 0.11)")];
  it("parses the page's colour forms", () => {
    expect(C.parse("#fff")).toEqual([1, 1, 1]);
    expect(C.parse("rgba(92, 190, 176, 0.11)")).toEqual([92 / 255, 190 / 255, 176 / 255, 0.11]);
    // the CSS build minifies rgba() custom properties to 8-digit hex: the alpha must survive (else the glows drop out)
    expect(C.parse("#5cbeb01c")).toEqual([92 / 255, 190 / 255, 176 / 255, 0x1c / 255]);
    expect(C.parse("#5cbeb0")).toHaveLength(3);
    expect(C.parse("#f008")).toEqual([1, 0, 0, 0x88 / 255]);
  });
  it("keeps every text colour at 4.7 : 1 or more on the strongest loop colour, under the daylight glows too", () => {
    for (const hue of ["#2f7f73", pal.accent]) {
      const tone = C.safe(ground, C.parse(hue), onLight, glows);
      let all = [...tone];
      for (const g of glows) {
        const under = C.mix(tone, g, g[3]!);
        all = C.mix(all, g, g[3]!);
        for (const tx of onLight) expect(C.ratio(tx, under)).toBeGreaterThanOrEqual(4.7);
      }
      for (const tx of onLight) {
        expect(C.ratio(tx, tone)).toBeGreaterThanOrEqual(4.7);
        expect(C.ratio(tx, all)).toBeGreaterThanOrEqual(4.7);
      }
    }
    for (const hue of ["#5cbeb0", pal.accent]) {
      const tone = C.safe(dark, C.parse(hue), onDark);
      for (const tx of onDark) expect(C.ratio(tx, tone)).toBeGreaterThanOrEqual(4.7);
    }
  });
  it("is a real step toward the hue, not the ground itself", () => {
    const tone = C.safe(ground, C.parse("#2f7f73"), onLight, glows);
    expect(C.ratio(tone, ground)).toBeGreaterThan(1.05);
  });
});

// The glass break: look B "Through the last gate" (three/glassB.client.ts, the demo's buildGlassB), built without a GPU
/** The demo's own counts (its glassPattern run on design/demo/src/glass.js, 6 Dec): 18 cracks and 6 rings, or 14 and 5. */
const DEMO_PIECES = { full: 125, lite: 89 };
const buildB = (sc: Scene, lite: boolean) => buildGlassB(sc, pal, { lite, phone: false });
const HIT = GLASS.hit,
  END = 1.15;
const camAt = (z: number) => {
  const c = new PerspectiveCamera(40, 1.6, 0.1, 120);
  c.position.set(0, 0.1, z);
  c.lookAt(0, 0.1, -2);
  c.updateMatrixWorld();
  return c;
};
const viewOf = (aspect = 1.6, av: GlassView["av"] = null): GlassView => ({ aspect, fx: 1, fy: 1, lookY: 0.1, av });
/** The pieces' instance mesh (without a renderer there are no tiles, so it is the only one). */
const paneOf = (sc: Scene) => {
  const out: Object3D[] = [];
  sc.traverse((o) => {
    if (o instanceof InstancedMesh) out.push(o);
  });
  expect(out).toHaveLength(1);
  return out[0] as InstancedMesh;
};
const attr = (m: InstancedMesh, name: string) => Array.from((m.geometry.getAttribute(name) as BufferAttribute).array);
const seenAll = (o: Object3D | null) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};
describe("glass break B (three/glassB.client.ts)", () => {
  it("cuts the demo's count of pieces (18 cracks and 6 rings; 14 and 5 when lite) into one instanced mesh, whatever the window", () => {
    const sc = new Scene(),
      g = buildB(sc, false),
      lite = buildB(new Scene(), true);
    expect(g.extra).toBeCloseTo(GLASS.extra, 12);
    expect(g.shards).toBe(glassPattern(83, glassHexEdge(3.32), 18, 6).length);
    expect(lite.shards).toBe(glassPattern(83, glassHexEdge(3.32), 14, 5).length);
    expect(g.shards).toBe(DEMO_PIECES.full);
    expect(lite.shards).toBe(DEMO_PIECES.lite);
    // a window of another shape rescales the gate: never another count
    for (const aspect of [0.46, 1.0, 2.4]) expect(() => g.update(1, 1.0, camAt(6.2), 6.2, false, false, viewOf(aspect))).not.toThrow();
    expect(paneOf(sc).count).toBe(g.shards);
  });
  it("the whole pane fills the six-sided opening to every one of its six corners (the corner fix of 9cb744b, for B)", () => {
    for (const lite of [false, true]) {
      const sc = new Scene(),
        g = buildB(sc, lite);
      g.update(0, 0.97, camAt(6.2), 6.2, true, false, viewOf());
      const m = paneOf(sc),
        ab = attr(m, "aAB"),
        cd = attr(m, "aCD"),
        mx = Array.from(m.instanceMatrix.array);
      // whole: each piece stands at its middle, unturned; its corners are a, b, c, d round that middle
      const quads = Array.from({ length: m.count }, (_, i) => {
        const tx = mx[i * 16 + 12]!,
          ty = mx[i * 16 + 13]!;
        expect(mx[i * 16]).toBeCloseTo(1, 9);
        const P = (x: number, y: number) => new Vector2(tx + x, ty + y);
        return [P(ab[i * 4]!, ab[i * 4 + 1]!), P(ab[i * 4 + 2]!, ab[i * 4 + 3]!), P(cd[i * 4]!, cd[i * 4 + 1]!), P(cd[i * 4 + 2]!, cd[i * 4 + 3]!)];
      });
      const inTri = (p: Vector2, a: Vector2, b: Vector2, c: Vector2) => {
        const s = (u: Vector2, v: Vector2) => (v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x);
        const d1 = s(a, b),
          d2 = s(b, c),
          d3 = s(c, a);
        return (d1 >= -1e-6 && d2 >= -1e-6 && d3 >= -1e-6) || (d1 <= 1e-6 && d2 <= 1e-6 && d3 <= 1e-6); // the corners are float32
      };
      const covered = (p: Vector2) => quads.some(([a, b, c, d]) => inTri(p, a!, b!, c!) || inTri(p, a!, c!, d!));
      const corner = 3.32 / Math.cos(Math.PI / 6);
      for (let i = 0; i < 6; i++) {
        // the corners (flat top and bottom, as the frame's hexPts), just to each side of the crack that runs into each one
        for (const a of [(i * Math.PI) / 3 - 0.01, (i * Math.PI) / 3 + 0.01])
          expect(covered(new Vector2(Math.cos(a) * corner * 0.985, Math.sin(a) * corner * 0.985)), `${lite ? "lite" : "full"} corner ${i}`).toBe(true);
        const e = (i * Math.PI) / 3 + Math.PI / 6; // the middle of each side
        expect(covered(new Vector2(Math.cos(e) * 3.32 * 0.985, Math.sin(e) * 3.32 * 0.985)), `${lite ? "lite" : "full"} side ${i}`).toBe(true);
      }
      // and everywhere inside: a grid over the opening
      const edge = glassHexEdge(3.32 * 0.98);
      for (let x = -3.6; x <= 3.6; x += 0.15)
        for (let y = -3.2; y <= 3.2; y += 0.15) if (Math.hypot(x, y) < edge.wall(Math.atan2(y, x))) expect(covered(new Vector2(x, y)), `${x.toFixed(2)},${y.toFixed(2)}`).toBe(true);
    }
  });
  it("is driven by the scroll both ways: going on and coming back gives the same pieces as coming straight there", () => {
    const run = (ps: number[]) => {
      const sc = new Scene(),
        g = buildB(sc, false);
      for (const p of ps) g.update(5, p, camAt(6.2), 6.2, true, false, viewOf());
      const m = paneOf(sc);
      return { st: attr(m, "aState"), mx: Array.from(m.instanceMatrix.array) };
    };
    const straight = run([0.97, HIT + 0.03]);
    const back = run([0.97, HIT + 0.03, END - 0.01, 1.1, HIT + 0.03]);
    expect(back.st).toEqual(straight.st);
    expect(back.mx.map((v) => +v.toFixed(5))).toEqual(straight.mx.map((v) => +v.toFixed(5)));
    // whole before the hit (the first cracks run out just before it), broken after it
    const whole = run([0.97]),
      broken = run([HIT + 0.06]);
    expect(whole.st.filter((_, i) => i % 4 === 1).every((c) => c === 0)).toBe(true); // no crack yet
    expect(broken.st.filter((_, i) => i % 4 === 1).some((c) => c > 0.5)).toBe(true);
    // most of the last ring stays in the frame as teeth: whole and still lit when the loose pieces have flown
    const flown = run([END - 0.005]).st;
    const lit = flown.filter((_, i) => i % 4 === 3);
    expect(lit.some((l) => l === 1)).toBe(true);
    expect(lit.some((l) => l < 0.05)).toBe(true);
  });
  it("the gate stands at z -11 from 0.96, the camera closes in by 5 for the dive, and the gate comes past the camera by about 1.12", () => {
    const sc = new Scene(),
      g = buildB(sc, false),
      gate = paneOf(sc).parent!;
    const at = (p: number) => {
      const c = camAt(6.2);
      g.update(0, p, c, 6.2, true, false, viewOf());
      return { cam: c.position.z, gate: gate.position.z, on: gate.visible };
    };
    expect(at(0.5).on).toBe(false);
    expect(at(0.96).gate).toBeCloseTo(-11, 9);
    expect(at(HIT - 0.005).cam).toBeCloseTo(6.2 - 5, 9);
    expect(at(1.05).gate).toBeLessThan(at(1.05).cam); // still ahead
    const by = at(1.12);
    expect(by.gate).toBeGreaterThan(by.cam); // past the camera
    expect(at(END).cam).toBeCloseTo(6.2, 9); // back in its place by the landing
    expect(at(1.2).on).toBe(false);
  });
  it("shows nothing before the last gates, nothing at all with reduced motion, and dips through the dark once there", () => {
    const sc = new Scene(),
      g = buildB(sc, false);
    g.update(0, 0.5, camAt(6.2), 6.2, false, false, viewOf());
    expect(seenAll(paneOf(sc))).toBe(false);
    g.update(0, 0.97, camAt(6.2), 6.2, false, false, viewOf());
    expect(seenAll(paneOf(sc))).toBe(true);
    const rm = new Scene(),
      r = buildB(rm, false);
    expect(r.fading()).toBe(false);
    r.update(0, 0.5, camAt(6.2), 6.2, true, true, viewOf());
    expect(r.fading()).toBe(false);
    r.update(0, 0.95, camAt(6.2), 6.2, true, true, viewOf()); // the held pose to the contact scene: the dip plays
    expect(r.fading()).toBe(true);
    for (const p of [1.0, HIT, HIT + 0.05, 1.1, 1.2]) r.update(0, p, camAt(6.2), 6.2, true, true, viewOf());
    let paneSeen = false;
    rm.traverseVisible((o) => {
      if (o instanceof InstancedMesh || o instanceof Points) paneSeen = true;
    });
    expect(paneSeen).toBe(false);
    // and the camera is never pushed: with reduced motion p = 1 is the landed contact scene, framed as without the glass
    const c = camAt(6.2);
    r.update(0, 1.0, c, 6.2, true, true, viewOf());
    expect(c.position.z).toBe(6.2);
    const moving = camAt(6.2);
    buildB(new Scene(), false).update(0, 1.0, moving, 6.2, false, false, viewOf());
    expect(moving.position.z).toBeLessThan(6.2); // the dive's push, in normal motion only
  });
  it("only the beat runs on the clock: the same scroll at another time shakes the camera only right after the hit", () => {
    const g = buildB(new Scene(), false);
    g.update(10, HIT - 0.01, camAt(6.2), 6.2, false, false, viewOf());
    const c1 = camAt(6.2);
    g.update(10.05, HIT + 0.005, c1, 6.2, false, false, viewOf()); // the hit: the beat starts
    const c2 = camAt(6.2);
    g.update(12, HIT + 0.005, c2, 6.2, false, false, viewOf()); // two seconds later, the same scroll: no shake
    const c3 = camAt(6.2);
    buildB(new Scene(), false).update(12, HIT + 0.005, c3, 6.2, true, false, viewOf()); // frozen: never a beat
    expect(Math.abs(c1.position.y - c3.position.y)).toBeGreaterThan(0.01); // the shake at the hit
    expect(c2.position.x).toBeCloseTo(c3.position.x, 9);
    expect(c2.position.y).toBeCloseTo(c3.position.y, 9);
  });
  it("steps the scene's own lights back in front of the lit gate, and gives them back in full when it is gone", () => {
    const sc = new Scene(),
      hemi = new HemisphereLight(0xffffff, 0x000000, 1.15),
      key = new DirectionalLight(0xffffff, 2.3),
      rim = new DirectionalLight(0xffffff, 1.6);
    key.position.set(3, 4.5, 6);
    rim.position.set(-4, 2, -3);
    sc.add(hemi, key, rim);
    const g = buildB(sc, false),
      lamp = sc.children.find((o) => o instanceof DirectionalLight && o !== key && o !== rim) as DirectionalLight;
    g.update(0, 1.0, camAt(6.2), 6.2, true, false, viewOf());
    expect(hemi.intensity).toBeCloseTo(1.15 * (1 - 0.45), 9);
    expect(key.intensity).toBeCloseTo(2.3 * (1 - 0.62), 9);
    expect(rim.intensity).toBe(1.6); // the rim behind is not the scene's front light
    expect(lamp.intensity).toBeGreaterThan(1);
    g.update(0, 1.2, camAt(6.2), 6.2, true, false, viewOf());
    expect([hemi.intensity, key.intensity, lamp.intensity]).toEqual([1.15, 2.3, 0]);
  });
  it("falls the avatar on into the glass and through it, steadies it into the dive and hands it back at the landing", () => {
    const g: GlassBreak = buildB(new Scene(), false),
      av = buildAvatar();
    expect(g.fall(0.9)).toBe(0);
    expect(g.fall(HIT)).toBeCloseTo(11 - 7.5 - 0.95, 9);
    expect(g.fall(HIT + 0.035)).toBeCloseTo(11 - 7.5 - 0.95 + 2.4, 9);
    const s = { t: 1, x: 0.3, y: -0.4, z: -7.5, rotX: 0.4, rotY: 1.2, rotZ: -0.3, restX: -1, restY: -0.5, restS: 0.8 };
    expect(g.pose(av, { ...s, p: 0.85 })).toBeNull();
    const mid = g.pose(av, { ...s, p: HIT - 0.02 });
    expect(mid!.w.cheer).toBe(1); // arms ahead into the dive
    expect(av.root.position.x).toBeCloseTo(0, 9); // steadied in the middle
    expect(av.root.position.y).toBeCloseTo(-0.2, 9);
    expect(g.pose(av, { ...s, p: 0.99 + GLASS.extra + 0.002 })).toBeNull(); // landed: the dark scene poses it again
    expect(av.root.position.x).toBeCloseTo(s.restX, 6);
    expect(av.root.position.y).toBeCloseTo(s.restY, 6);
  });
  it("frees every geometry and material it made (with disposeTree for the scene, dispose() for the dust)", () => {
    const sc = new Scene(),
      g = buildB(sc, false);
    g.update(1, HIT + 0.03, camAt(6.2), 6.2, false, false, viewOf());
    const left = new Set<BufferGeometry | Material>();
    let meshes = 0;
    sc.traverse((o) => {
      const any = o as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] };
      for (const r of [any.geometry, ...(Array.isArray(any.material) ? any.material : [any.material])])
        if (r instanceof BufferGeometry || r instanceof Material) {
          left.add(r);
          r.addEventListener("dispose", () => left.delete(r));
        }
      if (o instanceof InstancedMesh) o.addEventListener("dispose", () => meshes++);
    });
    expect(left.size).toBeGreaterThan(15);
    disposeTree(sc);
    g.dispose();
    expect([...left].map((r) => r.type)).toEqual([]);
    expect(meshes).toBe(1); // the pieces' instance buffers
  });
  it("carries tiles through the break only with the icons on and a renderer (their marks' picture)", () => {
    expect(glassTiles(undefined, true, 9, 57, pal.dark)).toBeNull();
    expect(buildGlassB(new Scene(), pal, { lite: false, phone: false, icons: true }).shards).toBe(DEMO_PIECES.full);
  });
});

describe("glass in the dark scene", () => {
  it("builds look B only when asked, fewer pieces on Medium, and lands the avatar at the end of the stretched run (1.182)", () => {
    expect(buildDark(pal, { tier: "high" }).shardCount).toBe(0);
    const plain = buildDark(pal, { tier: "high" }),
      d = buildDark(pal, { tier: "high", glass: true });
    expect(d.shardCount).toBe(DEMO_PIECES.full);
    expect(buildDark(pal, { tier: "medium", glass: true }).shardCount).toBe(DEMO_PIECES.lite);
    expect(buildDark(pal, { tier: "high", glass: true, phone: true }).shardCount).toBe(DEMO_PIECES.lite);
    plain.update(10, 0.99, 1.6);
    d.update(10, 0.99, 1.6);
    expect(plain.avatar.scale.x).not.toBeCloseTo(1, 2);
    expect(d.avatar.scale.x).toBeCloseTo(1, 6); // still in the air
    d.update(10, 0.99 + GLASS.extra, 1.6);
    expect(0.99 + GLASS.extra).toBeCloseTo(1.182, 3);
    expect(d.avatar.scale.x).toBeCloseTo(plain.avatar.scale.x, 6);
    expect(d.iconCount).toBe(0); // the icons need a renderer (their mark picture)
    expect(d.fading()).toBe(false);
    expect(() => {
      disposeTree(d.scene);
      d.dispose();
    }).not.toThrow();
  });
  it("the avatar has no pose of the demo's other look (A's dive)", () => {
    expect(Object.keys(POSES)).not.toContain("dive");
  });
});

describe("companion (three/companion.client.ts, pipeline.client.ts companionFits)", () => {
  it("fits only with a mouse, a 64 px margin (1280 px wide) and never in the Still tier", () => {
    expect(COMPANION_MIN_PAD).toBe(64);
    expect(companionFits(1280, "high", true)).toBe(true);
    expect(companionFits(1279, "high", true)).toBe(false);
    expect(companionFits(1440, "medium", true)).toBe(true);
    expect(companionFits(1440, "high", false)).toBe(false);
    expect(companionFits(1440, "still", true)).toBe(false);
  });
  it("acts out each section as the demo, and settles 3.5 s after the scrolling stops", () => {
    expect(COMPANION.acts).toEqual({ about: "wave", areas: "juggle", experience: "walk", projects: "point", skills: "desk" });
    expect(COMPANION.rest).toBe(3.5);
    for (const id of Object.keys(COMPANION.acts)) expect(PAGE_IDS).toContain(id);
  });
  it("draws the hero's own avatar: the hero scene hands out its avatar and its token groups", () => {
    const hero = buildHero(pal, { tier: "high", seed: 7, read: () => ({ pointer: { x: -9999, y: -9999 }, frozen: false }) });
    expect(hero.tokens).toHaveLength(10);
    expect(hero.scene.children).toContain(hero.av.root);
  });
  it("the avatar has the three companion poses and blinks", () => {
    expect(POSES.walk.eR).toEqual([-0.4, 0, -0.05]);
    expect(POSES.point.aL).toEqual([0, 0, 1.42]);
    expect(POSES.juggle.aR).toEqual([-1.3, 0, -0.08]);
    const av = buildAvatar();
    const eyes: Object3D[] = [];
    av.head.traverse((o) => {
      if (o instanceof Mesh && o.position.y === 0.252 && Math.abs(o.position.x) === 0.088) eyes.push(o as Object3D);
    });
    expect(eyes).toHaveLength(2);
    av.pose({ idle: 1 }, 0, 0, 0, { blink: 1 });
    expect(eyes[0]!.scale.y).toBeCloseTo(0.12, 6);
    av.pose({ walk: 1 }, 0, 0, 0, { step: Math.PI / 2, blink: 0 });
    expect(eyes[0]!.scale.y).toBe(1);
    expect(av.body.position.y).toBeCloseTo(0, 6); // |cos(pi / 2)| = 0: the step's low point
    av.pose({ walk: 1 }, 0, 0, 0, { step: 0 });
    expect(av.body.position.y).toBeCloseTo(0.035, 6);
  });
});
