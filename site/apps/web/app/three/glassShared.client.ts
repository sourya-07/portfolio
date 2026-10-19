import * as THREE from "three";
import type { Avatar, PoseWeights } from "./avatar.client";
import { clamp01, lerp, rnd, smooth } from "./math.client";
import type { Theme3D } from "./theme3d.client";
import { LoopColor, makeTileSet } from "./tiles.client";

// GLASS SHARED (the 6 Dec redesign, design/demo/src/glass.js block GLASS SHARED, ported with its numbers): the pane
// cut into pieces, one piece's shape, how a piece is drawn, the beat at the hit, the calm fade of reduced motion, the
// technology tiles carried through the break, soft lights, dust and the flash. Used by the break in the last gate
// (glassB.client.ts, the owner's pick); the demo's other look (A) and its rectangle edge are not ported.

/** What the dark scene hands a look every frame (after the camera and the avatar are placed). */
export interface GlassView {
  aspect: number;
  fx: number;
  fy: number;
  lookY: number;
  av: Avatar | null;
}

/** Where the dark scene has put the avatar this frame and where it must land (a look's pose()). */
export interface GlassPoseIn {
  t: number;
  p: number;
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  restX: number;
  restY: number;
  restS: number;
}

/** A look's pose: the pose weights and where the head looks. */
export interface GlassPosed {
  w: PoseWeights;
  lx: number;
  ly: number;
}

/**
 * What the glass break hands the dark scene (the demo's contract at the top of GLASS LOOKS; the demo's optional
 * `pre`, look A's second picture, is not needed by B):
 * - extra: how much longer the run's progress goes (lib/glass.ts);
 * - fall(p): how much further the avatar falls, added to the tunnel's depth;
 * - update(...): every frame after the camera and the avatar are placed; it may move the camera;
 * - pose(av, s): places (and may pose) the avatar itself from p = 0.9 to the landing, or null;
 * - fading(): the reduced-motion fade is running (a frozen page must keep drawing until it ends);
 * - dispose(): frees what disposeTree (tokens.client.ts) does not: the dust's points.
 */
export interface GlassBreak {
  extra: number;
  /** The number of pieces (checks). */
  shards: number;
  fall(p: number): number;
  update(t: number, p: number, camera: THREE.PerspectiveCamera, camZ: number, frozen: boolean, rm: boolean, view: GlassView): void;
  pose(av: Avatar, s: GlassPoseIn): GlassPosed | null;
  fading(): boolean;
  dispose(): void;
}

type R8 = [number, number, number, number, number, number, number, number];

/** One piece: four corners (a = d for a three-cornered one), its middle, how far from the hit (0..1), the way out. */
export interface Piece {
  a: THREE.Vector2;
  b: THREE.Vector2;
  c: THREE.Vector2;
  d: THREE.Vector2;
  tri: boolean;
  mid: THREE.Vector2;
  rn: number;
  dir: THREE.Vector2;
  /** In the last ring (on the pane's edge). */
  last: boolean;
  /** Eight numbers of its own, each 0..1. */
  r: R8;
}

/** The edge of a pane, for glassPattern. */
export interface GlassEdge {
  hx: number;
  hy: number;
  round: number;
  far: number;
  /** How far the edge is from the hit along a direction (a plain function: glassPattern takes it out of the object). */
  wall: (a: number) => number;
  corners: number[];
}

