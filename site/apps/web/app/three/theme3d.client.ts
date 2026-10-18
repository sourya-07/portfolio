import * as THREE from "three";
import { cssVar } from "./math.client";
import { LoopColor } from "./tiles.client";
import type { Palette } from "./tokens.client";

// ---------- DARK MODE (phase 6k, K5): the dark look of every 3D scene ----------
// Ported from the demo's design/demo/src/dark3d.js (DARK3D + Theme3D) and its `// DARK MODE` hooks in scene.js,
// loop.js, companion.js and glass.js. Keep the numbers.
// The page's theme is <html data-theme="light|dark"> (the head script in root.tsx, lib/theme.client.ts) and its colours
// are tokens on <html> (styles/tokens.css; the 3D's own are its "3D tokens": --obj-*, --light-*, --halo, --loop-line,
// --tunnel-*). On a flip the stage calls apply() and nothing is built: every value that follows the theme is read again
// and written, in place, into the lights, materials and uniforms that are already there. No light, pass, material or
// draw call is added and no shader is compiled again: only colours, strengths and positions change.
//   colours   are tokens. A builder still gets its palette from palette() in stage.client.ts; adopt() then finds the
//             materials made in those colours and keeps each one on its token.
//   numbers   (how strong a light is, where it stands, the caps) are in DARK3D below, one row for each theme.
// The light rows hold the values the scenes always had, and while the page is light nothing is written at all, so
// light Mint is drawn exactly as before.
// One instance per stage (a route change makes a new stage, and with it a new Theme3D): no module state.

export type Theme3DName = "light" | "dark";
type Row = { hemi: number; key: number; rim: number; keyAt: readonly [number, number, number]; rimAt: readonly [number, number, number] };

// ----- the palette table: every number the dark look changes (demo DARK3D) -----
export const DARK3D = {
  // the three lights each scene has: how strong they are, and where the key and the rim stand.
  // Their colours are tokens: --light-sky, --light-key, --light-rim.
  rig: {
    // the hero window, and the companion in the margin (it is the hero's own scene, drawn a second time)
    hero: {
      light: { hemi: 1.15, key: 2.3, rim: 1.6, keyAt: [3, 4.5, 6], rimAt: [-4, 2, -3] },
      // a room at night: less light from above, a warm lamp lower at the front, and the mint glow as the rim, brought
      // round to the side, raised and turned up, so hair, shoulder and leg stand off the window
      dark: { hemi: 0.7, key: 2.2, rim: 3.8, keyAt: [2.6, 2.6, 5.4], rimAt: [-5, 3.4, -0.6] },
    },
    // the laptop, the tunnel, the glass room and the contact scene: a dark world in both themes, so only a touch quieter
    run: {
      light: { hemi: 1.15, key: 2.3, rim: 1.6, keyAt: [3, 4.5, 6], rimAt: [-4, 2, -3] },
      dark: { hemi: 1, key: 2.25, rim: 2.6, keyAt: [3, 4.2, 6], rimAt: [-4.6, 2.2, -1.6] },
    },
  } satisfies Record<"hero" | "run", Record<Theme3DName, Row>>,
  // a material made in one of the palette's colours follows that colour (palette() reads its token again on a flip)
  follow: ["paper", "field", "ink", "accent", "dark"] as const,
  // a colour written out in a builder (the avatar's hair, trousers and shoes), and the token it follows
  raw: [
    ["#1b1412", "--obj-hair"],
    ["#222a2a", "--obj-trouser"],
    ["#101212", "--obj-shoe"],
  ] as const,
  // uniforms that hold one of the palette's colours as plain screen values (the tiles' ink and fog)
  uniforms: ["uInk", "uFogCol"] as const,
  // the loop: how far its tone may go toward the strongest one on which the text still reads (1 = all the way)
  loop: { light: { page: 1, dark: 1 }, dark: { page: 0.8, dark: 0.92 } },
  // the companion's three tiles are not lit by the lamps, so in dark they are turned down to sit with the avatar
  tile: { light: 1, dark: 0.82 },
  // the glass at the end of the run (look B, "Through the last gate": the only look the site has). Everything here goes
  // by the name of a uniform.
  glass: {
    flash: ["uFlash", "uBeat"] as const, // the uniforms that carry the flash at the moment of breaking
    cap: 0.45, // dark: the flash is at most this much of what the look asks for
    gap: 1, // dark: seconds before another flash may show (one flash, never a row of them)
    // dark: colour uniforms, each [brightness, how far toward --glow]. Light: as the look made them.
    // The demo's shared rows (grade) with look B's own on top (gradeFor.b: B's amber gate lights the whole hall, so its
    // amber, as uAmber and as uCol in its soft glows, and its white-hot core are a step further down; the thin line round
    // the pane is the accent itself and stays as it is). Only the names look B has are kept.
    grade: {
      uTint: [0.8, 0.4],
      uEdge: [0.62, 0],
      uGlint: [0.8, 0],
      uSideCol: [0.92, 0.25],
      uCol: [0.8, 0],
      uHot: [0.74, 0],
      uAmber: [0.8, 0],
    } as Record<string, readonly [number, number]>,
  },
  fade: 600, // ms, when the canvas eases by itself (browsers without view transitions: html.theme-fade)
} as const;

