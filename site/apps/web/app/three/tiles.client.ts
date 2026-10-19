import * as THREE from "three";
import { TECH } from "./tech.client";

// The one-tone technology tiles (phase 6h): the TILE / techAtlas / tileGeometry / makeTileSet part of the demo's
// loop.js (final picks, 6 Dec), and LoopColor, the colour rule the loop and the companion's tiles share. Keep the
// behaviour and the numbers. Small slabs with a technology mark pressed into the face: one texture for all marks, one
// slab, one material, drawn as instances (one draw call a set). Used by the run's tunnel (dark.client.ts), the Pipeline
// loop (pipeline.client.ts) and the companion's three props (companion.client.ts).

export type Rgb = [number, number, number];
/** A parsed colour: three numbers 0..1, and a fourth (alpha) when the source had one. */
export type Rgba = number[];

// ---------- colour: how strong the loop may be ----------
// Text lies over the loop, so its strongest colour is worked out, not picked: the furthest step from the ground toward
// a hue on which the page's weakest text still reads at 4.7 : 1 (AA asks 4.5), also where a daylight glow lies on top.
// Everything a loop draws is a mix of the ground and that colour, so no spot can be worse than this one.
const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export const LoopColor = {
  /** "#rgb", "#rrggbb", "rgb(r, g, b)" or "rgba(r, g, b, a)" to [r, g, b] in 0..1 (and a fourth number if there is one). */
  parse(input: string): Rgba {
    const s = String(input).trim();
    if (s[0] === "#") {
      // #rgb, #rgba, #rrggbb and #rrggbbaa: the site's CSS build writes rgba() custom properties as 8-digit hex
      // (--bg-mint: #5cbeb01c), and the alpha must survive or the glows drop out of the contrast rule
      const raw = s.slice(1),
        h = raw.length <= 4 ? raw.replace(/./g, "$&$&") : raw;
      const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
      return h.length >= 8 ? [...c, parseInt(h.slice(6, 8), 16) / 255] : c;
    }
    const m = (s.match(/[\d.]+/g) || ["0", "0", "0"]).map(Number);
    return m.length > 3 ? [m[0]! / 255, m[1]! / 255, m[2]! / 255, m[3]!] : [m[0]! / 255, m[1]! / 255, m[2]! / 255];
  },
  lum(c: Rgba): number {
    return 0.2126 * lin(c[0]!) + 0.7152 * lin(c[1]!) + 0.0722 * lin(c[2]!);
  },
  ratio(a: Rgba, b: Rgba): number {
    const x = LoopColor.lum(a),
      y = LoopColor.lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  },
  mix(a: Rgba, b: Rgba, t: number): Rgb {
    return [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
  },
  /**
   * The furthest step from `bg` toward `to` on which every text colour still reads at `min` : 1, also under each
   * glow (a colour with alpha) and under all of them.
   */
  safe(bg: Rgba, to: Rgba, texts: readonly Rgba[], glows: readonly Rgba[] = [], min = 4.7): Rgb {
    const reads = (t: number) => {
      const c = LoopColor.mix(bg, to, t),
        spots: Rgba[] = [c];
      let all: Rgba = c;
      for (const g of glows) {
        spots.push(LoopColor.mix(c, g, g[3]!));
        all = LoopColor.mix(all, g, g[3]!);
      } // under one glow, and under all of them
      spots.push(all);
      return spots.every((k) => texts.every((tx) => LoopColor.ratio(tx, k) >= min));
    };
    let lo = 0,
      hi = 1;
    if (reads(1)) return [to[0]!, to[1]!, to[2]!];
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      if (reads(m)) lo = m;
      else hi = m;
    }
    return LoopColor.mix(bg, to, lo);
  },
};

// ---------- the tiles ----------
export const TILE = { cols: 7, rows: 5 } as const;
// one mark picture per renderer (a new stage after a route change has a new renderer); one slab shape for all
let atlas: THREE.CanvasTexture | null = null,
  atlasOwner: THREE.WebGLRenderer | null = null,
  tileGeo: THREE.BufferGeometry | null = null;