// The pane cut the way glass breaks: long cracks run out from the hit, short ones join them at uneven distances, so
// pieces are small near the hit and large far from it. The last ring lies on the pane's edge, with a crack into each
// of its corners. Some large pieces are cut once more, corner to corner. NS: how many long cracks; NR: how many
// rings. The count of pieces depends only on seed, NS and NR, never on the size.
export function glassPattern(seed: number, edge: GlassEdge, NS: number, NR: number): Piece[] {
  const R = rnd(seed),
    TAU = Math.PI * 2,
    V = (x: number, y: number) => new THREE.Vector2(x, y),
    { hx, hy, wall, corners, round, far } = edge;
  const ang: number[] = [];
  for (let j = 0; j < NS; j++) ang.push(((j + (R() - 0.5) * 0.6) / NS) * TAU);
  for (const c of corners) {
    // a crack into each corner: the nearest one is moved there
    const a = (c + TAU) % TAU;
    let best = 0,
      gap = 9;
    for (let j = 0; j < NS; j++) {
      const g = Math.abs(((ang[j]! - a + Math.PI * 3) % TAU) - Math.PI);
      if (g < gap) {
        gap = g;
        best = j;
      }
    }
    ang[best] = a;
  }
  ang.sort((a, b) => a - b);
  const at = (a: number, f: number) => {
    const r = f >= 1 ? wall(a) : f * lerp(round, wall(a), smooth(0.3, 1, f));
    return V(hx + Math.cos(a) * r, hy + Math.sin(a) * r);
  };
  const out: Piece[] = [];
  const add = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, d: THREE.Vector2, ring: number) => {
    const tri = a === d,
      mid = tri ? V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3) : V((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);
    const dx = mid.x - hx,
      dy = mid.y - hy,
      dist = Math.hypot(dx, dy) || 1e-6;
    out.push({ a, b, c, d, tri, mid, rn: Math.min(1, dist / far), dir: V(dx / dist, dy / dist), last: ring === NR - 1, r: [R(), R(), R(), R(), R(), R(), R(), R()] });
  };
  const hit = V(hx, hy);
  for (let j = 0; j < NS; j++) {
    const a0 = ang[j]!,
      a1 = j + 1 < NS ? ang[j + 1]! : ang[0]! + TAU;
    const f = [0];
    for (let k = 1; k <= NR; k++) f.push(k === NR ? 1 : Math.pow(k / NR, 1.75) * (0.84 + 0.32 * R())); // this sector's own distances
    for (let k = 0; k < NR; k++) {
      const cut = R() < (k >= NR - 3 ? 0.45 : 0.12); // decided for every place, so the count never depends on the size
      if (k === 0) {
        add(hit, at(a0, f[1]!), at(a1, f[1]!), hit, 0);
        continue;
      }
      const a = at(a0, f[k]!),
        b = at(a0, f[k + 1]!),
        c = at(a1, f[k + 1]!),
        d = at(a1, f[k]!);
      if (cut) {
        add(a, b, c, a, k);
        add(a, c, d, a, k);
      } else add(a, b, c, d, k);
    }
  }
  return out;
}

/** A six-sided pane, flat at the top and bottom like the tunnel's gates (r: from its middle to a flat side), hit in the middle. */
export function glassHexEdge(r: number): GlassEdge {
  const step = Math.PI / 3;
  return {
    hx: 0,
    hy: 0,
    round: r * 1.05,
    far: r / Math.cos(Math.PI / 6),
    wall: (a) => r / Math.cos((((a % step) + step) % step) - step / 2),
    corners: [0, 1, 2, 3, 4, 5].map((i) => i * step),
  };
}

/** One piece: a four-cornered slab, 1 thick, its corners given per piece (aAB, aCD). Both faces and the four thin sides. */
function glassPrism(): THREE.BufferGeometry {
  const st: number[] = [],
    z: number[] = [],
    side: number[] = [],
    idx: number[] = [],
    C = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const;
  const v = (c: number, zz: number, s: number) => {
    st.push(C[c]![0], C[c]![1]);
    z.push(zz);
    side.push(s);
    return z.length - 1;
  };
  for (const zz of [0.5, -0.5]) {
    const i = [0, 1, 2, 3].map((c) => v(c, zz, 0));
    idx.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!);
  }
  for (let e = 0; e < 4; e++) {
    const f = (e + 1) % 4,
      i = [v(e, 0.5, 1), v(f, 0.5, 1), v(f, -0.5, 1), v(e, -0.5, 1)];
    idx.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(z.length * 3), 3)); // unused; three wants one
  geo.setAttribute("aST", new THREE.Float32BufferAttribute(st, 2));
  geo.setAttribute("aZ", new THREE.Float32BufferAttribute(z, 1));
  geo.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  return geo;
}

