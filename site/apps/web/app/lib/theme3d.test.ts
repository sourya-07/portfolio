// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Dark mode, the 3D side (phase 6k, K5): the palette table (three/theme3d.client.ts DARK3D, the demo's dark3d.js), the
// 3D tokens it reads (styles/tokens.css, the demo's dark.css "K1b: 3D tokens"), and a flip that changes values in place
// without making anything. jsdom has no WebGL and does not cascade custom properties, so the stage's token reads
// (math.client.ts cssVar) are answered from styles/tokens.css itself (read from the app folder: vitest runs in apps/web),
// for the theme on <html data-theme>.

// ----- the tokens, light and dark, from the sheet (var() resolved) -----
const css = readFileSync(`${process.cwd()}/app/styles/tokens.css`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
function declarations(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) out[m[1]!] = m[2]!.trim();
  return out;
}
function blocks(selector: RegExp): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(selector)) {
    let i = m.index + m[0].length,
      depth = 1;
    const start = i;
    while (depth && i < css.length) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    out.push(css.slice(start, i - 1));
  }
  return out;
}
const LIGHT_RAW = Object.assign({}, ...blocks(/:root\s*\{/g).map(declarations)) as Record<string, string>;
const DARK_RAW = { ...LIGHT_RAW, ...declarations(blocks(/html\[data-theme="dark"\]\s*\{/g)[0] ?? "") };
function resolve(table: Record<string, string>, name: string, depth = 0): string {
  const v = table[name] ?? "";
  if (depth > 8) return v;
  return v.replace(/var\((--[a-z0-9-]+)\)/gi, (_, n: string) => resolve(table, n, depth + 1));
}
const TOKENS = {
  light: (n: string) => resolve(LIGHT_RAW, n),
  dark: (n: string) => resolve(DARK_RAW, n),
};
vi.mock("../three/math.client", async (orig) => {
  const real = await orig<typeof import("../three/math.client")>();
  return { ...real, cssVar: (n: string) => (document.documentElement.getAttribute("data-theme") === "dark" ? TOKENS.dark(n) : TOKENS.light(n)) };
});

const { DARK3D, createTheme3D, easeA, parse3 } = await import("../three/theme3d.client");
const { palette } = await import("../three/stage.client");
const { buildHero } = await import("../three/hero.client");
const { buildDark } = await import("../three/dark.client");
const { lights } = await import("../three/lights.client");
const { C: AVATAR } = await import("../three/avatar.client");
const { disposeTree } = await import("../three/tokens.client");

const setTheme = (t: "light" | "dark") => document.documentElement.setAttribute("data-theme", t);
const hex = (c: THREE.Color) => "#" + c.getHexString(THREE.SRGBColorSpace);
const vecHex = (v: THREE.Vector3) => "#" + new THREE.Color(v.x, v.y, v.z).getHexString(THREE.SRGBColorSpace);
const read = () => ({ pointer: { x: -9999, y: -9999 }, frozen: false });

beforeEach(() => setTheme("light"));
afterEach(() => document.documentElement.removeAttribute("data-theme"));

describe("DARK3D, the palette table (demo design/demo/src/dark3d.js)", () => {
  it("light rows are the values the scenes always had (lights.client.ts builds exactly these)", () => {
    const scene = new THREE.Scene();
    lights(scene, palette(), "#e8a020");
    const [hemi, key, rim] = scene.children as [THREE.HemisphereLight, THREE.DirectionalLight, THREE.DirectionalLight];
    for (const which of ["hero", "run"] as const) {
      const row = DARK3D.rig[which].light;
      expect([row.hemi, row.key, row.rim]).toEqual([hemi.intensity, key.intensity, rim.intensity]);
      expect([...row.keyAt]).toEqual(key.position.toArray());
      expect([...row.rimAt]).toEqual(rim.position.toArray());
    }
    expect(DARK3D.rig.hero.light).toEqual({ hemi: 1.15, key: 2.3, rim: 1.6, keyAt: [3, 4.5, 6], rimAt: [-4, 2, -3] });
    expect(DARK3D.loop.light).toEqual({ page: 1, dark: 1 });
    expect(DARK3D.tile.light).toBe(1);
  });
  it("dark rows are the demo's", () => {
    expect(DARK3D.rig.hero.dark).toEqual({ hemi: 0.7, key: 2.2, rim: 3.8, keyAt: [2.6, 2.6, 5.4], rimAt: [-5, 3.4, -0.6] });
    expect(DARK3D.rig.run.dark).toEqual({ hemi: 1, key: 2.25, rim: 2.6, keyAt: [3, 4.2, 6], rimAt: [-4.6, 2.2, -1.6] });
    expect([...DARK3D.follow]).toEqual(["paper", "field", "ink", "accent", "dark"]);
    expect(DARK3D.raw.map((r) => [...r])).toEqual([
      ["#1b1412", "--obj-hair"],
      ["#222a2a", "--obj-trouser"],
      ["#101212", "--obj-shoe"],
    ]);
    expect([...DARK3D.uniforms]).toEqual(["uInk", "uFogCol"]);
    expect(DARK3D.loop.dark).toEqual({ page: 0.8, dark: 0.92 });
    expect(DARK3D.tile.dark).toBe(0.82);
    expect(DARK3D.fade).toBe(600);
    // glass: the cap, the gap and the grade of look B (the demo's shared grade with gradeFor.b on top; only B's names)
    expect([...DARK3D.glass.flash]).toEqual(["uFlash", "uBeat"]);
    expect(DARK3D.glass.cap).toBe(0.45);
    expect(DARK3D.glass.gap).toBe(1);
    expect(DARK3D.glass.grade).toEqual({ uTint: [0.8, 0.4], uEdge: [0.62, 0], uGlint: [0.8, 0], uSideCol: [0.92, 0.25], uCol: [0.8, 0], uHot: [0.74, 0], uAmber: [0.8, 0] });
  });
  it("the raw colours are the avatar's own hair, trousers and shoes", () => {
    const h = (n: number) => "#" + n.toString(16).padStart(6, "0");
    expect(DARK3D.raw.map((r) => r[0])).toEqual([h(AVATAR.hair), h(AVATAR.trouser), h(AVATAR.shoe)]);
  });
  it("easeA is --ease-a and parse3 reads every form a token takes", () => {
    expect(easeA(0)).toBeCloseTo(0, 5);
    expect(easeA(1)).toBeCloseTo(1, 5);
    expect(easeA(0.5)).toBeGreaterThan(0.5);
    expect(parse3("#fff")).toEqual([1, 1, 1]);
    expect(parse3("rgb(255, 0, 0)")).toEqual([1, 0, 0]);
    parse3("white").forEach((x) => expect(x).toBeCloseTo(1, 9));
  });
});

describe("the 3D tokens in styles/tokens.css (demo dark.css, block K1b)", () => {
  const LIGHT: Record<string, string> = {
    "--obj-mint": "#b6cbca", "--obj-ink": "#0f1f1a", "--obj-hair": "#1b1412", "--obj-trouser": "#222a2a", "--obj-shoe": "#101212",
    "--light-sky": "#ffffff", "--light-key": "#ffffff", "--light-rim": "#e8a020", "--halo": "#e8a020", "--loop-line": "#2f7f73",
    "--tunnel-near": "#b6cbca", "--tunnel-far": "#f2f4ef", "--tunnel-spark": "#ffffff", "--paper": "#fbfbf8", "--glow": "#5cbeb0",
  };
  const DARK: Record<string, string> = {
    "--obj-mint": "#b6cbca", "--obj-ink": "#1e322c", "--obj-hair": "#44332b", "--obj-trouser": "#3a4745", "--obj-shoe": "#2c3536",
    "--light-sky": "#c6ebe0", "--light-key": "#fff0e0", "--light-rim": "#7fe3c4", "--halo": "#7fe3c4", "--loop-line": "#7fe3c4",
    "--tunnel-near": "#9ccabe", "--tunnel-far": "#e9efec", "--tunnel-spark": "#e9efec", "--paper": "#e9efec", "--glow": "#7fe3c4",
  };
  it("light: the colours the scenes always used", () => {
    for (const [n, v] of Object.entries(LIGHT)) expect([n, TOKENS.light(n).toLowerCase()]).toEqual([n, v]);
  });
  it("dark: the demo's values", () => {
    for (const [n, v] of Object.entries(DARK)) expect([n, TOKENS.dark(n).toLowerCase()]).toEqual([n, v]);
  });
  it("the stage's palette() reads them: light as before, dark with the objects' own mint and ink (not the page's --field / --ink)", () => {
    expect(palette()).toEqual({ ground: "#f2f4ef", ink: "#0f1f1a", field: "#b6cbca", accent: "#e8a020", dark: "#07100d", window: "#10201b", onDark: "#f2f4ef", paper: "#fbfbf8", rim: "#e8a020" });
    setTheme("dark");
    const d = palette();
    expect(d).toMatchObject({ field: "#b6cbca", ink: "#1e322c", paper: "#e9efec", rim: "#7fe3c4", dark: "#040907", window: "#13241f" });
    expect(d.field).not.toBe(TOKENS.dark("--field"));
  });
});

// ----- a flip: everything follows, nothing is made -----
interface Census {
  objects: string[];
  materials: THREE.Material[];
  versions: number[];
  types: string[];
  lights: number;
  uniforms: unknown[];
}
function census(...roots: THREE.Object3D[]): Census {
  const objects: string[] = [],
    materials: THREE.Material[] = [],
    uniforms: unknown[] = [];
  let lightCount = 0;
  for (const root of roots)
    root.traverse((o) => {
      objects.push(o.uuid);
      if ((o as THREE.Light).isLight) lightCount++;
      const m = (o as THREE.Mesh).material;
      for (const mm of m ? ([] as THREE.Material[]).concat(m) : []) {
        if (materials.includes(mm)) continue;
        materials.push(mm);
        const U = (mm as THREE.ShaderMaterial).uniforms;
        if (U) for (const k of Object.keys(U).sort()) uniforms.push(U[k]!.value);
      }
    });
  return { objects, materials, versions: materials.map((m) => m.version), types: materials.map((m) => m.type), lights: lightCount, uniforms };
}
function build(theme: ReturnType<typeof createTheme3D>) {
  const pal = palette();
  theme.use(pal);
  const hero = buildHero(pal, { tier: "high", seed: 7, read, theme });
  const dark = buildDark(pal, { tier: "high", glass: true, theme });
  return { hero, dark };
}
const lightsOf = (s: THREE.Scene) => s.children.filter((o) => (o as THREE.Light).isLight) as [THREE.HemisphereLight, THREE.DirectionalLight, THREE.DirectionalLight];

describe("applyPalette in place (three/theme3d.client.ts)", () => {
  it("a flip to dark and back makes nothing: same objects, materials, programs' inputs, lights and uniforms", () => {
    const theme = createTheme3D();
    const { hero, dark } = build(theme);
    const before = census(hero.scene, dark.scene);
    setTheme("dark");
    theme.apply(palette());
    const mid = census(hero.scene, dark.scene);
    setTheme("light");
    theme.apply(palette());
    const after = census(hero.scene, dark.scene);
    for (const c of [mid, after]) {
      expect(c.objects).toEqual(before.objects);
      expect(c.materials.length).toBe(before.materials.length);
      c.materials.forEach((m, i) => expect(m).toBe(before.materials[i]));
      expect(c.versions).toEqual(before.versions); // no material asked for a new program (needsUpdate bumps version)
      expect(c.types).toEqual(before.types);
      expect(c.lights).toBe(before.lights);
      c.uniforms.forEach((u, i) => expect(u).toBe(before.uniforms[i])); // the same uniform values, written into
    }
    disposeTree(hero.scene);
    disposeTree(dark.scene);
    dark.dispose();
  });
  it("in light nothing is written: a scene built with a Theme3D equals one built without", () => {
    const theme = createTheme3D();
    const { hero, dark } = build(theme);
    const pal = palette();
    const plainHero = buildHero(pal, { tier: "high", seed: 7, read });
    const plainDark = buildDark(pal, { tier: "high", glass: true });
    const colours = (root: THREE.Object3D) => {
      const out: string[] = [];
      root.traverse((o) => {
        if ((o as THREE.Light).isLight) out.push(`${o.type}:${(o as THREE.Light).intensity}:${hex((o as THREE.Light).color)}:${o.position.toArray().join(",")}`);
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        for (const mm of m ? ([] as THREE.Material[]).concat(m) : []) {
          const c = (mm as THREE.MeshBasicMaterial).color;
          if (c) out.push(hex(c));
          const U = (mm as THREE.ShaderMaterial).uniforms;
          if (U) for (const k of Object.keys(U).sort()) {
            const v = U[k]!.value as THREE.Vector3 | number;
            out.push(`${k}=${typeof v === "number" ? v : v?.toArray?.().join(",")}`);
          }
        }
      });
      return out;
    };
    expect(colours(hero.scene)).toEqual(colours(plainHero.scene));
    expect(colours(dark.scene)).toEqual(colours(plainDark.scene));
    expect(hex((dark.scene.fog as THREE.Fog).color)).toBe(hex((plainDark.scene.fog as THREE.Fog).color));
  });
  it("dark: the rigs, the avatar's dark parts, the tokens, the fog and the glass take the demo's values; back in light, to the bit", () => {
    const theme = createTheme3D();
    const { hero, dark } = build(theme);
    const [hh, hk, hr] = lightsOf(hero.scene),
      [rh, rk] = lightsOf(dark.scene);
    const hair = (() => {
      let c: THREE.Color | null = null;
      hero.av.root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (!c && m && !Array.isArray(m) && m.color && hex(m.color) === "#1b1412") c = m.color;
      });
      return c!;
    })();
    const amber = (() => {
      let v: THREE.Vector3 | null = null;
      dark.scene.traverse((o) => {
        const U = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms;
        if (!v && U?.uAmber && U.uSideCol) v = U.uAmber.value as THREE.Vector3;
      });
      return v!;
    })();
    const amberWas = amber.toArray();
    setTheme("dark");
    theme.apply(palette());
    expect([hh.intensity, hk.intensity, hr.intensity]).toEqual([0.7, 2.2, 3.8]);
    expect(hk.position.toArray()).toEqual([2.6, 2.6, 5.4]);
    expect(hr.position.toArray()).toEqual([-5, 3.4, -0.6]);
    expect(hex(hh.color)).toBe("#c6ebe0");
    expect(hex(hk.color)).toBe("#fff0e0");
    expect(hex(hr.color)).toBe("#7fe3c4");
    expect([rh.intensity, rk.intensity]).toEqual([1, 2.25]);
    expect(rh.userData.full).toBe(1); // glass B steps the lamps back from this
    expect(hex(hair)).toBe("#44332b");
    expect(hex((dark.scene.fog as THREE.Fog).color)).toBe("#040907");
    // B's amber: [0.8, 0] = the same hue, 80 % as bright in screen values
    const sa = new THREE.Color(amberWas[0], amberWas[1], amberWas[2]),
      s0 = { r: 0, g: 0, b: 0 },
      s1 = { r: 0, g: 0, b: 0 };
    sa.getRGB(s0, THREE.SRGBColorSpace);
    new THREE.Color(amber.x, amber.y, amber.z).getRGB(s1, THREE.SRGBColorSpace);
    expect(s1.r).toBeCloseTo(s0.r * 0.8, 4);
    expect(s1.g).toBeCloseTo(s0.g * 0.8, 4);
    setTheme("light");
    theme.apply(palette());
    expect([hh.intensity, hk.intensity, hr.intensity]).toEqual([1.15, 2.3, 1.6]);
    expect(hex(hair)).toBe("#1b1412");
    expect(amber.toArray()).toEqual(amberWas); // the look's own numbers, to the bit
    expect(vecHex(amber)).toBe("#e8a020");
  });
  it("a scene built in dark looks like one flipped to dark (the first frame is already right)", () => {
    setTheme("dark");
    const a = createTheme3D();
    const built = build(a);
    setTheme("light");
    const b = createTheme3D();
    const flipped = build(b);
    setTheme("dark");
    b.apply(palette());
    const snap = (root: THREE.Object3D) => {
      const out: string[] = [];
      root.traverse((o) => {
        if ((o as THREE.Light).isLight) out.push(`${(o as THREE.Light).intensity.toFixed(4)}:${hex((o as THREE.Light).color)}`);
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        const c = m && !Array.isArray(m) ? (m as THREE.MeshBasicMaterial).color : null;
        if (c) out.push(hex(c));
        const U = m && !Array.isArray(m) ? (m as THREE.ShaderMaterial).uniforms : null;
        if (U) for (const k of Object.keys(U).sort()) {
          const v = U[k]!.value as THREE.Vector3;
          if (v?.isVector3) out.push(`${k}=${vecHex(v)}`);
        }
      });
      return out;
    };
    // the run's rim is set each frame (the accent / the glow outside the tunnel, the tunnel's colours inside)
    built.dark.update(0, 0, 1.6);
    flipped.dark.update(0, 0, 1.6);
    expect(snap(flipped.hero.scene)).toEqual(snap(built.hero.scene));
    expect(snap(flipped.dark.scene)).toEqual(snap(built.dark.scene));
  });
  it("eases over the given ms (html.theme-fade) and lands exactly; 0 ms lands at once", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    try {
      const theme = createTheme3D();
      const { hero } = build(theme);
      const [hh] = lightsOf(hero.scene);
      setTheme("dark");
      theme.apply(palette(), 600);
      expect(hh.intensity).toBe(1.15);
      vi.advanceTimersByTime(300);
      theme.frame();
      expect(hh.intensity).toBeLessThan(1.15);
      expect(hh.intensity).toBeGreaterThan(0.7);
      expect(theme.fading).toBe(true);
      vi.advanceTimersByTime(400);
      theme.frame();
      expect(hh.intensity).toBe(0.7);
      expect(theme.shade).toBe(1);
      expect(theme.fading).toBe(false);
      setTheme("light");
      theme.apply(palette(), 0);
      expect(hh.intensity).toBe(1.15);
      expect(theme.shade).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
  it("the flash at the break: light untouched; dark held to 45 %, and a second flash within a second is not shown", () => {
    vi.useFakeTimers({ toFake: ["performance"] });
    try {
      const theme = createTheme3D();
      const { dark } = build(theme);
      let beat: { value: number } | null = null;
      dark.scene.traverse((o) => {
        const U = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms;
        if (!beat && U?.uBeat && U.uSideCol) beat = U.uBeat as { value: number };
      });
      const u = beat!;
      u.value = 1;
      theme.flash("run");
      expect(u.value).toBe(1);
      u.value = 0;
      theme.flash("run");
      setTheme("dark");
      theme.apply(palette());
      vi.advanceTimersByTime(5000);
      u.value = 1;
      theme.flash("run");
      expect(u.value).toBeCloseTo(0.45, 9);
      u.value = 0.01;
      theme.flash("run");
      vi.advanceTimersByTime(400);
      u.value = 1;
      theme.flash("run");
      expect(u.value).toBe(0); // muted: never two flashes in one second
      u.value = 0.01;
      theme.flash("run");
      vi.advanceTimersByTime(1200);
      u.value = 1;
      theme.flash("run");
      expect(u.value).toBeCloseTo(0.45, 9);
    } finally {
      vi.useRealTimers();
    }
  });
  it("clear() drops a scene's values, so a rebuilt scene follows only once", () => {
    const theme = createTheme3D();
    build(theme);
    const s1 = theme.slots;
    expect(s1.hero).toBeGreaterThan(10);
    expect(s1.run).toBeGreaterThan(10);
    theme.clear("run");
    expect(theme.slots.run).toBeUndefined();
    const pal = palette();
    buildDark(pal, { tier: "high", glass: true, theme });
    expect(theme.slots.run).toBe(s1.run);
  });
});

describe("the Pipeline loop's scroll pace (three/pipeline.client.ts stepPace)", () => {
  it("a flip's extra draw (redraw, dt 0) keeps speed, energy, clock and last scroll; a still frame clears them", async () => {
    const { stepPace } = await import("../three/pipeline.client");
    const s = { speed: 0, energy: 0, T: 0, lastY: NaN };
    for (let i = 1; i <= 30; i++) stepPace(s, i * 40, 1 / 120); // a fast scroll: 40 px a frame at 120 fps
    expect(s.energy).toBeGreaterThan(0.5);
    const was = { ...s };
    stepPace(s, s.lastY, 0, true);
    expect(s).toEqual(was);
    stepPace(s, s.lastY + 40, 1 / 120); // the next frame of the loop goes on from there
    expect(s.energy).toBeGreaterThan(0.5);
    stepPace(s, s.lastY, 0); // a still frame (reduced motion, or the first one after a pause)
    expect([s.speed, s.energy]).toEqual([0, 0]);
  });
});