/** One value that follows the theme: get() what it should be now (a colour is three screen values), put(v) writes it. */
interface Slot {
  get: () => number[];
  put: (v: number[]) => void;
  from: number[];
  to: number[];
  cur: number[];
  key?: object;
}
interface Flash {
  u: { value: number };
  was: number;
  at: number;
  mute: boolean;
  shown: number;
}
export interface Theme3DLights {
  hemi: THREE.HemisphereLight;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
}
/** What a colour slot may follow: a token's text value, or three screen values. */
type ColorSource = () => string | readonly number[];

export interface Theme3D {
  /** The palette the scenes were last given. */
  readonly pal: Palette;
  /** <html data-theme> is dark now. */
  dark(): boolean;
  /** A token's value now, or `or` when the sheet has none (the scene tests run without one). */
  tok(name: string, or: string): string;
  follow(group: string, get: () => number[], put: (v: number[]) => void, built?: number[]): Slot;
  /** A THREE.Color that follows a colour (a token's value, or screen values). */
  color(group: string, c: THREE.Color, get: ColorSource): void;
  /** A Vector3 uniform holding a colour as linear values (what glassLin makes) that follows a colour. */
  linearVec(group: string, v: THREE.Vector3, get: ColorSource): void;
  /** A THREE.Color that holds one of the palette's colours (or DARK3D.raw) keeps following it; others are left. */
  adoptColor(group: string, c: THREE.Color): void;
  /** The three lights of a scene: strengths and places from DARK3D.rig, colours from the --light-* tokens. */
  rig(which: "hero" | "run", lights: Theme3DLights): void;
  /** Finds, in everything a builder made, what follows the theme (palette colours, tile uniforms, glass uniforms). */
  adopt(group: string, obj: THREE.Object3D): void;
  use(p: Palette): void;
  /** What followed the theme in a scene that is being built again is dropped. */
  clear(group: string): void;
  /** The theme (or a token) changed: every value is read again; ms > 0 eases there, 0 is there on the next frame. */
  apply(p: Palette, ms?: number): void;
  /** Once a frame, before anything is drawn. */
  frame(): void;
  /** Once a frame after the glass set its uniforms: in dark its flash is capped, and one flash only. */
  flash(group: string): void;
  /** Checks only: how many values follow the theme, by group, and how dark the canvas is now (0 light, 1 dark). */
  readonly slots: Record<string, number>;
  readonly shade: number;
  readonly fading: boolean;
  readonly flashes: { raw: number; shown: number; mute: boolean }[];
}

const same = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]!) < 1e-5);
const id = (v: readonly number[]) => v.map((x) => Math.round(x * 255)).join();

/** A colour as text (a token's value: #hex, rgb(), or a name) to three screen values 0..1. */
export function parse3(s: string): number[] {
  const t = String(s).trim();
  if (t[0] === "#" || /^rgba?\(/i.test(t)) return LoopColor.parse(t).slice(0, 3);
  const c = new THREE.Color();
  c.setStyle(t || "#000000", THREE.SRGBColorSpace);
  const o = { r: 0, g: 0, b: 0 };
  c.getRGB(o, THREE.SRGBColorSpace);
  return [o.r, o.g, o.b];
}

/** The page's own curve, --ease-a: cubic-bezier(0.4, 0, 0.1, 1) (the demo's ease). */
export function easeA(x: number): number {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 18; i++) {
    const t = (lo + hi) / 2;
    if (1.2 * (1 - t) * (1 - t) * t + 0.3 * (1 - t) * t * t + t * t * t < x) lo = t;
    else hi = t;
  }
  const t = (lo + hi) / 2;
  return 3 * (1 - t) * t * t + t * t * t;
}