// A piece that moves fast is drawn out along its path (its back edge lags), which reads as motion blur.
// Per piece: aAB, aCD its corners round its middle; aState = (how much of it shows, how cracked it is, 1 if it has three
// corners, one number for the look's own use: B keeps there how much of the frame's light is left in the piece);
// aFacet the small shift of what a cracked piece shows; aVel where it is going (for the smear).
export const GLASS_SHARD_VERT = `
attribute vec2 aST; attribute float aZ; attribute float aSide;
attribute vec4 aAB, aCD, aState; attribute vec2 aFacet; attribute vec3 aVel;
uniform float uTh, uSmear, uFlat;
varying vec2 vST, vFacet, vMid; varying float vSide, vFade, vCrack, vTri, vSeed, vZ; varying vec3 vView, vWorld;
void main() {
  vST = aST; vSide = aSide; vZ = aZ; vFade = aState.x; vCrack = aState.y; vTri = aState.z; vSeed = aState.w; vFacet = aFacet;
  vec2 xy = mix(mix(aAB.xy, aAB.zw, aST.x), mix(aCD.zw, aCD.xy, aST.x), aST.y);
  mat4 m = modelMatrix * instanceMatrix;
  vec4 world = m * vec4(xy, aZ * uTh * mix(1.0, aState.y, uFlat), 1.0); // uFlat 1: no thickness until the crack reaches the piece
  float sp = length(aVel);
  if (sp > 0.0001) { vec3 dir = aVel / sp; world.xyz += dir * min(dot(world.xyz - m[3].xyz, dir), 0.0) * min(sp * uSmear, 2.2); }
  vec4 mv = viewMatrix * world; vView = mv.xyz; vWorld = world.xyz;
  vec4 mid = projectionMatrix * viewMatrix * vec4(m[3].xyz, 1.0); vMid = mid.xy / max(mid.w, 0.001) * 0.5 + 0.5;
  gl_Position = projectionMatrix * mv;
}`;

export interface GlassShards {
  mesh: THREE.InstancedMesh;
  /** aState, four numbers per piece. */
  state: Float32Array;
  /** aVel, three numbers per piece. */
  vel: Float32Array;
  /** Lays a pattern into the mesh (the count must stay the same). */
  write(pieces: readonly Piece[], facetSize: number): void;
  flush(): void;
}

