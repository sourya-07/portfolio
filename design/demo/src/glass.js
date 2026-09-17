// ---------- the glass break at the end of the run (demo, 5 Dec) ----------
// After the last gate the tunnel opens into a short, calm room. A pane of glass fills the view; the avatar falls into
// it and it breaks; the shards fly out and past the camera, and the scene lands in the contact section as before.
// Everything is a function of the scroll: scroll back up and the pane puts itself together again. Only the small
// shake and the flash at the moment of breaking run on the clock.
// Expects THREE (boot.js), clamp01, lerp, smooth, rnd (scene.js) and LoopColor (loop.js) in scope.

// The run is half a screen longer while the glass is on (styles.css). app.js stretches the run's progress by the same
// amount, so everything before the break happens exactly where it did; the landing moves to the end.
const GLASS = { vh: 670, stretch: (670 - 100) / (620 - 100), extra: (670 - 100) / (620 - 100) - 1, hit: 0.99, paneZ: -10.6 };

const GLASS_VERT = `
attribute vec3 aBary; attribute float aSide; attribute vec2 aState;
varying vec3 vBary; varying float vSide; varying float vFade; varying float vCrack; varying float vFres; varying vec3 vAt;
void main() {
  vBary = aBary; vSide = aSide; vFade = aState.x; vCrack = aState.y;
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec4 mv = viewMatrix * world;
  // a shard's face keeps pointing along its own z, however it is stretched to its shape
  vec3 n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
  vFres = pow(1.0 - abs(dot(n, normalize(-mv.xyz))), 3.0);
  vAt = world.xyz;
  gl_Position = projectionMatrix * mv;
}`;
// Light is only added (no sorting, no second pass). The whole pane is almost clear: a faint tint, a little more of it
// toward the top, and a slow sheen that crosses it. A shard's edges light up only once the crack has reached it; a
// turning shard brightens at a glancing angle; and the edges flash when the pane breaks.
const GLASS_FRAG = `
uniform vec3 uTint, uEdge; uniform float uFlash, uT, uShow;
varying vec3 vBary; varying float vSide; varying float vFade; varying float vCrack; varying float vFres; varying vec3 vAt;
void main() {
  float e = min(vBary.x, min(vBary.y, vBary.z)), w = fwidth(e);
  float rim = 1.0 - smoothstep(w * 0.4, w * 1.9, e);
  float sheen = smoothstep(0.86, 1.0, sin(vAt.x * 0.22 + vAt.y * 0.34 - uT * 0.5));
  vec3 face = uTint * (0.022 + 0.014 * smoothstep(-9.0, 10.0, vAt.y) + 0.5 * vFres * vCrack + 0.07 * sheen) + uEdge * rim * vCrack * (0.3 + 0.5 * vFres + 1.5 * uFlash);
  vec3 side = uEdge * vCrack * (0.45 + 1.6 * uFlash);
  gl_FragColor = vec4(mix(face, side, vSide) * vFade * uShow, 1.0);
  #include <colorspace_fragment>
}`;

function buildGlass(scene, pal, state) {
  const phone = innerWidth < 700, few = phone || state.tier !== 'high';
  const NR = few ? 7 : 9, NS = few ? 16 : 22, RMAX = 19.6, TH = 0.07; // RMAX: from the middle of the pane to its far corner
  const RW = 34, RH = 19, RD = 60, RY = 0.6, PY = 0.1; // the room's width, height and depth, its middle's height, and the pane's
  const R = rnd(47), TAU = Math.PI * 2;

  // ----- the room: a plain box seen from inside, in the look's own dark greens, with a thin line along every edge -----
  const C = LoopColor, dark = C.parse(pal.dark), panel = C.parse(cssVar('--dark-panel')), field = C.parse(pal.field);
  const tone = (k) => C.mix(dark, panel, k);
  const box = new THREE.BoxGeometry(RW, RH, RD); // right, left, top, bottom, front, back: six faces, four corners each
  { const cols = [tone(1.0), tone(1.0), tone(0.55), tone(1.45), tone(0.8), tone(1.25)], a = new Float32Array(24 * 3);
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const c = new THREE.Color().setRGB(cols[f][0], cols[f][1], cols[f][2], THREE.SRGBColorSpace); a.set([c.r, c.g, c.b], (f * 4 + v) * 3); }
    box.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  const roomMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false });
  const room = new THREE.Mesh(box, roomMat); room.position.set(0, RY, -16); room.renderOrder = -2; room.frustumCulled = false;
  const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color().setRGB(field[0], field[1], field[2], THREE.SRGBColorSpace), transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false });
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(box), lineMat); lines.position.copy(room.position); lines.renderOrder = -1; lines.frustumCulled = false;
  scene.add(room, lines);

  // ----- the pane: one flat sheet cut into shards along cracks that run out from where the avatar hits it -----
  // corner k, j: ring k (0 = the middle), spoke j; every corner is nudged so no two shards are alike
  // Near the middle the rings are round; further out they take the shape of the room's wall, and the last one lies
  // exactly on it, so the pane ends at the walls, the floor and the ceiling with no piece folded over another.
  const corner = [], hw = RW / 2 - 0.04, up = RY - PY + RH / 2 - 0.04, down = RY - PY - RH / 2 + 0.04;
  for (let k = 0; k <= NR; k++) {
    corner.push([]);
    for (let j = 0; j < NS; j++) {
      const a = ((j + (k % 2) * 0.5 + (k === NR ? 0 : (R() - 0.5) * 0.5)) / NS) * TAU, cx = Math.cos(a), sy = Math.sin(a), f = k / NR;
      const wall = Math.min(Math.abs(cx) > 1e-6 ? hw / Math.abs(cx) : 1e9, Math.abs(sy) > 1e-6 ? (sy > 0 ? up : -down) / Math.abs(sy) : 1e9);
      const r = k === 0 ? 0 : lerp(9.2, wall, f * f) * Math.pow(f, 1.5) * (k === NR ? 1 : 0.93 + 0.14 * R()); // nudged, but never past the next ring
      corner[k].push(new THREE.Vector2(cx * r, sy * r));
    }
  }
  const tris = [];
  for (let j = 0; j < NS; j++) tris.push([corner[0][0], corner[1][j], corner[1][(j + 1) % NS]]);
  for (let k = 1; k < NR; k++) for (let j = 0; j < NS; j++) {
    const a = corner[k][j], b = corner[k][(j + 1) % NS], c = corner[k + 1][j], d = corner[k + 1][(j + 1) % NS];
    if (k % 2) tris.push([a, c, b], [b, c, d]); else tris.push([a, c, d], [a, d, b]);
  }
  // a piece squeezed flat against a wall is no piece
  for (let i = tris.length - 1; i >= 0; i--) {
    const [a, b, c] = tris[i], turn = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    if (Math.abs(turn) < 0.004) tris.splice(i, 1); else if (turn < 0) tris[i] = [a, c, b]; // every piece faces the camera
  }
  const N = tris.length;
  // one shard: a triangle with a little thickness (two faces and three thin sides); each instance is stretched to its own shape
  const P = [[0, 0], [1, 0], [0, 1]], pos = [], bary = [], side = [];
  const put = (i, z, b, s) => { pos.push(P[i][0], P[i][1], z); bary.push(b[0], b[1], b[2]); side.push(s); };
  const B = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const z of [0.5, -0.5]) for (const i of z > 0 ? [0, 1, 2] : [0, 2, 1]) put(i, z, B[i], 0);
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; for (const [v, z] of [[i, 0.5], [i, -0.5], [j, 0.5], [j, 0.5], [i, -0.5], [j, -0.5]]) put(v, z, B[v], 1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('aBary', new THREE.Float32BufferAttribute(bary, 3)); geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  const fadeAttr = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); fadeAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aState', fadeAttr); // how much of a shard shows, and how cracked it is
  const tint = C.parse(state.look === 'signal' ? '#ffffff' : state.look === 'night' ? pal.accent : '#9fd8cc'), edge = C.parse(state.look === 'night' ? '#eafff8' : '#f2f4ef');
  const lin = (c) => { const k = new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace); return new THREE.Vector3(k.r, k.g, k.b); };
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTint: { value: lin(tint) }, uEdge: { value: lin(edge) }, uFlash: { value: 0 }, uT: { value: 0 }, uShow: { value: 0 } },
    vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const pane = new THREE.InstancedMesh(geo, mat, N); pane.frustumCulled = false; pane.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pane.position.set(0, PY, GLASS.paneZ);
  scene.add(pane);
  // what each shard needs to know: its shape, where it lies, when the crack reaches it, and how it flies
  const shards = tris.map(([a, b, c]) => {
    const mid = new THREE.Vector2((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3), d = mid.length();
    const shape = new THREE.Matrix4().set(b.x - a.x, c.x - a.x, 0, a.x - mid.x, b.y - a.y, c.y - a.y, 0, a.y - mid.y, 0, 0, TH, 0, 0, 0, 0, 1);
    const out = d > 0.01 ? mid.clone().divideScalar(d) : new THREE.Vector2(Math.cos(R() * TAU), Math.sin(R() * TAU));
    return {
      shape, mid, wait: (d / RMAX) * 0.42, // the cracks run outward, so the middle goes first
      out, far: (2.5 + 6 * R()) * (1 - 0.45 * (d / RMAX)), toward: 9 + 30 * R() * R(), drop: 1 + 3 * R(),
      axis: new THREE.Vector3(R() - 0.5, R() - 0.5, (R() - 0.5) * 0.6).normalize(), turn: (1.5 + 6 * R()) * (R() < 0.5 ? -1 : 1),
    };
  });
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let lastB = null, hitAt = -9, was = -1;
  // b: how far the break has gone. 0 or less = whole (just under 0 the first cracks show); 1 = every shard has flown.
  function place(b, camDist) {
    if (b === lastB) return; lastB = b;
    const fade = fadeAttr.array;
    for (let i = 0; i < N; i++) {
      const s = shards[i], k = clamp01((b - s.wait) / 0.58), e = k * (0.35 + 0.65 * k);
      // just after the crack reaches it a shard has only shifted and tipped a little: the pane reads as cracked
      v.set(s.mid.x + s.out.x * s.far * e, s.mid.y + s.out.y * s.far * e - s.drop * e * e, s.toward * e * (0.4 + 0.6 * e));
      q.setFromAxisAngle(s.axis, s.turn * e + (k > 0 ? 0.05 : 0));
      const gone = v.z > camDist - 0.6; // it has passed the camera
      mtx.compose(v, q, one).multiply(s.shape); if (gone) mtx.makeScale(0, 0, 0);
      pane.setMatrixAt(i, mtx);
      fade[i * 2] = 1 - smooth(0.72, 1, k); fade[i * 2 + 1] = smooth(s.wait - 0.035, s.wait + 0.012, b); // the crack lines run a little ahead of the break
    }
    pane.instanceMatrix.needsUpdate = true; fadeAttr.needsUpdate = true;
  }
  place(-0.2, 99);

  return {
    extra: GLASS.extra,
    // how much further the avatar falls, into the pane, before it breaks
    fall(p) { return 3.1 * smooth(0.945, GLASS.hit, p); },
    // t: the scene's clock; p: the run's progress (stretched); camera: the scene's camera, already placed; frozen: no clock
    update(t, p, camera, camZ, frozen, rm) {
      // reduced motion: no flight. The held pose of the run stands before the cracked pane; the contact scene is as always.
      const b = rm ? (p < 0.9 ? 0.085 : 2) : (p - GLASS.hit) / (1 + GLASS.extra - 0.03 - GLASS.hit);
      const roomK = rm ? (p < 0.9 ? 0.6 : 0) : smooth(0.9, 0.955, p) * (1 - smooth(GLASS.hit + 0.03, 1 + GLASS.extra - 0.02, p));
      const on = roomK > 0.002 || (b > -0.4 && b < 1);
      room.visible = lines.visible = roomK > 0.002; pane.visible = on && b < 1;
      if (!on) { was = b; return; }
      roomMat.opacity = roomK; lineMat.opacity = roomK * 0.22;
      place(Math.max(-0.2, b), camZ - GLASS.paneZ);
      // the beat at the moment of breaking: a flash along the edges and a small shake, on the clock (about a third of a second)
      if (!frozen && was < 0 && b >= 0 && b < 0.25) hitAt = t;
      was = b;
      const since = t - hitAt, beat = frozen || since < 0 || since > 0.5 ? 0 : Math.exp(-since * 9);
      mat.uniforms.uFlash.value = Math.max(beat, rm ? 0.12 : smooth(0.0, 0.03, b) * (1 - smooth(0.03, 0.2, b)) * 0.55);
      mat.uniforms.uT.value = t; mat.uniforms.uShow.value = rm ? 0.26 : smooth(0.9, 0.95, p); // faint behind the three lines of text of the run
      if (beat > 0.01) { camera.position.x += Math.sin(since * 71) * 0.07 * beat; camera.position.y += Math.cos(since * 57) * 0.05 * beat; }
    },
  };
}

