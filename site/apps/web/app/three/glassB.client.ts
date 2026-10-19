import * as THREE from "three";
import { GLASS } from "../lib/glass";
import { glassLin, glassPal, mixHex, screenOf, v3 } from "./glassPalette.client";
import {
  GLASS_SHARD_VERT,
  disposePoints,
  glassBeat,
  glassCalmFade,
  glassDust,
  glassFlash,
  glassHexEdge,
  glassPattern,
  glassShards,
  glassSoft,
  glassTiles,
  warmUp,
  type GlassBreak,
  type Piece,
} from "./glassShared.client";
import { clamp01, lerp, smooth } from "./math.client";
import type { Theme3D } from "./theme3d.client";
import type { Palette } from "./tokens.client";

// GLASS B "Through the last gate" (the 6 Dec redesign, the owner's pick: design/demo/src/glass.js block GLASS B,
// buildGlassB, ported with its numbers; Mint only, the demo's Night and Signal colours are not ported).
// The camera keeps following the avatar, as it did all the way down the tunnel. The last gate is not open: a thick
// six-sided pane stands in a heavy frame at the end of a dark hall with a polished floor. The frame lights the glass
// from its edge (amber), so the pane glows softly at its rim and every crack blazes. The avatar dives into it, away
// from the visitor, a dark shape against the light; the glass gives way and is thrown on ahead; the gate then comes
// past the camera like every gate before it, with its teeth of glass, and the page flies through the pieces that hang
// in the air. Beyond, the avatar turns round and lands in the contact scene.
// No second picture is drawn here: what a piece shows is worked out in its own shader. Scroll drives everything both
// ways; only the flash, the ring, the shake and the sparkle of the dust run on the clock. Reduced motion: no glass at
// all, the picture dips through the dark once between the run's held pose and the contact scene (glassCalmFade).
// The shaders are the demo's, character for character.
const GLASSB_FRAG = `
uniform vec4 uView; uniform vec2 uGate; uniform float uGateR, uAspect, uFar;
uniform vec3 uTint, uEdge, uGlint, uAmber, uHot, uKey, uDark, uSideCol;
uniform float uShow, uBeat, uLit, uT, uClear;
varying vec2 vST, vFacet, vMid; varying float vSide, vFade, vCrack, vTri, vSeed, vZ; varying vec3 vView, vWorld;
float sdHex(vec2 p, float r) { const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
// what lies beyond the gate, seen through thick glass: only soft discs of light (the contact scene, far out of focus)
vec3 beyond(vec2 uv) {
  vec2 q = (uv - uGate) / uFar; q.x *= uAspect; vec3 c = vec3(0.0);   // uFar, not the gate's own size: the lights beyond do not grow with the gate
  c += uAmber * 0.26 * (1.0 - smoothstep(0.02, 0.3, length(q - vec2(-0.44, 0.2))));
  c += uTint * 0.15 * (1.0 - smoothstep(0.02, 0.26, length(q - vec2(0.48, -0.12))));
  c += uAmber * 0.2 * (1.0 - smoothstep(0.02, 0.18, length(q - vec2(0.2, 0.44))));
  c += uTint * 0.1 * (1.0 - smoothstep(0.02, 0.2, length(q - vec2(-0.2, -0.46))));
  c += uGlint * 0.07 * (1.0 - smoothstep(0.01, 0.13, length(q - vec2(0.03, 0.03))));
  return c;
}
void main() {
  vec3 V = normalize(-vView), n = normalize(cross(dFdx(vView), dFdy(vView)));
  if (dot(n, V) < 0.0) n = -n;
  float nv = dot(n, V), fres = pow(1.0 - nv, 3.0), lit = uLit * vSeed;      // vSeed: how much of the frame's light is still in this piece
  vec3 H = normalize(uKey + V); float spec = pow(max(dot(n, H), 0.0), 120.0);
  vec2 suv = (gl_FragCoord.xy - uView.xy) / uView.zw;
  vec3 col; float a;
  if (vSide > 0.5) {
    // the polished edge: the frame's light runs out through it
    float corner = smoothstep(0.24, 0.5, abs(vZ)), l = max(dot(n, uKey), 0.0);
    vec3 cold = uSideCol * (0.08 + 0.5 * l * l + 0.4 * fres) + uGlint * corner * 0.26;                 // clear glass, as in look A
    vec3 warm = (uAmber * 1.25 + uHot * 0.5 * corner) * (0.45 + 0.55 * l + 0.6 * fres);                // with the frame's light still in it
    col = mix(cold, warm, lit) + uGlint * (pow(max(dot(n, H), 0.0), 30.0) + 0.5 * uBeat);
    a = 0.95;
  } else {
    vec4 d4 = vec4(mix(vST.x, 1.0, vTri), 1.0 - vST.x, vST.y, 1.0 - vST.y), w4 = fwidth(d4) + 1e-5;
    vec4 a4 = smoothstep(w4 * 0.35, w4 * 1.7, d4), b4 = smoothstep(vec4(0.0), w4 * 10.0, d4);
    float rim = 1.0 - min(min(a4.x, a4.y), min(a4.z, a4.w)), bevel = 1.0 - min(min(b4.x, b4.y), min(b4.z, b4.w));
    float loose = min(1.0, (1.0 - abs(n.z)) * 5.0);
    vec2 off = n.xy * 0.1 + vFacet * vCrack;
    // edge-lit glass: a bright line just inside the frame and a soft fall inward, along all six sides; and wherever
    // it is cracked the light gets out. The amber is limited softly, so however much light there is it stays amber.
    vec2 gq = (mix(suv, vMid, 0.25 * loose) + off - uGate) / uGateR; gq.x *= uAspect;
    float hd = min(sdHex(gq, 1.0), 0.0);                                         // 0 at the pane's rim, -1 in its middle
    float am = (0.012 + 0.55 * exp(hd * 26.0) + 0.11 * exp(hd * 6.0) + 0.5 * bevel * vCrack) * lit;
    // the sheen of a whole pane: two slim streaks near its upper left
    float sx = gq.x * 0.5 - gq.y * 0.42 + 0.56;
    float sheen = (exp(-sx * sx * 500.0) * 0.55 + exp(-(sx - 0.07) * (sx - 0.07) * 2600.0) * 0.7) * (1.0 - uClear) * 0.075;
    col = beyond(mix(suv, vMid, 0.3 * loose) + off) * (1.0 - 0.6 * uClear) + uDark * 0.6 * (1.0 - uClear)
      + uAmber * (1.0 - exp(-am * 2.2)) * 0.9
      + uTint * (0.03 + 0.07 * smoothstep(0.1, 0.9, vST.x * 0.55 + vST.y * 0.45) + 0.16 * smoothstep(-0.4, 0.9, reflect(-V, n).y)) * loose   // a loose piece mirrors the pale air above it
      + uGlint * (spec * 1.2 + fres * 0.18 + sheen)
      + mix(uEdge, uHot, lit) * rim * vCrack * (0.5 + 0.7 * fres + 0.9 * lit + 1.6 * uBeat);
    // a whole pane hides what is behind it; a loose piece is clear glass with bright edges
    a = mix(1.0, 0.5 + 0.4 * fres + 0.6 * rim * vCrack + 0.3 * spec, uClear * smoothstep(0.0, 0.3, vCrack));
  }
  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * vFade * uShow);
  #include <colorspace_fragment>
}`;
// the polished floor of the hall: it mirrors the lit gate, most at a glancing angle, and is lost in the dark far off
const GLASSB_FLOOR_VERT = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GLASSB_FLOOR_FRAG = `
uniform vec3 uCam, uGate, uAmber, uHot, uFloor; uniform float uR, uShow, uLit, uOpen;
varying vec3 vW;
float sdHex(vec2 p, float r) { const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
void main() {
  vec3 V = normalize(vW - uCam), Rf = reflect(V, vec3(0.0, 1.0, 0.0));
  float F = 0.04 + 0.96 * pow(1.0 - max(-V.y, 0.0), 4.0);
  // where the mirrored ray meets the plane of the gate (only in front of it)
  float tz = (uGate.z - vW.z) / min(Rf.z, -1e-4); vec2 q = (vW + Rf * tz).xy - uGate.xy;
  float d = sdHex(q, uR), ahead = step(vW.z, uGate.z + 60.0) * step(uGate.z, vW.z);
  float ring = exp(-abs(d) * 5.0 / uR), pane = (1.0 - smoothstep(-uR * 0.4, 0.0, d)) * (0.1 + 0.45 * pow(clamp(1.0 + d / uR, 0.0, 1.0), 3.0));
  vec3 seen = (uAmber * (ring * 1.5 + pane * (1.0 - uOpen)) + uHot * ring * ring) * uLit * ahead;
  // the gate's light lying on the floor in front of it
  vec2 g = vW.xz - uGate.xz; float pool = exp(-dot(g, g) / (uR * uR * 5.0)) * uLit;
  float tile = 1.0 - smoothstep(0.0, fwidth(sdHex(mod(vW.xz + 2.0, 4.0) - 2.0, 1.9)) * 1.5 + 0.01, abs(sdHex(mod(vW.xz + 2.0, 4.0) - 2.0, 1.9)));
  vec3 col = uFloor * (0.55 + 2.4 * pool) + uAmber * 0.05 * pool + seen * F;
  col *= 1.0 - 0.25 * tile * exp(-length(vW.xz - uCam.xz) * 0.05);
  float far = exp(-max(0.0, length(vW.xz - uCam.xz) - 10.0) * 0.045);
  gl_FragColor = vec4(col, uShow * far);
  #include <colorspace_fragment>
}`;
// the light of the line that holds the glass, spilt on the frame's face and fading outward
const SPILL_VERT = "uniform float uSize; varying vec2 vP; void main() { vP = position.xy * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }";
const SPILL_FRAG = "uniform vec3 uCol; uniform float uA, uIn, uOut; varying vec2 vP;\nfloat sdHex(vec2 p, float r) { const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }\nvoid main() { float d = sdHex(vP, uIn), a = uA * exp(-max(d, 0.0) * 9.0) * step(0.0, d) * step(sdHex(vP, uOut), 0.0); if (a < 0.003) discard; gl_FragColor = vec4(uCol * a, 1.0);\n#include <colorspace_fragment>\n}";