/** n pieces as one instanced mesh. */
export function glassShards(n: number, material: THREE.Material): GlassShards {
  const geo = glassPrism(),
    F = (k: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k);
      a.setUsage(THREE.DynamicDrawUsage);
      return a;
    };
  const ab = F(4),
    cd = F(4),
    st = F(4),
    facet = F(2),
    vel = F(3);
  geo.setAttribute("aAB", ab);
  geo.setAttribute("aCD", cd);
  geo.setAttribute("aState", st);
  geo.setAttribute("aFacet", facet);
  geo.setAttribute("aVel", vel);
  const mesh = new THREE.InstancedMesh(geo, material, n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh,
    state: st.array as Float32Array,
    vel: vel.array as Float32Array,
    write(pieces, facetSize) {
      pieces.forEach((s, i) => {
        const m = s.mid;
        ab.setXYZW(i, s.a.x - m.x, s.a.y - m.y, s.b.x - m.x, s.b.y - m.y);
        cd.setXYZW(i, s.c.x - m.x, s.c.y - m.y, s.d.x - m.x, s.d.y - m.y);
        const a = s.r[0] * Math.PI * 2,
          k = facetSize * (0.35 + 0.65 * s.r[1]);
        facet.setXY(i, Math.cos(a) * k, Math.sin(a) * k);
        st.setXYZW(i, 1, 0, s.tri ? 1 : 0, s.r[2]);
      });
      ab.needsUpdate = cd.needsUpdate = facet.needsUpdate = st.needsUpdate = true;
    },
    flush() {
      st.needsUpdate = vel.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** The beat at the moment of breaking, on the clock: 1 at the hit, gone in about half a second. Scrolling back up gives none. */
export function glassBeat(): (t: number, b: number, frozen: boolean) => { since: number; k: number } {
  let was = -1,
    hitAt = -9;
  return (t, b, frozen) => {
    if (!frozen && was < 0 && b >= 0 && b < 0.3) hitAt = t;
    was = b;
    const since = t - hitAt;
    return { since, k: frozen || since < 0 || since > 0.7 ? 0 : Math.exp(-since * 6.5) };
  };
}

export interface GlassCalm {
  update(p: number, camera: THREE.Camera, on: boolean): void;
  /** The dip is running (a frozen page keeps drawing until it ends). */
  fading(): boolean;
}

/**
 * Reduced motion: no glass and no flight. When the page moves from the run's held pose to the contact scene, the
 * picture dips through the dark for a moment (a plain fade of 520 ms, the only thing that plays).
 */
export function glassCalmFade(scene: THREE.Scene, dark: string): GlassCalm {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(dark), transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  veil.frustumCulled = false;
  veil.renderOrder = 50;
  veil.visible = false;
  scene.add(veil);
  let side: boolean | null = null,
    at = -1e9,
    k = 0;
  return {
    update(p, camera, on) {
      const now = performance.now(),
        s = p >= 0.9;
      if (side !== null && s !== side && on) at = now;
      side = s;
      k = on ? Math.max(0, 1 - (now - at) / 520) : 0;
      veil.visible = k > 0.003;
      if (!veil.visible) return;
      mat.opacity = k * k * (3 - 2 * k);
      veil.position.copy(camera.position);
      veil.position.z -= 1;
      veil.scale.set(3, 3, 1);
    },
    fading: () => k > 0.003,
  };
}

export interface GlassTiles {
  mesh: THREE.InstancedMesh;
  /** b: how far the break has gone; reach: how far along z the furthest tile goes (negative: away from the camera);
   * spread: the sideways scale; limit: a tile fades and is gone before this z (0: no limit). */
  place(b: number, reach: number, spread: number, limit: number): void;
}

/**
 * A few of the tunnel's technology tiles are carried through the break with the pieces (the demo's glassTiles; only
 * with the tunnel's icons on, and only with a renderer, which draws the marks' picture). The tone is the Mint tunnel
 * tiles' own (#b6cbca, dark.client.ts PC[0]); ink and fog are the dark ground.
 */
export function glassTiles(renderer: THREE.WebGLRenderer | undefined, icons: boolean, n: number, seed: number, dark: string, theme?: Theme3D): GlassTiles | null {
  if (!icons || !renderer) return null;
  const set = makeTileSet(renderer, n),
    R = rnd(seed),
    C = LoopColor;
  const tone = C.parse("#b6cbca"),
    dk = C.parse(dark);
  set.tintAll(tone);
  set.mat.uniforms.uInk.value.set(dk[0]!, dk[1]!, dk[2]);
  set.mat.uniforms.uFogCol.value.set(dk[0]!, dk[1]!, dk[2]);
  // DARK MODE (K5, demo glass.js): these tiles keep the tone of the tunnel's own tiles, in place (--tunnel-near is
  // #b6cbca in light); their ink and fog follow --dark when the dark scene adopts itself (DARK3D.uniforms)
  if (theme) theme.follow("run", () => C.parse(theme.tok("--tunnel-near", "#b6cbca")).slice(0, 3), (v) => set.tintAll(v), tone.slice(0, 3));
  const items = Array.from({ length: n }, (_, i) => {
    set.setMark(i, 3 + i * 7);
    const a = ((i + R() * 0.7) / n) * Math.PI * 2;
    return { x: Math.cos(a), y: Math.sin(a), wait: 0.015 + 0.09 * R(), start: 0.2 + 0.4 * R(), out: 0.9 + 2.0 * R(), go: 0.35 + 0.65 * R(), drop: 0.3 + 1.1 * R(), size: 0.32 + 0.2 * R(), ph: R() * 6.28, roll: (R() - 0.5) * 2.4 };
  });
  set.mesh.renderOrder = 4;
  set.mesh.visible = false;
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    sc = new THREE.Vector3(),
    eu = new THREE.Euler();
  return {
    mesh: set.mesh,
    place(b, reach, spread, limit) {
      set.mesh.visible = b > 0 && b < 1;
      if (!set.mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const t = items[i]!,
          k = clamp01((b - t.wait) / 0.86),
          e = 1 - Math.pow(1 - k, 2.6);
        v.set(t.x * (t.start + t.out * e) * spread, (t.y * (t.start * 0.6 + t.out * e) - t.drop * k * k) * spread, reach * t.go * e);
        const near = limit ? v.z / limit : 0,
          size = t.size * spread * smooth(0, 0.07, k) * (1 - smooth(0.7, 1, k)) * (1 - smooth(0.56, 0.8, near));
        q.setFromEuler(eu.set(0.55 * Math.sin(e * 6 + t.ph), 0.65 * Math.sin(e * 4.4 + t.ph * 1.7), t.roll * (0.3 + 0.7 * e))); // its marked face stays toward the camera: it sways and rolls, it does not tumble
        m.compose(v, q, sc.setScalar(Math.max(0.0001, size)));
        set.mesh.setMatrixAt(i, m);
      }
      set.flush();
    },
  };
}

/** The vertex shader of the flat soft shapes (the soft lights and the flash): vP is the plane's own -1..1. */
export const GLASS_PLANE_VERT = "varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";

// a soft round light (or shadow): strongest in the middle, gone at the rim with no edge to see
const GLASS_SOFT_FRAG =
  "uniform vec3 uCol; uniform float uA, uAdd; varying vec2 vP; void main() { float r = length(vP), a = uA * max(0.0, exp(-r * r * 4.0) - 0.0183) / 0.9817; if (a < 0.0015) discard; gl_FragColor = vec4(uCol * mix(1.0, a, uAdd), mix(a, 1.0, uAdd));\n#include <colorspace_fragment>\n}";
export type SoftUniforms = { uCol: { value: THREE.Vector3 }; uA: { value: number }; uAdd: { value: number } };
/** The demo's glassSoft: a 2 x 2 plane (scale it to the size), its strength in u.uA. */
export function glassSoft(col: THREE.Vector3, additive: boolean): { mesh: THREE.Mesh; u: SoftUniforms } {
  const u: SoftUniforms = { uCol: { value: col }, uA: { value: 0 }, uAdd: { value: additive ? 1 : 0 } };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLASS_PLANE_VERT, fragmentShader: GLASS_SOFT_FRAG, transparent: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return { mesh, u };
}

// dust: the smallest bits of glass, thrown out with the pieces; each one twinkles
const GLASS_DUST_VERT = `
attribute vec4 aSeed; attribute vec3 aDir; uniform float uB, uPx, uT, uAway; varying float vA;
void main() {
  float k = clamp((uB - aSeed.x * 0.1) / 0.92, 0.0, 1.0), e = 1.0 - pow(1.0 - k, 3.2);
  vec3 p = vec3(aDir.xy * (0.1 + aSeed.y * 0.9), 0.0) + vec3(aDir.xy * (1.2 + 5.0 * aSeed.z), uAway * (2.0 + 13.0 * aSeed.w)) * e + vec3(0.0, -3.5 * k * k * aSeed.y, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vA = step(0.0001, k) * (1.0 - smoothstep(0.5, 1.0, k)) * (0.45 + 0.55 * sin(uT * (5.0 + 9.0 * aSeed.y) + aSeed.z * 40.0));
  gl_PointSize = uPx * (1.2 + 3.6 * aSeed.w * aSeed.w) * (10.0 / max(1.5, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;
const GLASS_DUST_FRAG = `
uniform vec3 uCol; varying float vA;
void main() { vec2 q = gl_PointCoord - 0.5; float a = vA * (1.0 - smoothstep(0.1, 0.5, length(q))); if (a < 0.004) discard; gl_FragColor = vec4(uCol * a, 1.0);
  #include <colorspace_fragment>
}`;

export type DustUniforms = { uB: { value: number }; uPx: { value: number }; uT: { value: number }; uAway: { value: number }; uCol: { value: THREE.Vector3 } };

export function glassDust(n: number, seed: number, col: THREE.Vector3): { pts: THREE.Points; u: DustUniforms } {
  const R = rnd(seed),
    seedA = new Float32Array(n * 4),
    dir = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    dir.set([Math.cos(a), Math.sin(a), 1], i * 3);
    seedA.set([R(), R(), R(), R()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seedA, 4));
  geo.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  const u: DustUniforms = { uB: { value: -1 }, uPx: { value: 1 }, uT: { value: 0 }, uAway: { value: 1 }, uCol: { value: col } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLASS_DUST_VERT, fragmentShader: GLASS_DUST_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 8;
  return { pts, u };
}

// the burst of light at the hit, and the ring that runs out from it (both on the clock)
const GLASS_FLASH_FRAG = `
uniform vec3 uCol; uniform float uBeat, uRing; varying vec2 vP;
void main() { float r = length(vP); float a = uBeat * uBeat * (exp(-r * r * 34.0) * 0.6 + exp(-r * 5.0) * 0.14) + uBeat * 0.32 * exp(-(r - uRing) * (r - uRing) * 900.0) * step(0.001, uRing);
  a *= 1.0 - smoothstep(0.8, 1.0, r); if (a < 0.003) discard; gl_FragColor = vec4(uCol * a, 1.0);
  #include <colorspace_fragment>
}`;

export type FlashUniforms = { uCol: { value: THREE.Vector3 }; uBeat: { value: number }; uRing: { value: number } };

/** behind: things in front of it hide it (the avatar is in front of the glass in the last gate). */
export function glassFlash(col: THREE.Vector3, behind: boolean): { mesh: THREE.Mesh; u: FlashUniforms } {
  const u: FlashUniforms = { uCol: { value: col }, uBeat: { value: 0 }, uRing: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLASS_PLANE_VERT, fragmentShader: GLASS_FLASH_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: behind });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.visible = false;
  return { mesh, u };
}

/** Compiles a scene's programs in the background once (KHR_parallel_shader_compile where the browser has it). */
export function warmUp(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
  void renderer.compileAsync(scene, camera).catch(() => undefined);
}

/** Frees a Points object's geometry and material (disposeTree in tokens.client.ts covers meshes and lines only). */
export function disposePoints(pts: THREE.Points): void {
  pts.geometry.dispose();
  (pts.material as THREE.Material).dispose();
}