// One picture holding every mark. It stores no colour, only how much of the tile's own tone shows: the face a little
// under full, the mark near none (so the colour behind it shows: it reads as pressed in), a dark lip on its upper
// left edge and a light lip on its lower right one.
function techAtlas(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  if (atlas && atlasOwner === renderer) return atlas;
  const cell = Math.min(innerWidth, innerHeight) < 600 ? 128 : 192,
    { cols, rows } = TILE;
  const cv = document.createElement("canvas");
  cv.width = cols * cell;
  cv.height = rows * cell;
  const g = cv.getContext("2d");
  if (!g) throw new Error("no 2D canvas for the tile marks");
  const tone = (v: number) => {
    const k = Math.round(v * 255);
    return `rgb(${k},${k},${k})`;
  };
  g.fillStyle = tone(0.86);
  g.fillRect(0, 0, cv.width, cv.height);
  const s = (cell * 0.56) / 24,
    lip = cell * 0.014;
  TECH.forEach(([, d], i) => {
    const x = (i % cols) * cell + (cell - 24 * s) / 2,
      y = Math.floor(i / cols) * cell + (cell - 24 * s) / 2,
      path = new Path2D(d);
    const at = (dx: number, dy: number, fill: string) => {
      g.save();
      g.translate(x + dx, y + dy);
      g.scale(s, s);
      g.fillStyle = fill;
      g.fill(path);
      g.restore();
    };
    at(lip, lip, tone(1));
    at(0, 0, tone(0.04));
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.clip(path);
    g.translate((lip * 1.3) / s, (lip * 1.3) / s);
    g.fillStyle = tone(0.2);
    g.fill(path);
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  atlasOwner = renderer;
  return (atlas = t);
}

// One slab, 1 x 1 x 0.16 with rounded corners and a small bevel. Only its face carries the mark.
function tileGeometry(): THREE.BufferGeometry {
  if (tileGeo) return tileGeo;
  const h = 0.47,
    r = 0.13,
    s = new THREE.Shape();
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 5 });
  geo.translate(0, 0, -0.05);
  const pos = geo.attributes.position!,
    nor = geo.attributes.normal!,
    uv = geo.attributes.uv!,
    shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const nz = nor.getZ(i);
    if (nz > 0.99) {
      uv.setXY(i, pos.getX(i) + 0.5, pos.getY(i) + 0.5);
      shade[i] = 1;
    } // the face
    else {
      uv.setXY(i, 0.04, 0.04);
      shade[i] = nz > 0.05 ? 0.66 + 0.3 * nz : nz < -0.5 ? 0.4 : 0.56;
    } // bevel, edge and back: plain, a step down
  }
  geo.setAttribute("aShade", new THREE.BufferAttribute(shade, 1));
  geo.deleteAttribute("normal");
  return (tileGeo = geo);
}

const TILE_VERT = `
attribute vec2 aCell; attribute vec3 aTint; attribute float aShade;
uniform vec2 uGrid;
varying vec2 vAt; varying vec3 vTint; varying float vShade; varying float vDepth;
void main() {
  vAt = uv * uGrid + aCell; vTint = aTint; vShade = aShade;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
// colours here are plain screen values (sRGB), mixed the way the page mixes colours, so the result is exact
const TILE_FRAG = `
uniform sampler2D map; uniform vec3 uInk; uniform vec3 uFogCol; uniform vec2 uFog;
varying vec2 vAt; varying vec3 vTint; varying float vShade; varying float vDepth;
void main() {
  vec3 c = mix(uInk, vTint, texture2D(map, vAt).g * vShade);
  gl_FragColor = vec4(mix(c, uFogCol, smoothstep(uFog.x, uFog.y, vDepth)), 1.0);
}`;

export interface TileUniforms {
  [k: string]: THREE.IUniform;
  map: THREE.IUniform<THREE.Texture>;
  uGrid: THREE.IUniform<THREE.Vector2>;
  uInk: THREE.IUniform<THREE.Vector3>;
  uFogCol: THREE.IUniform<THREE.Vector3>;
  uFog: THREE.IUniform<THREE.Vector2>;
}

export interface TileSet {
  mesh: THREE.InstancedMesh;
  mat: THREE.ShaderMaterial & { uniforms: TileUniforms };
  n: number;
  /** Three numbers a tile: its tone, in screen values. Call flush() after writing. */
  tint: Float32Array;
  setMark(i: number, k: number): void;
  setTint(i: number, c: Rgba): void;
  tintAll(c: Rgba): void;
  flush(): void;
}

/** Sets a vector uniform from a colour (three numbers). */
export const setVec = (u: THREE.IUniform<THREE.Vector3>, c: Rgba): void => {
  u.value.set(c[0]!, c[1]!, c[2]);
};

/** n tiles as one instanced mesh. tint: three numbers a tile (its tone, screen values); ink: what shows in the mark. */
export function makeTileSet(renderer: THREE.WebGLRenderer, n: number): TileSet {
  const geo = tileGeometry().clone();
  const cellAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  const tintAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  tintAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aCell", cellAttr);
  geo.setAttribute("aTint", tintAttr);
  const uniforms: TileUniforms = {
    map: { value: techAtlas(renderer) },
    uGrid: { value: new THREE.Vector2(1 / TILE.cols, 1 / TILE.rows) },
    uInk: { value: new THREE.Vector3() },
    uFogCol: { value: new THREE.Vector3() },
    uFog: { value: new THREE.Vector2(1e6, 2e6) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: TILE_VERT, fragmentShader: TILE_FRAG }) as TileSet["mat"];
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const tint = tintAttr.array as Float32Array;
  const set: TileSet = {
    mesh,
    mat,
    n,
    tint,
    setMark(i, k) {
      k %= TECH.length;
      cellAttr.setXY(i, (k % TILE.cols) / TILE.cols, 1 - (Math.floor(k / TILE.cols) + 1) / TILE.rows);
      cellAttr.needsUpdate = true;
    },
    setTint(i, c) {
      tint[i * 3] = c[0]!;
      tint[i * 3 + 1] = c[1]!;
      tint[i * 3 + 2] = c[2]!;
    },
    tintAll(c) {
      for (let i = 0; i < n; i++) set.setTint(i, c);
      tintAttr.needsUpdate = true;
    },
    flush() {
      tintAttr.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
  return set;
}

/** Frees this renderer's mark picture (the stage's dispose; the next renderer builds its own). */
export function disposeTiles(renderer: THREE.WebGLRenderer): void {
  if (atlasOwner !== renderer) return;
  atlas?.dispose();
  atlas = null;
  atlasOwner = null;
}