interface Fly {
  wait: number;
  stay: boolean;
  far: number;
  away: number;
  drop: number;
  axis: THREE.Vector3;
  turn: number;
}

export interface GlassBOptions {
  /** Phones and the Medium tier: fewer pieces, less dust, fewer tiles. */
  lite: boolean;
  /** A phone-sized window (the demo's innerWidth < 700: smaller dust points). */
  phone: boolean;
  /** The tunnel's technology tiles are on: a few of them are carried through the break (needs `renderer`). */
  icons?: boolean;
  /** For the one background compile, the dust's pixel size and the tiles' marks; the scene tests build without one. */
  renderer?: THREE.WebGLRenderer;
  /**
   * DARK MODE (K5): the stage's Theme3D. Its colour and flash uniforms are found by name when the dark scene adopts
   * itself (DARK3D.glass); here the lamps' full strength follows the theme, the carried tiles keep the tunnel's tone,
   * and the colours worked out from the dark ground (the frame, the floor, uDark) follow --dark, so a flip lands where
   * a page opened in that theme starts.
   */
  theme?: Theme3D;
}

export function buildGlassB(scene: THREE.Scene, pal: Palette, opts: GlassBOptions): GlassBreak {
  const { lite, phone, renderer, theme } = opts,
    gp = glassPal(pal);
  // the hit; when every loose piece has flown; where the gate stands; its size; the glass's thickness; how far the
  // camera closes in during the dive
  const T20 = Math.tan((20 * Math.PI) / 180),
    HIT = GLASS.hit,
    END = 1.15,
    GZ = -11,
    RG = 3.3,
    TH = 0.11,
    PUSH = 5;
  const NS = lite ? 14 : 18,
    NR = lite ? 5 : 6;
  const amber = glassLin(gp.accent),
    hot = glassLin(gp.hot),
    cDark = new THREE.Color(gp.dark);

  const gate = new THREE.Group(); // the frame, its glass, the dust and the flash: all of it comes past the camera
  scene.add(gate);
  // ----- the frame: a heavy six-sided ring, dark, with a line of amber light where it holds the glass -----
  const hexPts = (r: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    });
  const ring = (rOut: number, rIn: number, depth: number, bevel: number) => {
    const s = new THREE.Shape();
    hexPts(rOut).forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    s.closePath();
    const h = new THREE.Path();
    hexPts(rIn)
      .reverse()
      .forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1])));
    h.closePath();
    s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 });
    g.translate(0, 0, -depth / 2);
    return g;
  };
  const K = 1 / Math.cos(Math.PI / 6); // from a hexagon's flat-to-flat half size to its corner distance
  const frameMat = new THREE.MeshStandardMaterial({ color: mixHex(gp.dark, gp.glow, 0.16), roughness: 0.42, metalness: 0.55, transparent: true, opacity: 0 });
  const frame = new THREE.Mesh(ring((RG + 0.56) * K, (RG + 0.1) * K, 0.6, 0.12), frameMat);
  frame.frustumCulled = false;
  gate.add(frame);
  if (theme) theme.color("run", frameMat.color, () => screenOf(mixHex(theme.pal.dark, theme.tok("--glass-glow", gp.glow), 0.16)));
  // the light of that line spills onto the frame's face, fading outward
  const spillU = { uCol: { value: amber }, uA: { value: 0 }, uIn: { value: RG + 0.08 }, uOut: { value: RG + 0.56 }, uSize: { value: (RG + 0.7) * K } };
  const spill = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ uniforms: spillU, vertexShader: SPILL_VERT, fragmentShader: SPILL_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  spill.position.z = 0.43;
  spill.frustumCulled = false;
  spill.renderOrder = 3;
  gate.add(spill);
  // two wider ribs stand in the hall before the gate, lit only by it: they give the dark a shape and slide out of view
  // as the camera closes in (they share the frame's material, which disposeTree frees once and then ignores)
  for (const [r, z] of [
    [RG + 1.7, 3.4],
    [RG + 3.3, 6.8],
  ] as const) {
    const rib = new THREE.Mesh(ring((r + 0.2) * K, r * K, 0.3, 0.05), frameMat);
    rib.position.z = z;
    rib.frustumCulled = false;
    gate.add(rib);
  }
  // the gate's light on the avatar: it shines from the gate toward the camera, so it lights the side turned to the gate
  // and edges the figure; the scene's own lights step back as the avatar nears the gate. It is always there (at 0 when
  // the gate is not), and update() keeps it behind the gate. In the scene itself, not in the gate: a light that came
  // and went with the gate would make every material change its program (one long frame each time).
  const lamp = new THREE.DirectionalLight(new THREE.Color(gp.accent), 0);
  scene.add(lamp, lamp.target);
  // the scene's own fill and key (lights.client.ts: the hemisphere and the key in front), with their full strengths
  // (DARK MODE: a light's full strength follows the theme, theme3d.client.ts keeps it in userData.full; this is the fallback)
  const front = scene.children
    .filter((o): o is THREE.DirectionalLight | THREE.HemisphereLight => (o instanceof THREE.DirectionalLight && o !== lamp && o.position.z > 0) || o instanceof THREE.HemisphereLight)
    .map((o) => [o, o.intensity] as const);
  const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(gp.accent), transparent: true, opacity: 0, toneMapped: false, fog: false });
  const line = new THREE.Mesh(ring((RG + 0.07) * K, (RG - 0.03) * K, 0.16, 0), lineMat);
  line.position.z = 0.36;
  line.frustumCulled = false;
  gate.add(line);
  // the light in the air round the gate
  const haze = glassSoft(amber, true);
  haze.mesh.position.z = -0.6;
  haze.mesh.scale.setScalar(RG * 2.1);
  gate.add(haze.mesh);
  // far beyond the gate, a faint cool light: what the avatar is heading for once it is through
  const beyondGlow = glassSoft(glassLin(gp.beyond), true);
  beyondGlow.mesh.renderOrder = -3;
  beyondGlow.mesh.position.z = -24;
  beyondGlow.mesh.scale.setScalar(15);
  gate.add(beyondGlow.mesh);
  // ----- the floor of the hall (it stays in the world; the gate moves over it) -----
  const FU = {
    uCam: { value: new THREE.Vector3() },
    uGate: { value: new THREE.Vector3() },
    uAmber: { value: amber },
    uHot: { value: hot },
    uFloor: { value: v3(mixHex(gp.dark, gp.glow, 0.07)) },
    uR: { value: RG },
    uShow: { value: 0 },
    uLit: { value: 1 },
    uOpen: { value: 0 },
  };
  const floorMat = new THREE.ShaderMaterial({ uniforms: FU, vertexShader: GLASSB_FLOOR_VERT, fragmentShader: GLASSB_FLOOR_FRAG, transparent: true, depthWrite: false });
  if (theme) theme.linearVec("run", FU.uFloor.value, () => screenOf(mixHex(theme.pal.dark, theme.tok("--glass-glow", gp.glow), 0.07)));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.frustumCulled = false;
  floor.renderOrder = -3;
  scene.add(floor);
  // ----- the glass -----
  const U = {
    uView: { value: new THREE.Vector4(0, 0, 1, 1) },
    uGate: { value: new THREE.Vector2(0.5, 0.5) },
    uGateR: { value: 0.3 },
    uAspect: { value: 1.6 },
    uFar: { value: 0.3 },
    uTint: { value: glassLin(gp.tint) },
    uEdge: { value: glassLin(gp.edge) },
    uGlint: { value: glassLin(gp.glint) },
    uAmber: { value: amber },
    uHot: { value: hot },
    uKey: { value: new THREE.Vector3(0.42, 0.62, 0.66).normalize() },
    uDark: { value: v3(cDark) },
    uSideCol: { value: glassLin(gp.side) },
    uShow: { value: 0 },
    uBeat: { value: 0 },
    uLit: { value: 1 },
    uT: { value: 0 },
    uClear: { value: 0 },
    uTh: { value: TH },
    uSmear: { value: 0 },
    uFlat: { value: 1 },
  };
  if (theme) theme.linearVec("run", U.uDark.value, () => theme.pal.dark);
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: GLASS_SHARD_VERT, fragmentShader: GLASSB_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const pieces = glassPattern(83, glassHexEdge(RG + 0.02), NS, NR),
    N = pieces.length,
    shards = glassShards(N, mat),
    pane = shards.mesh;
  pane.renderOrder = 5;
  gate.add(pane);
  shards.write(pieces, lite ? 0.012 : 0.016);
  const vp = new THREE.Vector4();
  pane.onBeforeRender = (r) => {
    r.getCurrentViewport(vp);
    U.uView.value.copy(vp);
  };
  const dust = glassDust(lite ? 90 : 240, 5, glassLin(gp.dust));
  dust.u.uAway.value = -1;
  gate.add(dust.pts);
  const flash = glassFlash(hot, true);
  flash.mesh.position.z = TH;
  flash.mesh.scale.setScalar(RG * 1.2);
  gate.add(flash.mesh);
  const tiles = glassTiles(renderer, !!opts.icons, lite ? 5 : 9, 57, gp.dark, theme); // thrown on ahead with the pieces
  if (tiles) gate.add(tiles.mesh);
  const calm = glassCalmFade(scene, gp.dark),
    beat = glassBeat();
  // how each piece flies: the ones near the hit are thrown on ahead of the avatar, the far ones tip and fall, and most
  // of the last ring stays in the frame as teeth and comes past the camera with it
  const fly: Fly[] = pieces.map((s) => {
    const r = s.r,
      inner = 1 - smooth(0.12, 0.6, s.rn);
    return {
      wait: 0.18 * Math.pow(s.rn, 0.8),
      stay: s.last && r[3] < 0.6,
      far: lerp(0.5 + 1.2 * r[4], 1.4 + 3.4 * r[4], inner),
      away: lerp(0.8 + 2.4 * r[5], 3 + 15 * r[5], inner),
      drop: lerp(2.4 + 4 * r[6], 0.5 + 1.5 * r[6], inner),
      axis: new THREE.Vector3(r[7] - 0.5, r[6] - 0.5, (r[5] - 0.5) * 0.5).normalize(),
      turn: (1.2 + 4.2 * r[4]) * (r[3] < 0.5 ? -1 : 1) * lerp(0.55, 1, inner),
    };
  });
  const mtx = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    v2 = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const where = (s: Piece, f: Fly, b: number, to: THREE.Vector3) => {
    const k = f.stay ? 0 : clamp01((b - f.wait) / (0.94 - f.wait * 0.5)),
      e = 1 - Math.pow(1 - k, 2.7);
    to.set(s.mid.x + s.dir.x * f.far * e, s.mid.y + s.dir.y * f.far * e - f.drop * k * k, -f.away * e);
    return k;
  };
  let lastB: number | null = null,
    lastGate = 0,
    gs = 1; // gs: the gate is made smaller on a narrow screen, so all of it shows
  // b: how far the break has gone; toCam: how far the gate still is from the camera
  function place(b: number, toCam: number) {
    if (b === lastB && Math.abs(toCam - lastGate) < 0.004) return;
    lastB = b;
    lastGate = toCam;
    const st = shards.state,
      vel = shards.vel;
    const web = b < 0 ? 0.3 * smooth(-0.11, -0.005, b) : 0.3 + 0.8 * smooth(0, 0.1, b);
    for (let i = 0; i < N; i++) {
      const s = pieces[i]!,
        f = fly[i]!,
        k = where(s, f, b, v),
        e = 1 - Math.pow(1 - k, 2.7);
      const crack = web <= 0 ? 0 : 1 - smooth(web - 0.07, web + 0.015, s.rn);
      q.setFromAxisAngle(f.axis, f.turn * (0.8 * e + 0.2 * k) + crack * 0.022 * (f.turn > 0 ? 1 : -1));
      v.z -= crack * 0.012 * (i % 3);
      if (v.z * gs > toCam - 0.5) pane.setMatrixAt(i, zero); // it has come past the camera
      else {
        mtx.compose(v, q, one);
        pane.setMatrixAt(i, mtx);
      }
      where(s, f, b + 0.012, v2);
      v2.sub(v).multiplyScalar(k > 0 && k < 1 ? 1 : 0);
      vel[i * 3] = v2.x;
      vel[i * 3 + 1] = v2.y;
      vel[i * 3 + 2] = v2.z;
      st[i * 4] = f.stay ? 1 : 1 - smooth(0.82, 1, k);
      st[i * 4 + 1] = crack;
      st[i * 4 + 3] = f.stay ? 1 : 1 - smooth(0.1, 0.8, k); // a loose piece loses the frame's light as it goes: its edges cool from amber to clear
    }
    shards.flush();
  }
  place(-1, 99);

  const qT = new THREE.Quaternion(),
    qD = new THREE.Quaternion(),
    eu = new THREE.Euler();
  const weights = { float: 0, cheer: 0, wave: 0, idle: 0.0001 },
    posed = { w: weights, lx: 0, ly: 0 };
  const thru = (p: number) => 1 - Math.pow(1 - clamp01((p - HIT) / 0.035), 2.4);
  let warm = false;
  return {
    extra: GLASS.extra,
    shards: N,
    // the avatar falls on into the glass, and through it once it breaks (the dark scene adds this to the tunnel's depth)
    fall(p) {
      return (-GZ - 7.5 - 0.95) * smooth(0.95, HIT, p) + 2.4 * thru(p);
    },
    // it steadies and tips into a dive away from the visitor; beyond the gate it turns round as it comes to rest
    pose(av, s) {
      const p = s.p;
      if (p < 0.9) return null;
      const still = smooth(0.925, 0.985, p),
        arrive = smooth(0.9 + GLASS.extra, 0.99 + GLASS.extra, p),
        round = smooth(HIT + 0.05, 0.985 + GLASS.extra, p);
      av.root.position.x = lerp(lerp(s.x, 0, still), s.restX, arrive);
      av.root.position.y = lerp(lerp(s.y, -0.2, still), s.restY, arrive);
      qT.setFromEuler(eu.set(s.rotX, s.rotY, s.rotZ, "XYZ"));
      qD.setFromEuler(eu.set(-0.62 * (1 - round), Math.PI * (1 - round), 0, "YXZ")); // leaning into the leap, back to the visitor; then a half turn to face them
      if (qT.dot(qD) < 0) qD.set(-qD.x, -qD.y, -qD.z, -qD.w);
      qT.set(lerp(qT.x, qD.x, still), lerp(qT.y, qD.y, still), lerp(qT.z, qD.z, still), lerp(qT.w, qD.w, still));
      if (qT.lengthSq() < 1e-8) qT.copy(qD);
      qT.normalize();
      av.root.quaternion.copy(qT);
      if (arrive >= 1) return null;
      weights.cheer = smooth(0.96, 1.0, p) * (1 - smooth(HIT + 0.06, 1.14, p));
      weights.wave = arrive;
      weights.float = Math.max(0, 1 - weights.cheer - weights.wave);
      posed.lx = 0;
      posed.ly = 0;
      return posed;
    },
    update(t, p, camera, camZ, frozen, rm, view) {
      calm.update(p, camera, rm);
      const show = rm ? 0 : smooth(0.895, 0.94, p),
        b = (p - HIT) / (END - HIT);
      // the camera closes in on the avatar as it dives (and is back in its place by the landing)
      // (never with reduced motion: there p = 1 is the landed contact scene, framed as without the glass; the demo pushed
      // here too, a code-review fix of 6 Dec)
      if (!rm) camera.position.z -= PUSH * smooth(0.95, HIT - 0.005, p) * (1 - smooth(1.06, 1.15, p));
      camera.updateMatrixWorld(); // so that the gate's place in the picture (worked out below) is taken from where the camera now is
      // the gate comes out of the dark and stops; once it is broken it comes on, past the camera
      const come = 1 - Math.pow(1 - clamp01((p - 0.895) / 0.065), 2.2),
        pass = smooth(HIT + 0.012, 1.118, p);
      const gz = lerp(lerp(GZ - 46, GZ, come), camZ + 5, pass * pass),
        toCam = camera.position.z - gz;
      const on = show > 0.001 && (toCam > -1 || b < 1.02),
        out = smooth(1.075, 1.15, p);
      if (!warm) {
        // once: the shaders are made ready in the background
        warm = true;
        gate.visible = floor.visible = true;
        if (renderer) warmUp(renderer, scene, camera);
      }
      gate.visible = floor.visible = on;
      if (!on) lamp.intensity = 0;
      // the scene's own lights step back while the avatar is in front of the lit gate, so it is seen against the light
      const dim = on ? smooth(0.93, 1.0, p) * (1 - smooth(HIT + 0.04, 1.14, p)) : 0;
      for (const [light, full] of front) light.intensity = ((light.userData.full as number | undefined) ?? full) * (1 - (light instanceof THREE.HemisphereLight ? 0.45 : 0.62) * dim);
      if (!on) return;
      const bt = beat(t, b, frozen);
      if (bt.k > 0.01) {
        camera.position.x += Math.sin(bt.since * 73) * 0.1 * bt.k;
        camera.position.y += Math.cos(bt.since * 59) * 0.075 * bt.k;
        camera.updateMatrixWorld(); // the glow is placed (below) from the shaken camera the frame is drawn with
      }
      // on a narrow screen the gate is made smaller, so its whole frame shows
      gs = Math.min(1, (T20 * (camZ - PUSH - GZ) * view.aspect * view.fx * 0.9) / ((RG + 0.62) * K));
      const gy = view.lookY - 0.1; // level with the avatar
      gate.position.set(0, gy, gz);
      gate.scale.setScalar(gs);
      lamp.position.set(0, gy + 0.5, gz - 3);
      lamp.target.position.set(0, gy, gz + 3);
      const lit = (1 - 0.75 * smooth(0.02, 0.5, b)) * (1 - out); // the frame's light: it dims once the glass is gone
      frameMat.opacity = show * (1 - smooth(1.11, 1.15, p));
      lineMat.opacity = show * (0.35 + 0.65 * lit);
      lamp.intensity = 2.4 * show * lit;
      spillU.uA.value = 0.3 * show * lit * (1 - smooth(1.11, 1.15, p));
      haze.u.uA.value = show * 0.06 * lit * (1 - smooth(0, 0.14, b));
      beyondGlow.u.uA.value = show * 0.07 * smooth(-0.05, 0.2, b) * (1 - out);
      floor.position.set(0, gy - (RG + 0.75) * gs, 0);
      FU.uCam.value.copy(camera.position);
      FU.uGate.value.set(0, gy, gz);
      FU.uR.value = RG * gs;
      FU.uShow.value = show * (1 - out);
      FU.uLit.value = lit;
      FU.uOpen.value = smooth(0, 0.3, b);
      U.uShow.value = show;
      U.uBeat.value = bt.k;
      U.uLit.value = lit;
      U.uT.value = t;
      U.uSmear.value = lite ? 5 : 8;
      U.uClear.value = smooth(-0.02, 0.06, b);
      // the gate as a place and a size in the picture (the pane's glow and what shows through it are drawn around it)
      v.set(0, gy, gz).project(camera);
      v2.set(0, gy + RG * gs, gz).project(camera);
      U.uGate.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      U.uGateR.value = Math.max(0.02, Math.abs(v2.y - v.y) * 0.5);
      U.uAspect.value = view.aspect;
      place(Math.max(-1, b), toCam);
      if (tiles) tiles.place(b, -13, 1.0, 0);
      dust.pts.position.set(0, 0, -0.1);
      dust.pts.visible = b > 0 && b < 1;
      dust.u.uB.value = b;
      dust.u.uT.value = t;
      dust.u.uPx.value = (renderer ? renderer.getPixelRatio() : 1) * (phone ? 0.8 : 1);
      flash.mesh.visible = bt.k > 0.01;
      flash.u.uBeat.value = bt.k;
      flash.u.uRing.value = Math.min(0.95, bt.since * 2.4);
    },
    fading: () => calm.fading(),
    dispose() {
      disposePoints(dust.pts); // disposeTree (tokens.client.ts) frees meshes and lines, not points
    },
  };
}