// ====================================================================================================================
// GLASS LOOKS (demo, 6 Dec): two new directions for the break, beside the approved one above (which is untouched).
//   ?glassLook=current|a|b      Demo controls: "Glass look"
//   a  "Out of the screen": the run began by zooming into a laptop's screen. Here the camera eases back, the screen's
//      frame and its thick glass come into view, and the avatar, deep inside, turns round and dives out through the
//      glass toward the visitor. What is behind the glass is drawn a second time, small, and every piece of glass
//      bends that picture (real refraction), so a cracked pane shows the room in facets.
//   b  "Through the last gate": the camera keeps following. The last gate holds a six-sided pane lit amber from its
//      edge; the avatar dives into it, away from the visitor, and the page flies on through the pieces (GLASS B below).
// Every look returns the same object to scene.js:
//   extra                     how much longer the run's progress goes (the run is taller, styles.css GLASS LOOK)
//   fall(p)                   how much further the avatar falls, added to the tunnel's depth (the approved look and B)
//   update(t, p, camera, camZ, frozen, rm, view)    called every frame after the camera and the avatar are placed.
//                             view: { aspect, fx, fy, lookY, av } (the approved look ignores it). It may move the camera.
//   pose(av, s)               optional: places the avatar itself from p = 0.9 to the landing. s: { t, p, x, y, z, rotX,
//                             rotY, rotZ, restX, restY, restS } = where scene.js has put it and where it must land.
//                             Returns { w, lx, ly } (pose weights and where the head looks) or null (scene.js poses it).
//   pre(view)                 optional: draws what the glass needs before the scene is drawn (look A's second picture)
//   dispose()                 optional
// Scroll drives everything both ways. Only the flash, the ring, the shake and the sparkle of dust run on the clock.
// Reduced motion: neither look shows any glass; glassCalmFade dips the picture through the dark between the run's
// held pose and the contact scene. Still tier: no glass at all (scene.js).
// ====================================================================================================================
const GLASS_LOOKS = {
  current: { vh: 670, hit: 0.99 },
  a: { vh: 720, hit: 1.04 },
  b: { vh: 720, hit: 1.035 },
};
// the run's length and the moment of the hit belong to the look: app.js (stretch), loop.js (extra) and styles.css read them
function glassUse(look) {
  const L = GLASS_LOOKS[look] || GLASS_LOOKS.current;
  GLASS.vh = L.vh; GLASS.stretch = (L.vh - 100) / (620 - 100); GLASS.extra = GLASS.stretch - 1; GLASS.hit = L.hit;
  return GLASS;
}

// ---------- GLASS SHARED: the pane cut into pieces, one piece's shape, and how a piece flies ----------
const glassLin = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };

// The pane cut the way glass breaks: long cracks run out from the hit, short ones join them at uneven distances, so
// pieces are small near the hit and large far from it. The last ring lies on the pane's edge (edge: glassRectEdge or
// glassHexEdge), with a crack into each of its corners. Some large pieces are cut once more, corner to corner.
// NS: how many long cracks; NR: how many rings. The count of pieces depends only on seed, NS and NR, never on the size.
// A piece: four corners a, b, c, d (a = d for a three-cornered one), its middle, how far it is from the hit (rn, 0 to 1),
// the direction away from the hit, whether it is in the last ring, and eight numbers of its own (r, each 0 to 1).
function glassPattern(seed, edge, NS, NR) {
  const R = rnd(seed), TAU = Math.PI * 2, V = (x, y) => new THREE.Vector2(x, y), { hx, hy, wall, corners, round, far } = edge;
  const ang = []; for (let j = 0; j < NS; j++) ang.push(((j + (R() - 0.5) * 0.6) / NS) * TAU);
  for (const c of corners) { // a crack into each corner: the nearest one is moved there
    const a = (c + TAU) % TAU; let best = 0, gap = 9;
    for (let j = 0; j < NS; j++) { const g = Math.abs(((ang[j] - a + Math.PI * 3) % TAU) - Math.PI); if (g < gap) { gap = g; best = j; } }
    ang[best] = a;
  }
  ang.sort((a, b) => a - b);
  const at = (a, f) => { const r = f >= 1 ? wall(a) : f * lerp(round, wall(a), smooth(0.3, 1, f)); return V(hx + Math.cos(a) * r, hy + Math.sin(a) * r); };
  const out = [];
  const add = (a, b, c, d, ring) => {
    const tri = a === d, mid = tri ? V((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3) : V((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4);
    const dx = mid.x - hx, dy = mid.y - hy, dist = Math.hypot(dx, dy) || 1e-6;
    out.push({ a, b, c, d, tri, mid, rn: Math.min(1, dist / far), dir: V(dx / dist, dy / dist), last: ring === NR - 1, r: [R(), R(), R(), R(), R(), R(), R(), R()] });
  };
  const hit = V(hx, hy);
  for (let j = 0; j < NS; j++) {
    const a0 = ang[j], a1 = j + 1 < NS ? ang[j + 1] : ang[0] + TAU;
    const f = [0]; for (let k = 1; k <= NR; k++) f.push(k === NR ? 1 : Math.pow(k / NR, 1.75) * (0.84 + 0.32 * R())); // this sector's own distances
    for (let k = 0; k < NR; k++) {
      const cut = R() < (k >= NR - 3 ? 0.45 : 0.12); // decided for every place, so the count never depends on the size
      if (k === 0) { add(hit, at(a0, f[1]), at(a1, f[1]), hit, 0); continue; }
      const a = at(a0, f[k]), b = at(a0, f[k + 1]), c = at(a1, f[k + 1]), d = at(a1, f[k]);
      if (cut) { add(a, b, c, a, k); add(a, c, d, a, k); } else add(a, b, c, d, k);
    }
  }
  return out;
}
// the edge of a pane, for glassPattern: how far it is from the hit along a direction, where its corners are, how round
// the inner rings are, and the longest distance. A rectangle (half sizes ow, oh), hit at hx, hy:
function glassRectEdge(ow, oh, hx, hy) {
  return {
    hx, hy, round: Math.min(ow, oh) * 1.2, far: Math.hypot(ow + Math.abs(hx), oh + Math.abs(hy)),
    wall: (a) => { const cx = Math.cos(a), sy = Math.sin(a); return Math.min(Math.abs(cx) > 1e-6 ? (cx > 0 ? ow - hx : ow + hx) / Math.abs(cx) : 1e9, Math.abs(sy) > 1e-6 ? (sy > 0 ? oh - hy : oh + hy) / Math.abs(sy) : 1e9); },
    corners: [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => Math.atan2(sy * oh - hy, sx * ow - hx)),
  };
}
// a six-sided pane, flat at the top and bottom like the tunnel's gates (r: from its middle to a flat side), hit in the middle:
function glassHexEdge(r) {
  const step = Math.PI / 3;
  return { hx: 0, hy: 0, round: r * 1.05, far: r / Math.cos(Math.PI / 6), wall: (a) => r / Math.cos(((((a % step) + step) % step)) - step / 2), corners: [0, 1, 2, 3, 4, 5].map((i) => i * step) };
}

// One piece: a four-cornered slab, 1 thick, its corners given per piece (aAB, aCD). Both faces and the four thin sides.
function glassPrism() {
  const st = [], z = [], side = [], idx = [], C = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const v = (c, zz, s) => { st.push(C[c][0], C[c][1]); z.push(zz); side.push(s); return z.length - 1; };
  for (const zz of [0.5, -0.5]) { const i = [0, 1, 2, 3].map((c) => v(c, zz, 0)); idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  for (let e = 0; e < 4; e++) { const f = (e + 1) % 4, i = [v(e, 0.5, 1), v(f, 0.5, 1), v(f, -0.5, 1), v(e, -0.5, 1)]; idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(z.length * 3), 3)); // unused; three wants one
  geo.setAttribute('aST', new THREE.Float32BufferAttribute(st, 2)); geo.setAttribute('aZ', new THREE.Float32BufferAttribute(z, 1)); geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  geo.setIndex(idx);
  return geo;
}
// A piece that moves fast is drawn out along its path (its back edge lags), which reads as motion blur.
// Per piece: aAB, aCD its corners round its middle; aState = (how much of it shows, how cracked it is, 1 if it has three
// corners, one number for the look's own use: B keeps there how much of the frame's light is left in the piece);
// aFacet the small shift of what a cracked piece shows; aVel where it is going (for the smear).
const GLASS_SHARD_VERT = `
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
// n pieces as one instanced mesh; write(pieces) lays a pattern into it (the count must stay the same)
function glassShards(n, material) {
  const geo = glassPrism(), F = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const ab = F(4), cd = F(4), st = F(4), facet = F(2), vel = F(3);
  geo.setAttribute('aAB', ab); geo.setAttribute('aCD', cd); geo.setAttribute('aState', st); geo.setAttribute('aFacet', facet); geo.setAttribute('aVel', vel);
  const mesh = new THREE.InstancedMesh(geo, material, n); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh, state: st.array, vel: vel.array,
    write(pieces, facetSize) {
      pieces.forEach((s, i) => {
        const m = s.mid; ab.setXYZW(i, s.a.x - m.x, s.a.y - m.y, s.b.x - m.x, s.b.y - m.y); cd.setXYZW(i, s.c.x - m.x, s.c.y - m.y, s.d.x - m.x, s.d.y - m.y);
        const a = s.r[0] * Math.PI * 2, k = facetSize * (0.35 + 0.65 * s.r[1]); facet.setXY(i, Math.cos(a) * k, Math.sin(a) * k);
        st.setXYZW(i, 1, 0, s.tri ? 1 : 0, s.r[2]);
      });
      ab.needsUpdate = cd.needsUpdate = facet.needsUpdate = st.needsUpdate = true;
    },
    flush() { st.needsUpdate = vel.needsUpdate = mesh.instanceMatrix.needsUpdate = true; },
  };
}
// the beat at the moment of breaking, on the clock: 1 at the hit, gone in about half a second. Scrolling back up gives none.
function glassBeat() {
  let was = -1, hitAt = -9;
  return (t, b, frozen) => {
    if (!frozen && was < 0 && b >= 0 && b < 0.3) hitAt = t;
    was = b;
    const since = t - hitAt;
    return { since, k: frozen || since < 0 || since > 0.7 ? 0 : Math.exp(-since * 6.5) };
  };
}
// reduced motion: no glass and no flight. When the page moves from the run's held pose to the contact scene, the
// picture dips through the dark for a moment (a plain fade, the only thing that plays).
function glassCalmFade(scene, pal) {
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.dark), transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); veil.frustumCulled = false; veil.renderOrder = 50; veil.visible = false; scene.add(veil);
  let side = null, at = -1e9;
  return {
    veil,
    update(p, camera, on) {
      const now = performance.now(), s = p >= 0.9;
      if (side !== null && s !== side && on) at = now;
      side = s;
      const k = on ? Math.max(0, 1 - (now - at) / 520) : 0;
      veil.visible = k > 0.003; if (!veil.visible) return;
      mat.opacity = k * k * (3 - 2 * k);
      veil.position.copy(camera.position); veil.position.z -= 1; veil.scale.set(3, 3, 1);
    },
  };
}

// A few of the tunnel's technology tiles are carried through the break with the pieces (only with "Tunnel icons" on).
// place(b, reach, spread, limit): b how far the break has gone; reach how far along z the furthest tile goes (negative:
// away from the camera); spread the sideways scale; limit: a tile fades and is gone before this z (0: no limit).
function glassTiles(renderer, n, seed, pal, state) {
  if (state.icons !== 'on' || typeof makeTileSet !== 'function') return null;
  const set = makeTileSet(renderer, n), R = rnd(seed), C = LoopColor;
  const tone = C.parse(state.look === 'signal' ? '#ffffff' : state.look === 'night' ? pal.accent : '#b6cbca'), dk = C.parse(pal.dark);
  set.tintAll(tone); set.mat.uniforms.uInk.value.set(dk[0], dk[1], dk[2]); set.mat.uniforms.uFogCol.value.set(dk[0], dk[1], dk[2]);
  // DARK MODE: in Mint these tiles keep the tone of the tunnel's own tiles, in place (--tunnel-near is #b6cbca in light)
  if (state.look === 'mint') Theme3D.follow('run', () => C.parse(Theme3D.tok('--tunnel-near', '#b6cbca')).slice(0, 3), (v) => set.tintAll(v), tone.slice(0, 3));
  const items = Array.from({ length: n }, (_, i) => {
    set.setMark(i, 3 + i * 7); const a = ((i + R() * 0.7) / n) * Math.PI * 2;
    return { x: Math.cos(a), y: Math.sin(a), wait: 0.015 + 0.09 * R(), start: 0.2 + 0.4 * R(), out: 0.9 + 2.0 * R(), go: 0.35 + 0.65 * R(), drop: 0.3 + 1.1 * R(), size: 0.32 + 0.2 * R(), ph: R() * 6.28, roll: (R() - 0.5) * 2.4 };
  });
  set.mesh.renderOrder = 4; set.mesh.visible = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), eu = new THREE.Euler();
  return {
    mesh: set.mesh,
    place(b, reach, spread, limit) {
      set.mesh.visible = b > 0 && b < 1;
      if (!set.mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const t = items[i], k = clamp01((b - t.wait) / 0.86), e = 1 - Math.pow(1 - k, 2.6);
        v.set(t.x * (t.start + t.out * e) * spread, (t.y * (t.start * 0.6 + t.out * e) - t.drop * k * k) * spread, reach * t.go * e);
        const near = limit ? v.z / limit : 0, size = t.size * spread * smooth(0, 0.07, k) * (1 - smooth(0.7, 1, k)) * (1 - smooth(0.56, 0.8, near));
        q.setFromEuler(eu.set(0.55 * Math.sin(e * 6 + t.ph), 0.65 * Math.sin(e * 4.4 + t.ph * 1.7), t.roll * (0.3 + 0.7 * e))); // its marked face stays toward the camera: it sways and rolls, it does not tumble
        m.compose(v, q, sc.setScalar(Math.max(0.0001, size))); set.mesh.setMatrixAt(i, m);
      }
      set.flush();
    },
  };
}
// a soft round light (or shadow): strongest in the middle, gone at the rim with no edge to see
const GLASS_SOFT_VERT = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const GLASS_SOFT_FRAG = 'uniform vec3 uCol; uniform float uA, uAdd; varying vec2 vP; void main() { float r = length(vP), a = uA * max(0.0, exp(-r * r * 4.0) - 0.0183) / 0.9817; if (a < 0.0015) discard; gl_FragColor = vec4(uCol * mix(1.0, a, uAdd), mix(a, 1.0, uAdd));\n#include <colorspace_fragment>\n}';
function glassSoft(col, additive) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uCol: { value: col }, uA: { value: 0 }, uAdd: { value: additive ? 1 : 0 } }, vertexShader: GLASS_SOFT_VERT, fragmentShader: GLASS_SOFT_FRAG, transparent: true, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
  m.frustumCulled = false; m.renderOrder = -2;
  return m;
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
function glassDust(n, seed, col) {
  const R = rnd(seed), seedA = new Float32Array(n * 4), dir = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2; dir.set([Math.cos(a), Math.sin(a), 1], i * 3); seedA.set([R(), R(), R(), R()], i * 4); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seedA, 4)); geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  const mat = new THREE.ShaderMaterial({ uniforms: { uB: { value: -1 }, uPx: { value: 1 }, uT: { value: 0 }, uAway: { value: 1 }, uCol: { value: col } }, vertexShader: GLASS_DUST_VERT, fragmentShader: GLASS_DUST_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 8;
  return pts;
}
// the burst of light at the hit, and the ring that runs out from it (both on the clock)
const GLASS_FLASH_FRAG = `
uniform vec3 uCol; uniform float uBeat, uRing; varying vec2 vP;
void main() { float r = length(vP); float a = uBeat * uBeat * (exp(-r * r * 34.0) * 0.6 + exp(-r * 5.0) * 0.14) + uBeat * 0.32 * exp(-(r - uRing) * (r - uRing) * 900.0) * step(0.001, uRing);
  a *= 1.0 - smoothstep(0.8, 1.0, r); if (a < 0.003) discard; gl_FragColor = vec4(uCol * a, 1.0);
  #include <colorspace_fragment>
}`;
function glassFlash(col, behind) { // behind: things in front of it hide it (look B, where the avatar is in front of the glass)
  const mat = new THREE.ShaderMaterial({ uniforms: { uCol: { value: col }, uBeat: { value: 0 }, uRing: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: GLASS_FLASH_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !!behind });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false;
  return m;
}

// ====================================================================================================================
// GLASS A — "Out of the screen"
// ====================================================================================================================
// the room behind the glass: floor, ceiling, two walls and the far wall with the next gate glowing in it. All of its
// light is worked out here (no lamps): the gate lights the room, the floor mirrors the gate and the two slots of light
// in the ceiling, corners are a little darker.
const GLASSA_ROOM_VERT = `
attribute float aFace; uniform vec3 uHalf; varying vec3 vM; varying float vFace;
void main() { vFace = aFace; vM = position * uHalf; gl_Position = projectionMatrix * modelViewMatrix * vec4(vM, 1.0); }`;
const GLASSA_ROOM_FRAG = `
uniform vec3 uHalf, uWall, uFloorCol, uDoorCol, uStripCol, uCam;
uniform float uShow, uDoorR, uDoorY, uGlow, uGrid;
varying vec3 vM; varying float vFace;
float sdHex(vec2 p, float r) { const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
// the far wall: the mouth of the next gate (more gates beyond it, closer and brighter toward the middle), its frame, its glow
vec3 doorAt(vec2 q, float soft) {
  float d = sdHex(q - vec2(0.0, uDoorY), uDoorR), h = clamp(-d / (uDoorR * 0.92), 0.0, 1.0);
  float inside = 1.0 - smoothstep(-soft - 0.02, soft + 0.02, d);
  float rings = smoothstep(0.30, 0.48, abs(fract(-log(1.035 - h) * 1.7) - 0.5));
  float mouth = mix(0.10, 1.0, h * h) + 0.42 * mix(rings, 0.5, min(1.0, soft * 3.0)) * (1.0 - h);
  float frame = exp(-abs(d) * 9.0 / (uDoorR * (1.0 + soft * 8.0)));
  float glow = exp(-max(d, 0.0) * 1.25 / uDoorR) * mix(1.0, 0.3, min(1.0, soft * 5.0));   // in the floor's mirror the wall's own glow is fainter
  return uDoorCol * (inside * mouth + frame * 0.85 + glow * 0.26 * (1.0 - inside)) * uGlow;
}
float stripAt(vec2 xz) { float sx = abs(abs(xz.x) - uHalf.x * 0.46), w = uHalf.x * 0.036; return (1.0 - smoothstep(w * 0.5, w, sx)) * smoothstep(0.16, 0.2, fract(-xz.y / (uGrid * 2.0) + 0.12)); }
float seam(float v, float every) { float g = abs(fract(v / every + 0.5) - 0.5) * every; return 1.0 - smoothstep(0.0, fwidth(v) * 1.6 + 0.004, g); }
void main() {
  vec3 n = vec3(0.0, 1.0, 0.0), base = uFloorCol;
  if (vFace > 3.5) { n = vec3(0.0, 0.0, 1.0); base = uWall * 0.9; }
  else if (vFace > 2.5) { n = vec3(-1.0, 0.0, 0.0); base = uWall; }
  else if (vFace > 1.5) { n = vec3(1.0, 0.0, 0.0); base = uWall; }
  else if (vFace > 0.5) { n = vec3(0.0, -1.0, 0.0); base = uWall * 0.5; }
  float back = -vM.z / uHalf.z;                                   // 0 at the glass, 1 at the far wall
  vec3 col = base * (0.55 + 0.45 * back);
  // the gate's light on this spot
  vec3 L = vec3(0.0, uDoorY, -uHalf.z + 0.4) - vM; float d2 = dot(L, L), lam = max(dot(n, L * inversesqrt(d2)), 0.0);
  float e = lam * uDoorR * uDoorR / (d2 + 2.5 * uDoorR * uDoorR);
  col += uDoorCol * uGlow * (base * 26.0 + 0.16) * e;
  // the slots above: a wash down the walls, more near the top
  if (vFace > 1.5 && vFace < 3.5) col += uStripCol * base * 2.2 * smoothstep(-uHalf.y, uHalf.y, vM.y);
  // corners: where two faces meet it is darker
  float ex = 1.0 - abs(vM.x) / uHalf.x, ey = 1.0 - abs(vM.y) / uHalf.y;
  float ao = vFace > 3.5 ? smoothstep(0.0, 0.2, ex) * smoothstep(0.0, 0.3, ey) : vFace > 1.5 ? smoothstep(0.0, 0.34, ey) : smoothstep(0.0, 0.24, ex);
  col *= 0.5 + 0.5 * ao;
  if (vFace < 0.5) {
    // the floor is polished: it mirrors the gate and the slots, most at a glancing angle
    vec3 V = normalize(vM - uCam), Rf = reflect(V, n);
    float F = 0.035 + 0.965 * pow(1.0 - max(dot(-V, n), 0.0), 4.0);
    vec3 hf = vM + Rf * ((-uHalf.z - vM.z) / min(Rf.z, -1e-4));
    vec3 hc = vM + Rf * ((uHalf.y - vM.y) / max(Rf.y, 1e-4));
    vec3 seen = mix(doorAt(hf.xy, 0.22) * (1.0 - smoothstep(uHalf.x * 0.45, uHalf.x * 1.05, abs(hf.x))), uStripCol * 0.7 * stripAt(hc.xz), smoothstep(uHalf.y * 0.8, uHalf.y, hf.y));
    col += seen * F * 0.9;
    float fade = exp(vM.z * 0.22 / uGrid);
    col *= 1.0 - 0.3 * fade * max(seam(vM.x, uGrid), seam(vM.z, uGrid));
  } else if (vFace < 1.5) {
    col += uStripCol * 0.95 * stripAt(vM.xz);
  } else if (vFace < 3.5) {
    col *= 1.0 - 0.22 * exp(vM.z * 0.13 / uGrid) * max(seam(vM.z, uGrid * 1.3), seam(vM.y + uHalf.y * 0.3, 999.0));
  } else {
    col += doorAt(vM.xy, 0.0);
  }
  col = mix(col, uDoorCol * 0.5, 0.07 * back * back * uGlow);          // air: the far end is hazy with the gate's light
  gl_FragColor = vec4(col, uShow);
  #include <colorspace_fragment>
}`;
// the screen's frame: a dark surround with a round-cornered opening, a lip that catches the room's light, and a soft
// shadow where it meets the glass
// its shape is a ring: the inner corners (position.z 0) stand just inside the opening, the outer ones (1) far outside
const GLASSA_FRAME_VERT = `uniform vec2 uHalf; uniform float uR; varying vec2 vP; void main() { vP = position.xy * mix(uHalf - uR * 1.1, uHalf * 6.0, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }`;
const GLASSA_FRAME_FRAG = `
uniform vec2 uHalf; uniform float uR, uLip, uShow, uWarm; uniform vec3 uFace, uDark, uLit, uDoorCol;
varying vec2 vP;
float box(vec2 p) { vec2 q = abs(p) - uHalf + uR; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR; }
void main() {
  float d = box(vP), aa = fwidth(d) + 1e-4, a = smoothstep(-aa, aa, d);
  if (a <= 0.0) discard;
  vec2 g = normalize(vec2(box(vP + vec2(0.01, 0.0)) - d, box(vP + vec2(0.0, 0.01)) - d) + 1e-6);
  float up = 0.5 - 0.5 * g.y;                                          // 1 on the lower lip (it looks up into the light), 0 on the upper one
  float lip = 1.0 - smoothstep(uLip * 0.82, uLip, d);                  // the chamfer down to the glass
  vec3 face = mix(uFace, uDark, smoothstep(0.0, uHalf.y * 1.5, d)) * (1.0 + 0.5 * (1.0 - smoothstep(uLip, uLip * 6.0, d)));
  vec3 lipCol = uFace * (0.55 + 3.4 * up * up) + uDoorCol * 0.07 * uWarm * up;
  vec3 col = mix(face, lipCol, lip);
  col += uLit * 0.3 * (1.0 - smoothstep(0.0, aa * 1.4 + uLip * 0.04, abs(d - uLip))) * (0.25 + 0.75 * up);  // the lip's outer corner
  col += uLit * 0.55 * (1.0 - smoothstep(0.0, aa * 1.8, d));                                               // a hairline where it meets the glass
  gl_FragColor = vec4(col, a * uShow);
  #include <colorspace_fragment>
}`;
// a piece of the screen's glass. A face shows the room behind it, bent: by the waviness of thick glass, by the piece's
// own tilt once it is loose, and by a small shift of its own once the crack has reached it (the facets of a cracked
// pane). The three colours bend by slightly different amounts. On top: the light it catches. A thin side is the
// polished edge of thick glass, deep mint, bright where it faces the light.
const GLASSA_FRAG = `
uniform sampler2D uBack; uniform vec4 uView; uniform vec2 uHit;
uniform vec3 uTint, uEdge, uGlint, uSideCol, uKey;
uniform float uIn, uBeat, uRefr, uDisp, uSheen, uSheenAt, uWave, uDim;
varying vec2 vST, vFacet, vMid; varying float vSide, vFade, vCrack, vTri, vSeed, vZ; varying vec3 vView, vWorld;
vec3 back(vec2 uv, vec2 off, float disp) {
  vec2 lo = vec2(0.002), hi = vec2(0.998);
  return vec3(texture2D(uBack, clamp(uv + off * (1.0 - disp), lo, hi)).r, texture2D(uBack, clamp(uv + off, lo, hi)).g, texture2D(uBack, clamp(uv + off * (1.0 + disp), lo, hi)).b);
}
void main() {
  vec3 V = normalize(-vView), n = normalize(cross(dFdx(vView), dFdy(vView)));
  if (dot(n, V) < 0.0) n = -n;
  float nv = dot(n, V), fres = pow(1.0 - nv, 3.0);
  vec3 H = normalize(uKey + V); float spec = pow(max(dot(n, H), 0.0), 140.0);
  vec2 suv = (gl_FragCoord.xy - uView.xy) / uView.zw;
  vec3 col;
  if (vSide > 0.5) {
    // the polished edge: deep and clear, bright along its two corners and where it faces the light, with a little of
    // the room showing through it, bent hard
    float l = max(dot(n, uKey), 0.0), corner = smoothstep(0.24, 0.5, abs(vZ));
    col = uSideCol * (0.07 + 0.5 * l * l + 0.4 * fres) + uGlint * (pow(max(dot(n, H), 0.0), 30.0) + corner * 0.3 + 0.5 * uBeat)
      + back(suv, n.xy * 0.22, 0.0) * uTint * 0.35;
  } else {
    vec4 d4 = vec4(mix(vST.x, 1.0, vTri), 1.0 - vST.x, vST.y, 1.0 - vST.y), w4 = fwidth(d4) + 1e-5;
    vec4 a4 = smoothstep(w4 * 0.35, w4 * 1.6, d4), b4 = smoothstep(vec4(0.0), w4 * 9.0, d4);
    float rim = 1.0 - min(min(a4.x, a4.y), min(a4.z, a4.w)), bevel = 1.0 - min(min(b4.x, b4.y), min(b4.z, b4.w));
    vec2 wav = vec2(sin(suv.y * 9.0 + suv.x * 3.0), cos(suv.x * 7.0 - suv.y * 2.0)) * uWave;
    vec2 off = wav + n.xy * uRefr + vFacet * vCrack + (suv - uHit) * uBeat * 0.03;
    float loose = min(1.0, (1.0 - abs(n.z)) * 5.0);               // a piece that has turned is a lens: it shows the room smaller
    vec3 bg = back(mix(suv, vMid, 0.3 * loose), off, uDisp * (1.0 + 4.0 * bevel * vCrack) + 0.6 * uBeat);
    bg = bg * mix(vec3(1.0), mix(vec3(1.0), uTint, 0.5 + 0.5 * bevel * vCrack) * uDim, uIn) + uTint * 0.006 * uIn;
    // the sheen of a whole pane: one soft band and a thin bright line beside it, sliding across as the page scrolls
    float sx = suv.x * 0.8 + (1.0 - suv.y) * 0.6 - uSheenAt;
    float sheen = (exp(-sx * sx * 900.0) * 0.55 + exp(-(sx - 0.055) * (sx - 0.055) * 7000.0) * 0.7) * uSheen * (1.0 - 0.8 * vCrack) * smoothstep(1.25, 0.2, suv.x + (1.0 - suv.y));
    col = bg + uTint * (0.02 + 0.04 * smoothstep(0.1, 0.9, vST.x * 0.55 + vST.y * 0.45)) * loose + uGlint * (spec * 1.6 + fres * 0.16 + sheen)
      + uEdge * (rim * vCrack * (0.42 + 0.7 * fres + 1.2 * uBeat) + bevel * vCrack * (0.05 + 0.12 * uBeat));
  }
  gl_FragColor = vec4(col, vFade);
  #include <colorspace_fragment>
}`;
function buildGlassA(scene, pal, state, renderer) {
  const phone = innerWidth < 700, lite = phone || state.tier !== 'high';
  const T20 = Math.tan((20 * Math.PI) / 180), HIT = GLASS_LOOKS.a.hit, END = 1.165;
  // The glass stands close in front of the camera, so the avatar is large when it meets it. Once it is through, the
  // screen (frame, room, the teeth left in the frame) falls back behind it and fades: the avatar is out, on our side.
  const PZ = 1.9, ZFAR = -10.5, ZHIT = PZ - 0.95, TIP = 0.42, REACH = 0.012; // the glass; where the avatar turns round; where it is when its hands meet the glass; how far it leans into it; how long before the hit its hands are on the glass
  const NS = lite ? 15 : 20, NR = lite ? 6 : 7;
  const mint = state.look === 'mint', hue = mint ? '#5cbeb0' : state.look === 'night' ? pal.accent : '#8f8f8f';
  const mixHex = (a, b, k) => { const x = LoopColor.parse(a), y = LoopColor.parse(b), m = LoopColor.mix(x, y, k); return new THREE.Color().setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace); };
  const v3 = (c) => new THREE.Vector3(c.r, c.g, c.b);
  const cDark = new THREE.Color(pal.dark), cDoor = mint ? mixHex('#fff3da', pal.accent, 0.3) : mixHex('#ffffff', pal.accent, state.look === 'night' ? 0.45 : 0.15);

  const screen = new THREE.Group(); scene.add(screen); // the frame and the room behind it: this is what falls back
  const front = new THREE.Group(); scene.add(front);   // the glass, its dust and the flash: these stay where the glass stood
  // ----- the room -----
  const roomGeo = new THREE.BufferGeometry();
  { const P = [], Fc = [], quad = (f, a, b, c, d) => { for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); Fc.push(f); } };
    quad(0, [-1, -1, 0], [1, -1, 0], [1, -1, -1], [-1, -1, -1]); quad(1, [-1, 1, 0], [-1, 1, -1], [1, 1, -1], [1, 1, 0]);
    quad(2, [-1, -1, 0], [-1, -1, -1], [-1, 1, -1], [-1, 1, 0]); quad(3, [1, -1, 0], [1, 1, 0], [1, 1, -1], [1, -1, -1]); quad(4, [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]);
    roomGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); roomGeo.setAttribute('aFace', new THREE.Float32BufferAttribute(Fc, 1)); }
  const roomMat = new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: new THREE.Vector3(1, 1, 1) }, uWall: { value: v3(mixHex(pal.dark, hue, 0.2)) }, uFloorCol: { value: v3(mixHex(pal.dark, hue, 0.1)) }, uDoorCol: { value: v3(cDoor) }, uStripCol: { value: v3(mixHex(hue, '#ffffff', 0.72)) }, uCam: { value: new THREE.Vector3() }, uShow: { value: 0 }, uDoorR: { value: 1 }, uDoorY: { value: 0 }, uGlow: { value: 1 }, uGrid: { value: 1 } },
    vertexShader: GLASSA_ROOM_VERT, fragmentShader: GLASSA_ROOM_FRAG, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
  });
  const room = new THREE.Mesh(roomGeo, roomMat); room.frustumCulled = false; room.renderOrder = -3; screen.add(room);
  // the gate's glow in the air, and the avatar's soft shadow on the floor
  const soft = (col, blending) => new THREE.ShaderMaterial({ uniforms: { uCol: { value: col }, uA: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uA; varying vec2 vP; void main() { float r = length(vP), a = 1.0 - smoothstep(0.0, 1.0, r); a *= a * uA; if (a < 0.002) discard; gl_FragColor = vec4(uCol, a);\n#include <colorspace_fragment>\n}', transparent: true, blending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), soft(v3(cDoor), THREE.AdditiveBlending)); glow.frustumCulled = false; glow.renderOrder = -2; screen.add(glow);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), soft(new THREE.Vector3(0, 0, 0), THREE.NormalBlending)); shadow.rotation.x = -Math.PI / 2; shadow.frustumCulled = false; shadow.renderOrder = -2; screen.add(shadow);
  // a second light on the avatar, from the gate behind it (a warm edge)
  const backLight = new THREE.DirectionalLight(cDoor, 0); backLight.position.set(3.5, 1.5, -5); scene.add(backLight);
  // ----- the frame of the screen -----
  const frameMat = new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uR: { value: 0.2 }, uLip: { value: 0.1 }, uShow: { value: 0 }, uWarm: { value: 1 }, uFace: { value: v3(mixHex(pal.dark, hue, 0.085)) }, uDark: { value: v3(cDark) }, uLit: { value: v3(mixHex(hue, '#ffffff', 0.5)) }, uDoorCol: { value: v3(cDoor) } },
    vertexShader: GLASSA_FRAME_VERT, fragmentShader: GLASSA_FRAME_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
  });
  const ringGeo = new THREE.BufferGeometry(); // four inner and four outer corners, eight triangles
  ringGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3)); ringGeo.setIndex([0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0]);
  const frame = new THREE.Mesh(ringGeo, frameMat); frame.frustumCulled = false; frame.renderOrder = 6; screen.add(frame);
  // ----- the glass -----
  const S = lite ? 0.75 : 1; // the second picture is this many pixels for each page pixel (half the canvas on a sharp screen); glass softens what is behind it anyway
  const rt = new THREE.WebGLRenderTarget(4, 4, { samples: lite ? 0 : 4, depthBuffer: true });
  rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uBack: { value: rt.texture }, uView: { value: new THREE.Vector4(0, 0, 1, 1) }, uHit: { value: new THREE.Vector2(0.5, 0.5) },
      uTint: { value: glassLin(mint ? '#c9f2e6' : state.look === 'night' ? '#c8f5e8' : '#eeeeee') }, uEdge: { value: glassLin(mint ? '#f2fbf6' : '#ffffff') }, uGlint: { value: glassLin('#ffffff') },
      uSideCol: { value: glassLin(mint ? '#4fc4ac' : state.look === 'night' ? pal.accent : '#cfcfcf') }, uKey: { value: new THREE.Vector3(0.42, 0.62, 0.66).normalize() },
      uIn: { value: 0 }, uBeat: { value: 0 }, uRefr: { value: 0.085 }, uDisp: { value: lite ? 0.05 : 0.07 }, uSheen: { value: 0 }, uSheenAt: { value: 0 }, uWave: { value: 0.0016 }, uDim: { value: 0.93 },
      uTh: { value: 0.06 }, uSmear: { value: 0 }, uFlat: { value: 0 },
    },
    vertexShader: GLASS_SHARD_VERT, fragmentShader: GLASSA_FRAG, side: THREE.DoubleSide, alphaToCoverage: true, // solid, so the room is not shaded behind a piece; a fading piece thins out by coverage
  });
  // the pieces are cut for the opening as it is on this screen, and cut again if the window changes shape
  let pieces = glassPattern(47, glassRectEdge(2.9, 1.8, 0, 0), NS, NR), ow = 0, oh = 0, hl = 0, th = 0.06, lookY = 0.1;
  const N = pieces.length, shards = glassShards(N, mat), pane = shards.mesh; pane.renderOrder = 5; front.add(pane);
  const vp = new THREE.Vector4(); pane.onBeforeRender = (r) => { r.getCurrentViewport(vp); mat.uniforms.uView.value.copy(vp); };
  const dust = glassDust(lite ? 90 : 240, 9, glassLin(mint ? '#e6fff7' : '#ffffff')); front.add(dust);
  const flash = glassFlash(glassLin(mint ? '#eafff6' : '#ffffff')); front.add(flash);
  const calm = glassCalmFade(scene, pal), beat = glassBeat(), keepCol = new THREE.Color();

  let fly = [];
  // w, h: half the opening; dist: from the camera to the glass
  function layout(w, h, dist) {
    ow = w; oh = h; hl = 0; th = h * 0.034; // the hands meet the glass at its middle (hl: how far above it); the glass is this thick
    pieces = glassPattern(47, glassRectEdge(w + th * 1.5, h + th * 1.5, 0, hl), NS, NR); // it goes a little under the frame all round
    if (pieces.length !== N) throw new Error('glass: the pattern changed its count');
    shards.write(pieces, lite ? 0.011 : 0.014);
    // how each piece flies: the ones near the hit are thrown at the visitor (most of them past the camera), the far
    // ones tip and slide down, and most of the last ring stays in the frame as teeth
    const sz = h / 3.3, sd = dist / 9.2;
    fly = pieces.map((s) => {
      const r = s.r, inner = 1 - smooth(0.12, 0.55, s.rn);
      return {
        wait: 0.2 * Math.pow(s.rn, 0.8), stay: s.last && r[3] < 0.62,
        far: lerp(0.5 + 1.4 * r[4], 1.6 + 3.2 * r[4], inner) * sz, toward: lerp(1.2 + 3.5 * r[5], 9 + 17 * r[5] * r[5], inner) * sd, drop: lerp(2.5 + 5 * r[6], 0.6 + 1.6 * r[6], inner) * sz,
        axis: new THREE.Vector3(r[7] - 0.5, r[6] - 0.5, (r[5] - 0.5) * 0.5).normalize(), turn: (1.2 + 4.4 * r[4]) * (r[3] < 0.5 ? -1 : 1) * lerp(0.55, 1, inner),
      };
    });
    lastB = null;
  }
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const where = (s, f, b, to) => { // where a loose piece is when the break has gone as far as b; returns how far along its own flight it is
    const k = f.stay ? 0 : clamp01((b - f.wait) / (0.94 - f.wait * 0.5)), e = 1 - Math.pow(1 - k, 2.7);
    to.set(s.mid.x + s.dir.x * f.far * e, s.mid.y + s.dir.y * f.far * e - f.drop * k * k, f.toward * e);
    return k;
  };
  let lastB = null, lastOut = -1, lastCam = 0, lastBack = -1;
  // b: how far the break has gone (under 0: whole, the first cracks just before 0; 1: every loose piece has flown)
  // camDist: from the glass to the camera; out: how far the screen has faded; back: how far it has fallen back
  function place(b, camDist, out, back) {
    if (b === lastB && out === lastOut && back === lastBack && Math.abs(camDist - lastCam) < 0.005) return; lastB = b; lastOut = out; lastCam = camDist; lastBack = back;
    const st = shards.state, vel = shards.vel;
    // the cracks: a web round the hands when they first touch, then all the way out at the hit
    const web = b < 0 ? 0.3 * smooth(-0.11, -0.005, b) : 0.3 + 0.8 * smooth(0, 0.1, b);
    for (let i = 0; i < N; i++) {
      const s = pieces[i], f = fly[i], k = where(s, f, b, v), e = 1 - Math.pow(1 - k, 2.7);
      const crack = web <= 0 ? 0 : 1 - smooth(web - 0.07, web + 0.015, s.rn);
      q.setFromAxisAngle(f.axis, f.turn * (0.8 * e + 0.2 * k) + crack * 0.022 * (f.turn > 0 ? 1 : -1));
      v.z += crack * th * 0.14 * (i % 3) - (f.stay ? back : 0); // a tooth goes back with the frame it is stuck in
      const near = v.z / camDist; // 1: at the camera. A piece fades and is gone before it fills the view on its way past
      if (near > 0.8) pane.setMatrixAt(i, zero); else { mtx.compose(v, q, one); pane.setMatrixAt(i, mtx); }
      where(s, f, b + 0.012, v2); v2.z -= f.stay ? back : 0; v2.sub(v).multiplyScalar(k > 0 && k < 1 ? 1 : 0);
      vel[i * 3] = v2.x; vel[i * 3 + 1] = v2.y; vel[i * 3 + 2] = v2.z;
      st[i * 4] = f.stay ? 1 - out : (1 - smooth(0.7, 1, k)) * (1 - smooth(0.56, 0.8, near)); st[i * 4 + 1] = crack;
    }
    shards.flush();
  }
  layout(2.9, 1.8, 5); place(-1, 99, 0, 0);

  let active = false, whole = false, warm = false, cam = null, avRef = null, dustOn = false, flashOn = false;
  const qT = new THREE.Quaternion(), qP = new THREE.Quaternion(), eu = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0);
  const weights = { float: 0, dive: 0, cheer: 0, wave: 0, idle: 0.0001 }, posed = { w: weights, lx: 0, ly: 0 };
  return {
    extra: GLASS.extra,
    fall() { return 0; },
    // the avatar from the last gates on: it falls on a little, steadies and turns to face the visitor, hangs for a
    // moment, dives at the glass, bursts through it, and settles where the contact scene wants it
    pose(av, s) {
      const p = s.p;
      if (p < 0.9) return null;
      const still = smooth(0.92, 0.972, p), dv = clamp01((p - 0.972) / (HIT - REACH - 0.972)), thru = clamp01((p - HIT) / 0.05), land = smooth(1.09, 1.172, p);
      const z = p < HIT ? lerp(lerp(s.z, ZFAR, smooth(0.9, 0.958, p)), ZHIT, Math.pow(dv, 1.7)) + 0.05 * smooth(HIT - REACH, HIT, p) : ZHIT + 0.05 + 0.85 * (1 - Math.pow(1 - thru, 3));
      const hover = 0.05 + 0.1 * Math.sin(s.t * 0.9) * (1 - dv), y = lerp(lerp(s.y, hover, still), lookY + hl - 0.47, smooth(0, 0.8, dv));
      av.root.position.set(lerp(lerp(s.x, 0, still), s.restX, land), lerp(y, s.restY, land), lerp(z, 0, land));
      av.root.scale.setScalar(lerp(1, s.restS, smooth(1.08, 1.172, p)));
      // the tumble dies down (blended as it is, so a spin becomes a sway and then stillness), then the body tips into the dive
      qT.setFromEuler(eu.set(s.rotX, s.rotY, s.rotZ));
      qT.set(qT.x * (1 - still), qT.y * (1 - still), qT.z * (1 - still), qT.w * (1 - still) + still); if (qT.lengthSq() < 1e-8) qT.set(0, 0, 0, 1); qT.normalize();
      const tip = TIP * smooth(0.978, 1.02, p) * (1 - smooth(HIT + 0.01, 1.1, p));
      av.root.quaternion.copy(qP.setFromAxisAngle(X, tip)).multiply(qT);
      if (p >= 1.172) return null; // landed: the contact scene poses it
      const burst = smooth(HIT + 0.002, HIT + 0.022, p); // arms forward onto the glass, then up as it comes through, then the wave
      weights.dive = smooth(0.985, 1.022, p) * (1 - burst); weights.wave = smooth(1.092, 1.16, p); weights.cheer = burst * (1 - weights.wave); weights.float = Math.max(0, 1 - weights.dive - weights.cheer - weights.wave);
      posed.lx = 0; posed.ly = 0.9 * weights.dive;
      return posed;
    },
    update(t, p, camera, camZ, frozen, rm, view) {
      calm.update(p, camera, rm);
      const show = rm ? 0 : smooth(0.925, 0.965, p), out = smooth(1.085, 1.165, p), b = (p - HIT) / (END - HIT);
      active = show > 0.001 && b < 1.02;
      cam = camera; avRef = view.av || null; lookY = view.lookY;
      screen.visible = front.visible = active; backLight.intensity = active ? 1.5 * show * (1 - out) : 0;
      room.visible = glow.visible = shadow.visible = true; if (avRef) avRef.root.visible = true;
      whole = false;
      if (!active) return;
      // the opening is the part of the glass the window shows, a touch larger; the camera then eases back and the frame shows
      const dist0 = camZ - PZ, w = T20 * dist0 * view.aspect * view.fx * 1.02, h = T20 * dist0 * view.fy * 1.02, D = Math.min(20, dist0 * 2.9);
      if (Math.abs(w - ow) > ow * 0.012 || Math.abs(h - oh) > oh * 0.012) layout(w, h, dist0);
      camera.position.z += 0.115 * smooth(0.925, 0.972, p) * (1 - 0.6 * smooth(HIT - 0.004, HIT + 0.03, p)) * (1 - smooth(1.08, 1.17, p)) * dist0;
      const bt = beat(t, b, frozen);
      if (bt.k > 0.01) { camera.position.x += Math.sin(bt.since * 73) * 0.011 * dist0 * bt.k; camera.position.y += Math.cos(bt.since * 59) * 0.008 * dist0 * bt.k; }
      const back = 1.25 * dist0 * smooth(HIT + 0.005, 1.172, p); // the screen falls back once the avatar is through
      screen.position.set(0, lookY, PZ - back); front.position.set(0, lookY, PZ);
      const k = show * (1 - out), doorR = Math.min(ow, oh) * 0.6, R = roomMat.uniforms;
      R.uHalf.value.set(ow, oh, D); R.uShow.value = k; R.uDoorR.value = doorR; R.uDoorY.value = -oh * 0.04; R.uGrid.value = oh * 0.75;
      R.uCam.value.set(camera.position.x, camera.position.y - lookY, camera.position.z - PZ + back);
      glow.position.set(0, -oh * 0.04, -D + 0.3); glow.scale.setScalar(doorR * 3.2); glow.material.uniforms.uA.value = 0.5 * k;
      // the shadow lies under the avatar while it is inside the room
      const ap = avRef ? avRef.root.position : null;
      if (ap) { shadow.position.set(ap.x, -oh + 0.01, Math.min(-0.4, ap.z - PZ + back)); shadow.scale.set(1.5, 1.1, 1); shadow.material.uniforms.uA.value = 0.75 * k * (1 - smooth(PZ - 2.5, PZ - 0.6, ap.z)); }
      frame.position.z = th; frameMat.uniforms.uHalf.value.set(ow, oh); frameMat.uniforms.uR.value = oh * 0.055; frameMat.uniforms.uLip.value = oh * 0.03; frameMat.uniforms.uShow.value = k;
      const U = mat.uniforms;
      U.uIn.value = show; U.uBeat.value = bt.k; U.uSmear.value = lite ? 5 : 8; U.uTh.value = th;
      U.uSheen.value = 0.11 * show * (1 - smooth(0, 0.25, b)); U.uSheenAt.value = lerp(0.3, 0.62, smooth(0.93, HIT + 0.02, p));
      // the hit, as a place in the picture (for the colours that part at the beat)
      v.set(0, lookY + hl, PZ).project(camera); U.uHit.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      place(Math.max(-1, b), camera.position.z - PZ, out, back);
      dust.position.set(0, hl, th); dust.scale.setScalar(oh / 3.3); dustOn = dust.visible = b > 0 && b < 1; dust.material.uniforms.uB.value = b; dust.material.uniforms.uT.value = t; dust.material.uniforms.uPx.value = renderer.getPixelRatio() * (phone ? 0.5 : 0.6);
      flashOn = flash.visible = bt.k > 0.01; flash.position.set(0, hl, th * 1.5); flash.scale.setScalar(Math.min(ow, oh) * 1.3); flash.material.uniforms.uBeat.value = bt.k; flash.material.uniforms.uRing.value = Math.min(0.95, bt.since * 2.4);
      // while the pane is whole nothing behind it can be seen except through it: the second picture is all that is needed
      whole = show > 0.999 && b < -0.12;
    },
    // the second picture: the room and the avatar, without the glass and the frame, into a small target
    pre(view) {
      if (!warm && cam) { // once, long before the glass: get the shaders ready in the background, for the screen and for the second picture
        warm = true;
        const vis = [screen.visible, front.visible]; screen.visible = front.visible = true;
        if (renderer.compileAsync) { const quiet = () => {}; renderer.compileAsync(scene, cam).catch(quiet); const keep = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.compileAsync(scene, cam).catch(quiet); renderer.setRenderTarget(keep); }
        screen.visible = vis[0]; front.visible = vis[1];
      }
      if (!active || !cam) return;
      const k = Math.min(S, 1920 / view.w, renderer.getPixelRatio()), w = Math.max(8, Math.round(view.w * k)), h = Math.max(8, Math.round(view.h * k));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      cam.aspect = view.w / view.h; cam.updateProjectionMatrix();
      const keep = renderer.getRenderTarget(), al = renderer.getClearAlpha(); renderer.getClearColor(keepCol);
      front.visible = frame.visible = false;
      renderer.setRenderTarget(rt); renderer.setClearColor(cDark, 1); renderer.clear(true, true, true);
      renderer.render(scene, cam);
      renderer.setRenderTarget(keep); renderer.setClearColor(keepCol, al);
      front.visible = frame.visible = true;
      if (whole) { room.visible = glow.visible = shadow.visible = false; if (avRef) avRef.root.visible = false; }
    },
    dispose() { rt.dispose(); },
  };
}

// ====================================================================================================================
// GLASS B — "Through the last gate"
// ====================================================================================================================
// The camera keeps following the avatar, as it did all the way down the tunnel. The last gate is not open: a thick
// six-sided pane stands in a heavy frame at the end of a dark hall with a polished floor. The frame lights the glass
// from its edge (amber), so the pane glows softly at its rim and every crack blazes. The avatar dives into it, away
// from the visitor, a dark shape against the light; the glass gives way and is thrown on ahead; the gate then comes
// past the camera like every gate before it, with its teeth of glass, and the page flies through the pieces that hang
// in the air. Beyond, the avatar turns round and lands in the contact scene.
// No second picture is drawn here (cheaper than look A): what a piece shows is worked out in its own shader.
const GLASSB_FRAG = `
uniform vec4 uView; uniform vec2 uGate; uniform float uGateR, uAspect, uFar;
uniform vec3 uTint, uEdge, uGlint, uAmber, uHot, uKey, uDark, uSideCol;
uniform float uShow, uBeat, uLit, uT, uClear;
varying vec2 vST, vFacet, vMid; varying float vSide, vFade, vCrack, vTri, vSeed, vZ; varying vec3 vView, vWorld;
float sdHex(vec2 p, float r) { const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
// what lies beyond the gate, seen through thick glass: only soft discs of light (the contact scene, far out of focus)
vec3 beyond(vec2 uv) {
  vec2 q = (uv - uGate) / uFar; q.x *= uAspect; vec3 c = vec3(0.0);   // uFar, not the gate's own size: the lights beyond do not grow with the gate
  c += uAmber * 0.26 * smoothstep(0.3, 0.02, length(q - vec2(-0.44, 0.2)));
  c += uTint * 0.15 * smoothstep(0.26, 0.02, length(q - vec2(0.48, -0.12)));
  c += uAmber * 0.2 * smoothstep(0.18, 0.02, length(q - vec2(0.2, 0.44)));
  c += uTint * 0.1 * smoothstep(0.2, 0.02, length(q - vec2(-0.2, -0.46)));
  c += uGlint * 0.07 * smoothstep(0.13, 0.01, length(q - vec2(0.03, 0.03)));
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

function buildGlassB(scene, pal, state, renderer) {
  const phone = innerWidth < 700, lite = phone || state.tier !== 'high';
  const T20 = Math.tan((20 * Math.PI) / 180), HIT = GLASS_LOOKS.b.hit, END = 1.15, GZ = -11, RG = 3.3, TH = 0.11, PUSH = 5; // the hit; when every loose piece has flown; where the gate stands; its size; the glass's thickness; how far the camera closes in during the dive
  const NS = lite ? 14 : 18, NR = lite ? 5 : 6;
  const mint = state.look === 'mint';
  const amber = glassLin(pal.accent), hot = glassLin(mint ? '#ffe6b0' : '#ffffff'), cDark = new THREE.Color(pal.dark);
  const mixHex = (a, b, k) => { const x = LoopColor.parse(a), y = LoopColor.parse(b), m = LoopColor.mix(x, y, k); return new THREE.Color().setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace); };
  const v3 = (c) => new THREE.Vector3(c.r, c.g, c.b);

  const gate = new THREE.Group(); scene.add(gate); // the frame, its glass, the dust and the flash: all of it comes past the camera
  // ----- the frame: a heavy six-sided ring, dark, with a line of amber light where it holds the glass -----
  const hexPts = (r) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const ring = (rOut, rIn, depth, bevel) => {
    const s = new THREE.Shape(); hexPts(rOut).forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath();
    const h = new THREE.Path(); hexPts(rIn).reverse().forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath(); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -depth / 2);
    return g;
  };
  const K = 1 / Math.cos(Math.PI / 6); // from a hexagon's flat-to-flat half size to its corner distance
  const frameMat = new THREE.MeshStandardMaterial({ color: mixHex(pal.dark, mint ? '#5cbeb0' : pal.onDark, 0.16), roughness: 0.42, metalness: 0.55, transparent: true, opacity: 0 });
  const frame = new THREE.Mesh(ring((RG + 0.56) * K, (RG + 0.1) * K, 0.6, 0.12), frameMat); frame.frustumCulled = false; gate.add(frame);
  // the light of that line spills onto the frame's face, fading outward
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uCol: { value: amber }, uA: { value: 0 }, uIn: { value: RG + 0.08 }, uOut: { value: RG + 0.56 }, uSize: { value: (RG + 0.7) * K } },
    vertexShader: 'uniform float uSize; varying vec2 vP; void main() { vP = position.xy * uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uA, uIn, uOut; varying vec2 vP;\nfloat sdHex(vec2 p, float r) { const vec3 k = vec3(-0.866025404, 0.5, 0.577350269); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }\nvoid main() { float d = sdHex(vP, uIn), a = uA * exp(-max(d, 0.0) * 9.0) * step(0.0, d) * step(sdHex(vP, uOut), 0.0); if (a < 0.003) discard; gl_FragColor = vec4(uCol * a, 1.0);\n#include <colorspace_fragment>\n}',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  spill.position.z = 0.43; spill.frustumCulled = false; spill.renderOrder = 3; gate.add(spill);
  // two wider ribs stand in the hall before the gate, lit only by it: they give the dark a shape and slide out of view as the camera closes in
  for (const [r, z] of [[RG + 1.7, 3.4], [RG + 3.3, 6.8]]) { const rib = new THREE.Mesh(ring((r + 0.2) * K, r * K, 0.3, 0.05), frameMat); rib.position.z = z; rib.frustumCulled = false; gate.add(rib); }
  // the gate's light on the avatar: it shines from the gate toward the camera, so it lights the side turned to the gate
  // and edges the figure; the scene's own lights step back as the avatar nears the gate. It is always there (at 0 when
  // the gate is not), and update() keeps it behind the gate.
  const lamp = new THREE.DirectionalLight(new THREE.Color(pal.accent), 0); scene.add(lamp, lamp.target); // in the scene itself, not in the gate: a light that came and went with the gate would make every material change its program (one long frame each time)
  const front = scene.children.filter((o) => (o.isDirectionalLight && o.position.z > 0) || o.isHemisphereLight).map((o) => [o, o.intensity]);
  const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.accent), transparent: true, opacity: 0, toneMapped: false, fog: false });
  const line = new THREE.Mesh(ring((RG + 0.07) * K, (RG - 0.03) * K, 0.16, 0), lineMat); line.position.z = 0.36; line.frustumCulled = false; gate.add(line);
  // the light in the air round the gate
  const haze = glassSoft(amber, true); haze.position.z = -0.6; haze.scale.setScalar(RG * 2.1); gate.add(haze);
  // far beyond the gate, a faint cool light: what the avatar is heading for once it is through
  const beyondGlow = glassSoft(glassLin(mint ? '#9fd8cc' : '#ffffff'), true); beyondGlow.renderOrder = -3; beyondGlow.position.z = -24; beyondGlow.scale.setScalar(15); gate.add(beyondGlow);
  const beyondMat = beyondGlow.material;
  // ----- the floor of the hall (it stays in the world; the gate moves over it) -----
  const floorMat = new THREE.ShaderMaterial({
    uniforms: { uCam: { value: new THREE.Vector3() }, uGate: { value: new THREE.Vector3() }, uAmber: { value: amber }, uHot: { value: hot }, uFloor: { value: v3(mixHex(pal.dark, mint ? '#5cbeb0' : pal.onDark, 0.07)) }, uR: { value: RG }, uShow: { value: 0 }, uLit: { value: 1 }, uOpen: { value: 0 } },
    vertexShader: GLASSB_FLOOR_VERT, fragmentShader: GLASSB_FLOOR_FRAG, transparent: true, depthWrite: false,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorMat); floor.rotation.x = -Math.PI / 2; floor.frustumCulled = false; floor.renderOrder = -3; scene.add(floor);
  // ----- the glass -----
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uView: { value: new THREE.Vector4(0, 0, 1, 1) }, uGate: { value: new THREE.Vector2(0.5, 0.5) }, uGateR: { value: 0.3 }, uAspect: { value: 1.6 }, uFar: { value: 0.3 },
      uTint: { value: glassLin(mint ? '#c9f2e6' : '#eeeeee') }, uEdge: { value: glassLin(mint ? '#f2fbf6' : '#ffffff') }, uGlint: { value: glassLin('#ffffff') }, uAmber: { value: amber }, uHot: { value: hot },
      uKey: { value: new THREE.Vector3(0.42, 0.62, 0.66).normalize() }, uDark: { value: v3(cDark) }, uSideCol: { value: glassLin(mint ? '#4fc4ac' : '#cfcfcf') },
      uShow: { value: 0 }, uBeat: { value: 0 }, uLit: { value: 1 }, uT: { value: 0 }, uClear: { value: 0 }, uTh: { value: TH }, uSmear: { value: 0 }, uFlat: { value: 1 },
    },
    vertexShader: GLASS_SHARD_VERT, fragmentShader: GLASSB_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false,
  });
  const pieces = glassPattern(83, glassHexEdge(RG + 0.02), NS, NR), N = pieces.length, shards = glassShards(N, mat), pane = shards.mesh; pane.renderOrder = 5; gate.add(pane);
  shards.write(pieces, lite ? 0.012 : 0.016);
  const vp = new THREE.Vector4(); pane.onBeforeRender = (r) => { r.getCurrentViewport(vp); mat.uniforms.uView.value.copy(vp); };
  const dust = glassDust(lite ? 90 : 240, 5, glassLin(mint ? '#ffe9bd' : '#ffffff')); dust.material.uniforms.uAway.value = -1; gate.add(dust);
  const flash = glassFlash(hot, true); flash.position.z = TH; flash.scale.setScalar(RG * 1.2); gate.add(flash);
  const tiles = glassTiles(renderer, lite ? 5 : 9, 57, pal, state); if (tiles) gate.add(tiles.mesh); // thrown on ahead with the pieces
  const calm = glassCalmFade(scene, pal), beat = glassBeat();
  // how each piece flies: the ones near the hit are thrown on ahead of the avatar, the far ones tip and fall, and most
  // of the last ring stays in the frame as teeth and comes past the camera with it
  const fly = pieces.map((s) => {
    const r = s.r, inner = 1 - smooth(0.12, 0.6, s.rn);
    return {
      wait: 0.18 * Math.pow(s.rn, 0.8), stay: s.last && r[3] < 0.6,
      far: lerp(0.5 + 1.2 * r[4], 1.4 + 3.4 * r[4], inner), away: lerp(0.8 + 2.4 * r[5], 3 + 15 * r[5], inner), drop: lerp(2.4 + 4 * r[6], 0.5 + 1.5 * r[6], inner),
      axis: new THREE.Vector3(r[7] - 0.5, r[6] - 0.5, (r[5] - 0.5) * 0.5).normalize(), turn: (1.2 + 4.2 * r[4]) * (r[3] < 0.5 ? -1 : 1) * lerp(0.55, 1, inner),
    };
  });
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const where = (s, f, b, to) => {
    const k = f.stay ? 0 : clamp01((b - f.wait) / (0.94 - f.wait * 0.5)), e = 1 - Math.pow(1 - k, 2.7);
    to.set(s.mid.x + s.dir.x * f.far * e, s.mid.y + s.dir.y * f.far * e - f.drop * k * k, -f.away * e);
    return k;
  };
  let lastB = null, lastGate = 0, gs = 1; // gs: the gate is made smaller on a narrow screen, so all of it shows
  // b: how far the break has gone; toCam: how far the gate still is from the camera
  function place(b, toCam) {
    if (b === lastB && Math.abs(toCam - lastGate) < 0.004) return; lastB = b; lastGate = toCam;
    const st = shards.state, vel = shards.vel;
    const web = b < 0 ? 0.3 * smooth(-0.11, -0.005, b) : 0.3 + 0.8 * smooth(0, 0.1, b);
    for (let i = 0; i < N; i++) {
      const s = pieces[i], f = fly[i], k = where(s, f, b, v), e = 1 - Math.pow(1 - k, 2.7);
      const crack = web <= 0 ? 0 : 1 - smooth(web - 0.07, web + 0.015, s.rn);
      q.setFromAxisAngle(f.axis, f.turn * (0.8 * e + 0.2 * k) + crack * 0.022 * (f.turn > 0 ? 1 : -1));
      v.z -= crack * 0.012 * (i % 3);
      if (v.z * gs > toCam - 0.5) pane.setMatrixAt(i, zero); else { mtx.compose(v, q, one); pane.setMatrixAt(i, mtx); } // it has come past the camera
      where(s, f, b + 0.012, v2); v2.sub(v).multiplyScalar(k > 0 && k < 1 ? 1 : 0);
      vel[i * 3] = v2.x; vel[i * 3 + 1] = v2.y; vel[i * 3 + 2] = v2.z;
      st[i * 4] = f.stay ? 1 : 1 - smooth(0.82, 1, k); st[i * 4 + 1] = crack; st[i * 4 + 3] = f.stay ? 1 : 1 - smooth(0.1, 0.8, k); // a loose piece loses the frame's light as it goes: its edges cool from amber to clear
    }
    shards.flush();
  }
  place(-1, 99);

  const qT = new THREE.Quaternion(), qD = new THREE.Quaternion(), eu = new THREE.Euler();
  const weights = { float: 0, cheer: 0, wave: 0, idle: 0.0001 }, posed = { w: weights, lx: 0, ly: 0 };
  const thru = (p) => 1 - Math.pow(1 - clamp01((p - HIT) / 0.035), 2.4);
  let warm = false;
  return {
    extra: GLASS.extra,
    // the avatar falls on into the glass, and through it once it breaks (scene.js adds this to the tunnel's depth)
    fall(p) { return (-GZ - 7.5 - 0.95) * smooth(0.95, HIT, p) + 2.4 * thru(p); },
    // it steadies and tips into a dive away from the visitor; beyond the gate it turns round as it comes to rest
    pose(av, s) {
      const p = s.p;
      if (p < 0.9) return null;
      const still = smooth(0.925, 0.985, p), arrive = smooth(0.9 + GLASS.extra, 0.99 + GLASS.extra, p), round = smooth(HIT + 0.05, 0.985 + GLASS.extra, p);
      av.root.position.x = lerp(lerp(s.x, 0, still), s.restX, arrive); av.root.position.y = lerp(lerp(s.y, -0.2, still), s.restY, arrive);
      qT.setFromEuler(eu.set(s.rotX, s.rotY, s.rotZ, 'XYZ'));
      qD.setFromEuler(eu.set(-0.62 * (1 - round), Math.PI * (1 - round), 0, 'YXZ')); // leaning into the leap, back to the visitor; then a half turn to face them
      if (qT.dot(qD) < 0) qD.set(-qD.x, -qD.y, -qD.z, -qD.w);
      qT.set(lerp(qT.x, qD.x, still), lerp(qT.y, qD.y, still), lerp(qT.z, qD.z, still), lerp(qT.w, qD.w, still)); if (qT.lengthSq() < 1e-8) qT.copy(qD); qT.normalize();
      av.root.quaternion.copy(qT);
      if (arrive >= 1) return null;
      weights.cheer = smooth(0.96, 1.0, p) * (1 - smooth(HIT + 0.06, 1.14, p)); weights.wave = arrive; weights.float = Math.max(0, 1 - weights.cheer - weights.wave);
      posed.lx = 0; posed.ly = 0;
      return posed;
    },
    update(t, p, camera, camZ, frozen, rm, view) {
      calm.update(p, camera, rm);
      const show = rm ? 0 : smooth(0.895, 0.94, p), b = (p - HIT) / (END - HIT);
      // the camera closes in on the avatar as it dives (and is back in its place by the landing)
      camera.position.z -= PUSH * smooth(0.95, HIT - 0.005, p) * (1 - smooth(1.06, 1.15, p));
      camera.updateMatrixWorld(); // so that the gate's place in the picture (worked out below) is taken from where the camera now is
      // the gate comes out of the dark and stops; once it is broken it comes on, past the camera
      const come = 1 - Math.pow(1 - clamp01((p - 0.895) / 0.065), 2.2), pass = smooth(HIT + 0.012, 1.118, p);
      const gz = lerp(lerp(GZ - 46, GZ, come), camZ + 5, pass * pass), toCam = camera.position.z - gz;
      const on = show > 0.001 && (toCam > -1 || b < 1.02), out = smooth(1.075, 1.15, p);
      if (!warm) { warm = true; gate.visible = floor.visible = true; if (renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {}); } // once: the shaders are made ready in the background
      gate.visible = floor.visible = on;
      if (!on) lamp.intensity = 0;
      // the scene's own lights step back while the avatar is in front of the lit gate, so it is seen against the light
      const dim = on ? smooth(0.93, 1.0, p) * (1 - smooth(HIT + 0.04, 1.14, p)) : 0;
      // DARK MODE: a light's full strength follows the theme (dark3d.js keeps it in userData.full), so the step back is taken from that
      for (const [light, full] of front) light.intensity = (light.userData.full ?? full) * (1 - (light.isHemisphereLight ? 0.45 : 0.62) * dim);
      if (!on) return;
      const bt = beat(t, b, frozen);
      if (bt.k > 0.01) { camera.position.x += Math.sin(bt.since * 73) * 0.1 * bt.k; camera.position.y += Math.cos(bt.since * 59) * 0.075 * bt.k; }
      // on a narrow screen the gate is made smaller, so its whole frame shows
      gs = Math.min(1, (T20 * (camZ - PUSH - GZ) * view.aspect * view.fx * 0.9) / ((RG + 0.62) * K));
      const gy = view.lookY - 0.1; // level with the avatar
      gate.position.set(0, gy, gz); gate.scale.setScalar(gs);
      lamp.position.set(0, gy + 0.5, gz - 3); lamp.target.position.set(0, gy, gz + 3);
      const lit = (1 - 0.75 * smooth(0.02, 0.5, b)) * (1 - out);  // the frame's light: it dims once the glass is gone
      frameMat.opacity = show * (1 - smooth(1.11, 1.15, p)); lineMat.opacity = show * (0.35 + 0.65 * lit); lamp.intensity = 2.4 * show * lit; spill.material.uniforms.uA.value = 0.3 * show * lit * (1 - smooth(1.11, 1.15, p));
      haze.material.uniforms.uA.value = show * 0.06 * lit * (1 - smooth(0, 0.14, b)); beyondMat.uniforms.uA.value = show * 0.07 * smooth(-0.05, 0.2, b) * (1 - out);
      const F = floorMat.uniforms;
      floor.position.set(0, gy - (RG + 0.75) * gs, 0); F.uCam.value.copy(camera.position); F.uGate.value.set(0, gy, gz); F.uR.value = RG * gs; F.uShow.value = show * (1 - out); F.uLit.value = lit; F.uOpen.value = smooth(0, 0.3, b);
      const U = mat.uniforms;
      U.uShow.value = show; U.uBeat.value = bt.k; U.uLit.value = lit; U.uT.value = t; U.uSmear.value = lite ? 5 : 8; U.uClear.value = smooth(-0.02, 0.06, b);
      // the gate as a place and a size in the picture (the pane's glow and what shows through it are drawn around it)
      v.set(0, gy, gz).project(camera); v2.set(0, gy + RG * gs, gz).project(camera);
      U.uGate.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); U.uGateR.value = Math.max(0.02, Math.abs(v2.y - v.y) * 0.5); U.uAspect.value = view.aspect;
      place(Math.max(-1, b), toCam);
      if (tiles) tiles.place(b, -13, 1.0, 0);
      dust.position.set(0, 0, -0.1); dust.visible = b > 0 && b < 1; dust.material.uniforms.uB.value = b; dust.material.uniforms.uT.value = t; dust.material.uniforms.uPx.value = renderer.getPixelRatio() * (phone ? 0.8 : 1);
      flash.visible = bt.k > 0.01; flash.material.uniforms.uBeat.value = bt.k; flash.material.uniforms.uRing.value = Math.min(0.95, bt.since * 2.4);
    },
  };
}