/** The theme the 3D should show now. */
export function themeNow(): Theme3DName {
  return typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function createTheme3D(): Theme3D {
  const T = DARK3D;
  const groups: Record<string, Slot[]> = {}; // name → the values that follow the theme
  const flashes: Record<string, Flash[]> = {}; // name → the glass's flash uniforms in that scene
  const bound = new WeakSet<object>(); // colours that already follow something
  let pal: Palette | null = null;
  let fade: { t0: number; ms: number } | null = null; // while the canvas is easing to a new theme by itself
  const dark = () => themeNow() === "dark";
  let shade = dark() ? 1 : 0,
    shadeFrom = shade,
    shadeTo = shade;
  const tmpC = new THREE.Color(),
    rgb = { r: 0, g: 0, b: 0 };
  const hasDoc = typeof document !== "undefined";
  const tok = (name: string, or: string) => (hasDoc ? cssVar(name) : "") || or;
  const screen = (c: THREE.Color) => {
    c.getRGB(rgb, THREE.SRGBColorSpace);
    return [rgb.r, rgb.g, rgb.b];
  };
  const linear = (v: readonly number[]) => tmpC.setRGB(v[0]!, v[1]!, v[2]!, THREE.SRGBColorSpace);
  const read = (get: ColorSource) => {
    const v = get();
    return typeof v === "string" ? parse3(v) : v.slice(0, 3);
  };
  const P = () => {
    if (!pal) throw new Error("Theme3D: use() a palette first");
    return pal;
  };

  function follow(group: string, get: () => number[], put: (v: number[]) => void, built?: number[]): Slot {
    const v = get(),
      s: Slot = { get, put, from: v, to: v, cur: v };
    (groups[group] || (groups[group] = [])).push(s);
    if (!built || !same(v, built)) put(v);
    return s;
  }
  function color(group: string, c: THREE.Color, get: ColorSource) {
    if (bound.has(c)) return;
    bound.add(c);
    follow(group, () => read(get), (v) => c.setRGB(v[0]!, v[1]!, v[2]!, THREE.SRGBColorSpace), screen(c)).key = c;
  }
  function linearVec(group: string, u: THREE.Vector3, get: ColorSource) {
    if (bound.has(u)) return;
    bound.add(u);
    const built = screen(tmpC.setRGB(u.x, u.y, u.z));
    follow(
      group,
      () => read(get),
      (v) => {
        const c = linear(v);
        u.set(c.r, c.g, c.b);
      },
      built,
    ).key = u;
  }
  /** colour id (screen values) → the token it follows, for the palette now */
  function lookup(): Record<string, () => string> {
    const p = P(),
      by: Record<string, () => string> = {};
    for (const role of T.follow) by[id(parse3(p[role]))] = () => P()[role];
    for (const [hex, name] of T.raw) by[id(parse3(hex))] = () => tok(name, hex);
    return by;
  }
  function adoptColor(group: string, c: THREE.Color) {
    const get = lookup()[id(screen(c))];
    if (get) color(group, c, get);
  }
  function rig(which: "hero" | "run", { hemi, key, rim }: Theme3DLights) {
    const row = () => T.rig[which][dark() ? "dark" : "light"];
    // userData.full: a light's strength for this theme, for a scene that turns its lights down for a while (glass B)
    hemi.userData.full = hemi.intensity;
    key.userData.full = key.intensity;
    rim.userData.full = rim.intensity;
    follow(
      which,
      () => [row().hemi, row().key, row().rim],
      (v) => {
        hemi.intensity = hemi.userData.full = v[0]!;
        key.intensity = key.userData.full = v[1]!;
        rim.intensity = rim.userData.full = v[2]!;
      },
      [hemi.intensity, key.intensity, rim.intensity],
    );
    follow(
      which,
      () => [...row().keyAt, ...row().rimAt],
      (v) => {
        key.position.set(v[0]!, v[1]!, v[2]);
        rim.position.set(v[3]!, v[4]!, v[5]);
      },
      [...key.position.toArray(), ...rim.position.toArray()],
    );
    color(which, hemi.color, () => tok("--light-sky", "#ffffff"));
    color(which, hemi.groundColor, () => P().dark);
    color(which, key.color, () => tok("--light-key", "#ffffff"));
    if (which === "hero") color(which, rim.color, () => P().rim ?? P().accent); // the run's rim takes the tunnel's colours as it goes (dark.client.ts)
  }
  // Looks through everything a builder made and finds what follows the theme:
  //   a material colour equal to one of the palette's own, or to one of the colours in DARK3D.raw;
  //   the tiles' ink and fog; and the glass's colour and flash uniforms, by name.
  function adopt(group: string, obj: THREE.Object3D) {
    const by = lookup(),
      seen = new Set<THREE.Material>(),
      grade = T.glass.grade;
    obj.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      for (const m of mats ? ([] as THREE.Material[]).concat(mats) : []) {
        if (seen.has(m)) continue;
        seen.add(m);
        const mc = (m as THREE.MeshBasicMaterial).color;
        if (mc && mc.isColor) {
          const get = by[id(screen(mc))];
          if (get) color(group, mc, get);
        }
        const U = (m as THREE.ShaderMaterial).uniforms as Record<string, THREE.IUniform> | undefined;
        if (!U) continue;
        for (const name of T.uniforms) {
          const u = U[name];
          if (!u || !u.value || !(u.value as THREE.Vector3).isVector3 || bound.has(u.value as object)) continue;
          const vec = u.value as THREE.Vector3,
            was = vec.toArray(),
            get = by[id(was)];
          if (!get) continue;
          bound.add(vec);
          follow(group, () => parse3(get()), (v) => vec.set(v[0]!, v[1]!, v[2]), was).key = vec;
        }
        for (const name in grade) {
          const u = U[name];
          if (!u || !u.value || !((u.value as THREE.Vector3).isVector3 || (u.value as THREE.Color).isColor) || bound.has(u.value as object)) continue;
          const val = u.value as THREE.Vector3 | THREE.Color,
            lin = val instanceof THREE.Color ? [val.r, val.g, val.b] : val.toArray(),
            was = screen(tmpC.setRGB(lin[0]!, lin[1]!, lin[2]!)),
            [gain, k] = grade[name]!;
          bound.add(val);
          follow(
            group,
            () => {
              if (!dark()) return was;
              const g = parse3(tok("--glow", "#7fe3c4"));
              return was.map((x, i) => (x + (g[i]! - x) * k) * gain);
            },
            (v) => {
              const c = v === was ? tmpC.setRGB(lin[0]!, lin[1]!, lin[2]!) : linear(v); // back in light: the look's own numbers, to the bit
              if (val instanceof THREE.Color) val.copy(c);
              else val.set(c.r, c.g, c.b);
            },
            was,
          ).key = val;
        }
        for (const name of T.glass.flash) {
          const u = U[name];
          if (u && typeof u.value === "number") (flashes[group] || (flashes[group] = [])).push({ u: u as { value: number }, was: 0, at: -1e9, mute: false, shown: 0 });
        }
      }
    });
  }
  function write(e: number) {
    for (const g in groups)
      for (const s of groups[g]!) {
        if (s.cur === s.to) continue;
        s.cur = e >= 1 ? s.to : s.from.map((a, i) => a + (s.to[i]! - a) * e);
        s.put(s.cur);
      }
    shade = e >= 1 ? shadeTo : shadeFrom + (shadeTo - shadeFrom) * e;
  }

  return {
    get pal() {
      return P();
    },
    dark,
    tok,
    follow,
    color,
    linearVec,
    adoptColor,
    rig,
    adopt,
    use(p) {
      pal = p;
    },
    clear(group) {
      for (const s of groups[group] || []) if (s.key) bound.delete(s.key);
      delete groups[group];
      delete flashes[group];
    },
    apply(p, ms = 0) {
      pal = p;
      let moved = false;
      for (const g in groups)
        for (const s of groups[g]!) {
          s.from = s.cur;
          s.to = s.get();
          if (!same(s.cur, s.to)) moved = true;
        }
      shadeFrom = shade;
      shadeTo = dark() ? 1 : 0;
      if (ms > 0 && (moved || shadeFrom !== shadeTo)) fade = { t0: performance.now(), ms };
      else {
        fade = null;
        write(1);
      }
    },
    frame() {
      if (!fade) return;
      const x = Math.min(1, (performance.now() - fade.t0) / fade.ms);
      write(x >= 1 ? 1 : easeA(x));
      if (x >= 1) fade = null;
    },
    // The flash at the glass break, in dark: at most DARK3D.glass.cap of what the look asks for, and one flash only:
    // a flash that starts within `gap` seconds of the last one is not shown. In light nothing is touched.
    flash(group) {
      const list = flashes[group];
      if (!list) return;
      const now = performance.now(),
        cap = 1 + (T.glass.cap - 1) * shade;
      for (const f of list) {
        const raw = f.u.value;
        if (shade <= 0) {
          f.was = f.shown = raw;
          continue;
        }
        if (raw === f.shown) continue; // the glass did not write this frame (it is out of sight): leave it
        if (raw - f.was > 0.25) {
          if (now - f.at < T.glass.gap * 1000) f.mute = true;
          else {
            f.at = now;
            f.mute = false;
          }
        } else if (raw < 0.02) f.mute = false;
        f.was = raw;
        f.shown = f.u.value = f.mute ? 0 : raw * cap;
      }
    },
    get slots() {
      const o: Record<string, number> = {};
      for (const g in groups) o[g] = groups[g]!.length;
      return o;
    },
    get shade() {
      return shade;
    },
    get fading() {
      return !!fade;
    },
    get flashes() {
      const o: { raw: number; shown: number; mute: boolean }[] = [];
      for (const g in flashes) for (const f of flashes[g]!) o.push({ raw: f.was, shown: f.shown, mute: f.mute });
      return o;
    },
  };
}
// ---------- end DARK MODE ----------
