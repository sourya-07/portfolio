// ---------- the one-tone technology tiles, and the background that loops behind the whole page ----------
// Demo only (5 Dec): two things the owner asked to try before anything goes into the site.
//   1. Tiles: small slabs with a technology mark pressed into the face. One texture for all marks, one slab, one
//      material, drawn as instances (one draw call a set). Used by the run's tunnel (scene.js) and by three of the loops.
//   2. The loop: Swarm, Pipeline, Tunnel or Planet, drawn into the page's one canvas, under everything else.
// Expects THREE (boot.js), TECH (tech.js) and clamp01, lerp, smooth, cssVar, rnd (scene.js) in scope.

// ---------- colour: how strong the loop may be ----------
// Text lies over the loop, so its strongest colour is worked out, not picked: the furthest step from the ground toward
// a hue on which the page's weakest text still reads at 4.7 : 1 (AA asks 4.5), also where a daylight glow lies on top.
// Everything a loop draws is a mix of the ground and that colour, so no spot can be worse than this one.
const LoopColor = (() => {
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  // "#rgb", "#rrggbb", "rgb(r, g, b)" or "rgba(r, g, b, a)" to [r, g, b] in 0..1 (and a fourth number if there is one)
  const parse = (s) => {
    s = String(s).trim();
    if (s[0] === '#') { const h = s.length === 4 ? s.slice(1).replace(/./g, '$&$&') : s.slice(1, 7); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); }
    const m = (s.match(/[\d.]+/g) || [0, 0, 0]).map(Number);
    return m.length > 3 ? [m[0] / 255, m[1] / 255, m[2] / 255, m[3]] : [m[0] / 255, m[1] / 255, m[2] / 255];
  };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function safe(bg, to, texts, glows = [], min = 4.7) {
    const reads = (t) => {
      const c = mix(bg, to, t), spots = [c];
      let all = c;
      for (const g of glows) { spots.push(mix(c, g, g[3])); all = mix(all, g, g[3]); } // under one glow, and under all of them
      spots.push(all);
      return spots.every((k) => texts.every((tx) => ratio(tx, k) >= min));
    };
    let lo = 0, hi = 1;
    if (reads(1)) return to.slice(0, 3);
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (reads(m)) lo = m; else hi = m; }
    return mix(bg, to, lo);
  }
  return { parse, ratio, mix, safe };
})();

// ---------- the tiles ----------
const TILE = { cols: 7, rows: 5 };
let _techAtlas = null, _tileGeo = null;

// One picture holding every mark. It stores no colour, only how much of the tile's own tone shows: the face a little
// under full, the mark near none (so the colour behind it shows: it reads as pressed in), a dark lip on its upper
// left edge and a light lip on its lower right one.
function techAtlas(renderer) {
  if (_techAtlas) return _techAtlas;
  const cell = Math.min(innerWidth, innerHeight) < 600 ? 128 : 192, { cols, rows } = TILE;
  const cv = document.createElement('canvas'); cv.width = cols * cell; cv.height = rows * cell;
  const g = cv.getContext('2d');
  const tone = (v) => { const k = Math.round(v * 255); return `rgb(${k},${k},${k})`; };
  g.fillStyle = tone(0.86); g.fillRect(0, 0, cv.width, cv.height);
  const s = (cell * 0.56) / 24, lip = cell * 0.014;
  TECH.forEach(([, d], i) => {
    const x = (i % cols) * cell + (cell - 24 * s) / 2, y = Math.floor(i / cols) * cell + (cell - 24 * s) / 2, path = new Path2D(d);
    const at = (dx, dy, fill) => { g.save(); g.translate(x + dx, y + dy); g.scale(s, s); g.fillStyle = fill; g.fill(path); g.restore(); };
    at(lip, lip, tone(1));
    at(0, 0, tone(0.04));
    g.save(); g.translate(x, y); g.scale(s, s); g.clip(path); g.translate((lip * 1.3) / s, (lip * 1.3) / s); g.fillStyle = tone(0.2); g.fill(path); g.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return (_techAtlas = t);
}

// One slab, 1 x 1 x 0.16 with rounded corners and a small bevel. Only its face carries the mark.
function tileGeometry() {
  if (_tileGeo) return _tileGeo;
  const h = 0.47, r = 0.13, s = new THREE.Shape();
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 5 });
  geo.translate(0, 0, -0.05);
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, shade = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const nz = nor.getZ(i);
    if (nz > 0.99) { uv.setXY(i, pos.getX(i) + 0.5, pos.getY(i) + 0.5); shade[i] = 1; } // the face
    else { uv.setXY(i, 0.04, 0.04); shade[i] = nz > 0.05 ? 0.66 + 0.3 * nz : nz < -0.5 ? 0.4 : 0.56; } // bevel, edge and back: plain, a step down
  }
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  geo.deleteAttribute('normal');
  return (_tileGeo = geo);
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

// n tiles as one instanced mesh. tint: three numbers a tile (its tone, screen values); ink: what shows in the mark.
function makeTileSet(renderer, n) {
  const geo = tileGeometry().clone();
  const cellAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  const tintAttr = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); tintAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aCell', cellAttr); geo.setAttribute('aTint', tintAttr);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: techAtlas(renderer) }, uGrid: { value: new THREE.Vector2(1 / TILE.cols, 1 / TILE.rows) }, uInk: { value: new THREE.Vector3() }, uFogCol: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector2(1e6, 2e6) } },
    vertexShader: TILE_VERT, fragmentShader: TILE_FRAG,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh, mat, n, tint: tintAttr.array,
    setMark(i, k) { k %= TECH.length; cellAttr.setXY(i, (k % TILE.cols) / TILE.cols, 1 - (Math.floor(k / TILE.cols) + 1) / TILE.rows); cellAttr.needsUpdate = true; },
    setTint(i, c) { const a = tintAttr.array; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; },
    tintAll(c) { for (let i = 0; i < n; i++) this.setTint(i, c); tintAttr.needsUpdate = true; },
    flush() { tintAttr.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; },
  };
}

// ---------- small geometry helpers for the loops ----------
// several simple parts in one geometry (positions only); each part may carry one number (aK) for the shader
function joinParts(parts) {
  let n = 0; const list = parts.map(([geo, m, k = 0]) => { const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (m) g.applyMatrix4(m); n += g.attributes.position.count; return [g, k]; });
  const pos = new Float32Array(n * 3), aK = new Float32Array(n); let o = 0;
  for (const [g, k] of list) { pos.set(g.attributes.position.array, o * 3); aK.fill(k, o, o + g.attributes.position.count); o += g.attributes.position.count; g.dispose(); }
  for (const [geo] of parts) geo.dispose();
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('aK', new THREE.BufferAttribute(aK, 1));
  return out;
}
// a flat frame with n corners, like the gates of the run but thinner
function gateFrame(n, rOut, rIn, rot, depth) {
  const poly = (r) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const s = new THREE.Shape(); poly(rOut).forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath();
  const hole = new THREE.Path(); poly(rIn).reverse().forEach((p, i) => (i ? hole.lineTo(p[0], p[1]) : hole.moveTo(p[0], p[1]))); hole.closePath(); s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
}

// ---------- the Swarm's shapes, drawn in a 100 x 100 box and then turned into points ----------
const SWARM_SHAPES = (() => {
  const TAU = Math.PI * 2;
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const gear = (g, cx, cy, r, teeth, rot) => {
    g.beginPath();
    for (let i = 0, n = teeth * 4; i <= n; i++) { const a = rot + (i / n) * TAU, rr = i % 4 === 1 || i % 4 === 2 ? r : r * 0.8; if (i) g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    g.closePath(); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.36, 0, TAU); g.stroke();
  };
  return {
    // his initial, in the page's own type
    s(g) {
      g.font = `700 112px ${getComputedStyle(document.body).fontFamily}`; g.textAlign = 'center';
      const m = g.measureText('S'); g.fillText('S', 50, 50 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    },
    // </> : what he does is build software
    code(g) { g.lineWidth = 7.5; g.beginPath(); g.moveTo(30, 27); g.lineTo(8, 50); g.lineTo(30, 73); g.moveTo(70, 27); g.lineTo(92, 50); g.lineTo(70, 73); g.moveTo(59, 17); g.lineTo(41, 83); g.stroke(); },
    // two gears that mesh: the automations
    gears(g) { g.lineWidth = 4.4; gear(g, 39, 61, 31, 10, 0); gear(g, 77, 28, 18.5, 6, 0.26); },
    // a laptop with a few lines of code: the projects
    laptop(g) {
      g.lineWidth = 4.6; box(g, 17, 19, 66, 47, 5); g.stroke();
      g.beginPath(); g.moveTo(5, 73); g.lineTo(95, 73); g.lineTo(88, 82); g.lineTo(12, 82); g.closePath(); g.fill();
      g.lineWidth = 3.6; g.beginPath(); g.moveTo(27, 32); g.lineTo(52, 32); g.moveTo(27, 42.5); g.lineTo(67, 42.5); g.moveTo(27, 53); g.lineTo(45, 53); g.stroke();
    },
    // a brain seen from above: study, AI and machine learning
    brain(g) {
      g.lineWidth = 4.2;
      for (const side of [-1, 1]) {
        g.save(); g.translate(50, 50); g.scale(side, 1);
        g.beginPath(); g.moveTo(3.5, -37);
        g.bezierCurveTo(15, -44, 30, -37, 30, -24); g.bezierCurveTo(42, -20, 45, -5, 38, 3);
        g.bezierCurveTo(46, 13, 41, 28, 29, 30); g.bezierCurveTo(25, 41, 10, 43, 3.5, 37); g.closePath(); g.stroke();
        g.beginPath(); g.moveTo(12, -25); g.quadraticCurveTo(23, -21, 19, -10); g.moveTo(31, -3); g.quadraticCurveTo(18, -4, 13, 7); g.moveTo(11, 26); g.quadraticCurveTo(22, 24, 25, 14); g.stroke();
        g.restore();
      }
    },
    // an envelope: the message
    mail(g) { g.lineWidth = 4.6; box(g, 9, 23, 82, 56, 6); g.stroke(); g.beginPath(); g.moveTo(12, 28); g.lineTo(50, 57); g.lineTo(88, 28); g.moveTo(12, 75); g.lineTo(38, 50); g.moveTo(88, 75); g.lineTo(62, 50); g.stroke(); },
  };
})();
// n points spread over the drawn pixels of a shape: x, y in -1..1, z a thin slice
function sampleShape(draw, n, R) {
  const S = 200, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.scale(S / 100, S / 100);
  draw(g);
  const d = g.getImageData(0, 0, S, S).data, px = [];
  for (let i = 3; i < d.length; i += 4) if (d[i] > 110) px.push((i - 3) / 4);
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = px.length ? px[Math.floor(R() * px.length)] : 0;
    out[i * 3] = (((k % S) + R()) / S) * 2 - 1; out[i * 3 + 1] = 1 - ((Math.floor(k / S) + R()) / S) * 2; out[i * 3 + 2] = (R() - 0.5) * 0.16;
  }
  return out;
}

const SWARM_VERT = `
attribute vec4 aSeed; attribute vec3 aShape;
uniform float uT, uGather, uRot, uScale, uEnergy, uPx, uAmt, uAspect;
uniform vec3 uAnchor;
varying float vA; varying float vWarm;
const float TAU = 6.2831853;
void main() {
  // the swirl: one wide whirl of three long arms, larger than the screen and tipped toward the viewer. Each arm is
  // five thin streams of points with loose dust between them. It turns slowly as one piece, a slow wave lifts each
  // arm in turn, and every point trembles a little (more while the page is scrolled).
  float r = 0.25 + 2.6 * sqrt(aSeed.x);
  float arm = floor(aSeed.y * 3.0), f = fract(aSeed.y * 3.0);
  float loose = step(0.6, fract(aSeed.w * 9.17));
  float lane = (floor(f * 5.0) + 0.5) / 5.0 - 0.5;
  float across = mix(lane * 0.9 + (fract(aSeed.z * 31.7) - 0.5) * 0.04, (f - 0.5) * 1.35, loose);
  float a = arm * (TAU / 3.0) + r * 1.15 + across * (1.5 - 0.2 * r) + uT * 0.06 + mix(0.03, 0.16, loose) * sin(uT * 0.13 + aSeed.w * TAU);
  float lift = (aSeed.z - 0.5) * mix(0.12, 0.5, loose) + 0.16 * sin(r * 2.2 - uT * 0.45 + arm * 2.1);
  vec3 q = vec3(cos(a) * r, lift, sin(a) * r);
  vec3 sw = vec3(q.x * uAspect * 0.44, q.y * 0.54 - q.z * 0.84, q.y * 0.84 + q.z * 0.54 - 0.6);
  sw += (0.012 + 0.1 * uEnergy) * vec3(sin(uT * 1.7 + aSeed.w * 43.0), cos(uT * 1.3 + aSeed.z * 37.0), sin(uT * 1.1 + aSeed.x * 51.0));
  // the shape of this section, turned a little
  vec3 sp = aShape * uScale; float cr = cos(uRot), sr = sin(uRot);
  sp = vec3(sp.x * cr + sp.z * sr, sp.y, sp.z * cr - sp.x * sr) + uAnchor;
  sp += 0.006 * vec3(sin(uT * 2.3 + aSeed.x * 60.0), cos(uT * 2.1 + aSeed.y * 60.0), 0.0);
  // under half of the points go to the shape, each in its own time; the rest keep swirling
  float joins = step(aSeed.w, 0.45);
  float g = clamp(uGather * 1.5 - aSeed.z * 0.5, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g) * joins;
  vec3 p = mix(sw, sp, g);
  // the burst: on the way in and on the way out a point swings wide of the straight line
  vec3 away = sw - uAnchor; p += normalize(away + 0.0001) * (4.0 * g * (1.0 - g)) * (0.22 + 0.5 * aSeed.x);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = mix(1.9, 4.4, fract(aSeed.y * 13.7) * fract(aSeed.y * 13.7)) * mix(1.0, 0.8, g);
  gl_PointSize = uPx * size * (2.7475 / max(0.5, -mv.z));
  vWarm = step(0.965, aSeed.w);
  vA = uAmt * mix(0.6, 1.0, fract(aSeed.x * 7.31));
}`;
const SWARM_FRAG = `
uniform vec3 uTone, uWarm;
varying float vA; varying float vWarm;
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(mix(uTone, uWarm, vWarm), smoothstep(0.5, 0.3, d) * vA);
}`;

// ---------- the loop itself ----------
const LOOPS = ['swarm', 'pipeline', 'tunnel', 'planet'];
function createLoop(renderer, state) {
  const root = document.documentElement, TAU = Math.PI * 2, CAMZ = 1 / Math.tan((20 * Math.PI) / 180);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), quat2 = new THREE.Quaternion(), eul = new THREE.Euler(), scl = new THREE.Vector3(), col = new THREE.Color();
  let built = null, sets = null, W = 1, H = 1, T = 0, speed = 0, energy = 0, lastY = scrollY, stale = true, hidden = document.hidden;
  const page = { run: 1e9, foot: 1e9, max: 1, stations: [], sections: [['hello', 0]] };

  // ----- colours of the two grounds the loop is drawn on -----
  function tones() {
    const C = LoopColor, v = (n) => C.parse(cssVar(n));
    const ground = v('--ground'), dark = v('--dark'), accent = v('--accent');
    const glows = [v('--bg-warm'), v('--bg-mint')].filter((g) => g.length > 3);
    const onLight = [v('--ink-soft'), v('--ink')], onDark = [v('--on-dark-soft'), v('--on-dark')];
    // DARK MODE: in Mint the two hues are tokens (dark.css): --loop-line and --glow. In light they are the two colours
    // written here before (#2f7f73, #5cbeb0); in dark both are the mint glow, and the tone stops short of its limit
    // (DARK3D.loop), so the loop stays as quiet on the dark grounds as it is on the light one.
    const hueL = state.look === 'mint' ? C.parse(Theme3D.tok('--loop-line', '#2f7f73')) : state.look === 'night' ? accent : v('--ink');
    const hueD = state.look === 'mint' ? C.parse(Theme3D.tok('--glow', '#5cbeb0')) : state.look === 'night' ? accent : v('--on-dark');
    const far = DARK3D.loop[Theme3D.dark() ? 'dark' : 'light'], held = (bg, c, k) => (k < 1 ? C.mix(bg, c, k) : c);
    return {
      light: { ground, tone: held(ground, C.safe(ground, hueL, onLight, glows), far.page), warm: held(ground, C.safe(ground, accent, onLight, glows), far.page) },
      dark: { ground: dark, tone: held(dark, C.safe(dark, hueD, onDark), far.dark), warm: held(dark, C.safe(dark, accent, onDark), far.dark) },
    };
  }
  // DARK MODE: the six colours as one row of numbers, so that on a flip each one can move to its new value in place
  const SET_PARTS = [['light', 'ground'], ['light', 'tone'], ['light', 'warm'], ['dark', 'ground'], ['dark', 'tone'], ['dark', 'warm']];
  const flatTones = (s) => SET_PARTS.flatMap(([a, b]) => s[a][b].slice(0, 3));
  const v3 = (u, c) => u.value.set(c[0], c[1], c[2]);
  const setCol = (target, c) => target.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  const fade = (set, k, to) => LoopColor.mix(set.ground, to || set.tone, k);

  // ----- where things are on the page (read again when the page changes size) -----
  function measure() {
    stale = false;
    const pageTop = (n) => n.getBoundingClientRect().top + scrollY;
    const run = document.getElementById('run'), foot = document.getElementById('foot');
    page.run = run ? pageTop(run) : 1e9; page.foot = foot ? pageTop(foot) : 1e9;
    page.max = Math.max(1, root.scrollHeight - innerHeight);
    page.sections = ['hello', 'about', 'areas', 'experience', 'projects', 'skills', 'run', 'contact'].map((id) => { const n = document.getElementById(id); return n ? [id, pageTop(n)] : null; }).filter(Boolean);
    // The Swarm's stops. Most shapes ride with the page in the empty band above a section's heading, so no card ever
    // covers one and no text lies on one: the points gather as the band comes up the screen and burst as it leaves at
    // the top. Two stand still on the screen instead, where a held section leaves room: the gears beside the
    // Experience heading and the envelope under the contact form.
    const wide = W >= 900 && W / H > 1.05;
    const pad = Math.max(110, Math.min(220, W * 0.15)); // the sections' own top and bottom space
    // where a section's heading is when the section arrives (inside a part that holds the screen it is read from that part)
    const head = (id) => {
      const sec = document.getElementById(id), h2 = sec && sec.querySelector('h2'); if (!h2) return null;
      const hold = sec.querySelector('.areas-sticky, .exp-sticky'), box = hold && getComputedStyle(hold).position === 'sticky' ? hold : sec;
      const sr = sec.getBoundingClientRect(), hr = h2.getBoundingClientRect(), br = box.getBoundingClientRect();
      return { top: sr.top + scrollY, end: sr.bottom + scrollY, hTop: sr.top + scrollY + (hr.top - br.top), hH: hr.height, held: box !== sec };
    };
    const above = (h, x, bands) => { const size = Math.min(wide ? 0.34 : 0.2, (bands * pad - (wide ? 100 : 60)) / H); return { ride: h.hTop - (wide ? 54 : 44) - (size * H) / 2, x: wide ? x : 0, size }; };
    page.stations = [];
    const add = (id, shape, place) => { const h = head(id); if (h) page.stations.push({ shape, ...place(h) }); };
    add('about', 's', (h) => (wide ? { ride: h.hTop + h.hH / 2, x: 0.4, size: Math.min(0.42, (h.hH * 1.75) / H) } : above(h, 0, 1.35)));
    add('areas', 'code', (h) => above(h, 0.36, 2));
    add('experience', 'gears', (h) => (wide && h.held ? { top: h.top, end: h.end, x: 0.6, y: 0.42, size: 0.42 } : above(h, 0.36, 1.2)));
    add('projects', 'laptop', (h) => above(h, 0.36, 2));
    add('skills', 'brain', (h) => above(h, 0.36, 2));
    add('contact', 'mail', (h) => (wide ? { top: h.top, end: page.foot, x: 0.5, y: -0.56, size: 0.3, dark: true } : { top: h.top, end: page.foot, x: 0, y: -0.74, size: Math.min(0.16, (W / H) * 0.6), dark: true }));
  }
  // a value kept for each part of the page ({ about: [x, y, size], ... }), eased from one part's to the next as the next comes up the screen
  const placeOut = [0, 0, 1];
  function placeAt(y, table) {
    const ss = page.sections; let i = 0;
    while (i < ss.length - 1 && y >= ss[i + 1][1] - 0.3 * H) i++;
    const a = table[ss[i][0]] || [0, 0, 1], b = i < ss.length - 1 ? table[ss[i + 1][0]] || a : a;
    const k = i < ss.length - 1 ? smooth(ss[i + 1][1] - 0.95 * H, ss[i + 1][1] - 0.3 * H, y) : 0;
    placeOut[0] = lerp(a[0], b[0], k); placeOut[1] = lerp(a[1], b[1], k); placeOut[2] = lerp(a[2], b[2], k);
    return placeOut;
  }
  // how gathered the points are at a stop, from the scroll alone.
  // A riding shape: gathers while its middle climbs from the bottom of the screen, lets go near the top.
  // A standing shape: gathers as its section's top edge climbs past the middle, lets go as the section's end comes up.
  function gatherOf(st, y) {
    if (st.ride != null) { const sc = (st.ride - y) / H; return smooth(1.0, 0.64, sc) * smooth(0.03, 0.3, sc); }
    return smooth(st.top - 0.5 * H, st.top - 0.2 * H, y) * (1 - smooth(st.end - 1.0 * H, st.end - 0.72 * H, y));
  }

  // ===== Swarm: thousands of small points in one draw call; everything they do is worked out in the shader =====
  function buildSwarm() {
    const phone = W < 700, N = phone ? 7000 : state.tier === 'high' ? 30000 : 14000;
    const R = rnd(11), seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = R();
    const shapes = {}; for (const k in SWARM_SHAPES) shapes[k] = sampleShape(SWARM_SHAPES[k], N, R);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const shapeAttr = new THREE.BufferAttribute(new Float32Array(shapes.s), 3); geo.setAttribute('aShape', shapeAttr);
    const u = { uT: { value: 0 }, uGather: { value: 0 }, uRot: { value: 0 }, uScale: { value: 0.5 }, uEnergy: { value: 0 }, uPx: { value: 1 }, uAmt: { value: 1 }, uAspect: { value: 1.6 }, uAnchor: { value: new THREE.Vector3() }, uTone: { value: new THREE.Vector3() }, uWarm: { value: new THREE.Vector3() } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: SWARM_VERT, fragmentShader: SWARM_FRAG, transparent: true, depthTest: false, depthWrite: false });
    const points = new THREE.Points(geo, mat); points.frustumCulled = false;
    const scene = new THREE.Scene(); scene.add(points);
    const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 40); camera.position.set(0, 0, CAMZ);
    let cur = '', onDark = false;
    return {
      scene, camera,
      update(f) {
        let st = null, g = 0;
        if (!f.rm) for (const s of page.stations) { const k = gatherOf(s, f.y); if (k > g) { g = k; st = s; } }
        if (st && st.shape !== cur) { cur = st.shape; shapeAttr.array.set(shapes[cur]); shapeAttr.needsUpdate = true; } // swapped while the points are apart
        if (st) {
          // it turns a little on its own, and with the scroll
          if (st.ride != null) { const sc = (st.ride - f.y) / H; u.uAnchor.value.set(st.x * (W / H), 1 - 2 * sc, 0); u.uRot.value = 0.26 * Math.sin(f.T * 0.22) + (0.52 - sc) * 1.1; }
          else { const from = st.top - 0.2 * H, q = clamp01((f.y - from) / Math.max(1, st.end - 0.72 * H - from)); u.uAnchor.value.set(st.x * (W / H), st.y, 0); u.uRot.value = 0.3 * Math.sin(f.T * 0.22) + (q - 0.5) * 1.1; }
          u.uScale.value = st.size; // a shape is drawn from -1 to 1 in a world 2 high, so this makes it st.size of the screen tall
          onDark = !!st.dark;
        }
        // a shape belongs to one ground: the envelope never forms on the light page, nor the others on the dark one
        this.gather = g; this.onDark = onDark;
        u.uT.value = f.T; u.uEnergy.value = f.energy; u.uAspect.value = W / H; u.uPx.value = renderer.getPixelRatio() * (phone ? 0.78 : Math.max(0.8, Math.min(1.25, H / 900)));
      },
      paint(set, amt, name) {
        v3(u.uTone, set.tone); v3(u.uWarm, set.warm); u.uAmt.value = amt;
        u.uGather.value = (name === 'dark') === this.onDark ? this.gather : 0;
      },
    };
  }

  // ===== Pipeline: the tiles ride a closed track that winds across the screen and back behind it =====
  function buildPipeline() {
    const phone = W < 700, n = phone ? 10 : state.tier === 'high' ? 26 : 18, soft = phone ? 0.62 : 1, ts = phone ? 0.54 : 0.66;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 60);
    const hh = 10 / CAMZ, hw = hh * (W / H), P = (x, y, z) => new THREE.Vector3(x * hw, y * hh, z);
    const ctrl = [P(1.2, 0.5, 0), P(0.5, 0.74, 1.4), P(-0.22, 0.34, 2), P(0.24, -0.16, 2.2), P(-0.42, -0.62, 1.5), P(-1.2, -0.52, 0), P(-1.55, 0.05, -5), P(-0.6, 0.78, -9), P(0.6, 0.24, -10), P(1.6, 0.62, -5)];
    const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
    const LUT = 400, pts = curve.getSpacedPoints(LUT);
    const at = (uu, out) => { const f = (((uu % 1) + 1) % 1) * LUT, i = Math.floor(f); return out.copy(pts[i]).lerp(pts[(i + 1) % LUT], f - i); };
    const uOf = (p) => { let best = 0, d = 1e9; for (let i = 0; i < LUT; i++) { const k = pts[i].distanceToSquared(p); if (k < d) { d = k; best = i; } } return best / LUT; };
    const fog = new THREE.Fog(0xffffff, 10.5, 23); scene.fog = fog;
    const pipeMat = new THREE.MeshBasicMaterial({ toneMapped: false }), gateMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 260, phone ? 0.017 : 0.03, 5, true), pipeMat));
    // three gates on the near stretch; a tile gets its tick at the middle one
    const gateU = [uOf(ctrl[1]), uOf(ctrl[3]), uOf(ctrl[4])], tickU = gateU[1], endU = uOf(ctrl[7]);
    const gates = new THREE.InstancedMesh(gateFrame(6, phone ? 0.72 : 0.86, phone ? 0.68 : 0.79, 0, 0.07), gateMat, gateU.length); gates.frustumCulled = false; scene.add(gates);
    gateU.forEach((gu, i) => { at(gu, tmp); at(gu + 0.004, tmp2); mtx.lookAt(tmp, tmp2, scl.set(0, 1, 0)); quat.setFromRotationMatrix(mtx); mtx.compose(tmp, quat, scl.set(1, 1, 1)); gates.setMatrixAt(i, mtx); });
    const tiles = makeTileSet(renderer, n); for (let i = 0; i < n; i++) tiles.setMark(i, i * 11 + 4); scene.add(tiles.mesh);
    // the tick: an amber disc with the tick cut out of it
    const tickGeo = joinParts([
      [new THREE.CircleGeometry(0.17, 22), null, 0],
      [new THREE.PlaneGeometry(0.05, 0.21), new THREE.Matrix4().makeRotationZ(-0.62).setPosition(0.035, 0.008, 0.004), 1],
      [new THREE.PlaneGeometry(0.05, 0.11), new THREE.Matrix4().makeRotationZ(0.75).setPosition(-0.064, -0.034, 0.004), 1],
    ]);
    const tickMat = new THREE.ShaderMaterial({
      uniforms: { uDisc: { value: new THREE.Vector3() }, uCut: { value: new THREE.Vector3() } },
      vertexShader: 'attribute float aK; varying float vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uDisc, uCut; varying float vK; void main() { gl_FragColor = vec4(mix(uDisc, uCut, step(0.5, vK)), 1.0); }',
    });
    const ticks = new THREE.InstancedMesh(tickGeo, tickMat, n); ticks.frustumCulled = false; ticks.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(ticks);
    let phase = 0, set = null, amt = 1;
    return {
      scene, camera,
      update(f) {
        phase = (((phase + f.dt * (0.011 + f.speed * 0.000032)) % 1) + 1) % 1; // on its own: one lap in a minute and a half; the scroll gears it up, or back
        // the view sways a little on its own and swings a few degrees over the length of the page
        const ya = lerp(-0.2, 0.2, f.s) + 0.03 * Math.sin(f.T * 0.21), xa = lerp(0.1, -0.1, f.s) + 0.02 * Math.cos(f.T * 0.17);
        camera.position.set(10 * Math.sin(ya), 10 * Math.sin(xa), 10 * Math.cos(ya)); camera.lookAt(0, 0, -1.5);
        for (let i = 0; i < n; i++) {
          const uu = (i / n + phase) % 1;
          at(uu, tmp); at(uu + 0.003, tmp2); tmp2.sub(tmp).normalize();
          eul.set(0.1 * Math.sin(f.T * 0.8 + i * 1.7), -0.45 * tmp2.z * Math.sign(tmp2.x || 1), 0.16 * tmp2.y * Math.sign(tmp2.x || 1)); quat2.setFromEuler(eul); quat.copy(camera.quaternion).multiply(quat2);
          mtx.compose(tmp, quat, scl.set(ts, ts, ts)); tiles.mesh.setMatrixAt(i, mtx);
          // ticked from the middle gate until the tile is far behind the page
          const on = uu > tickU && uu < endU ? smooth(tickU, tickU + 0.012, uu) * (1 - smooth(endU - 0.03, endU, uu)) : 0;
          const s = on * (1 + 0.5 * (1 - smooth(tickU, tickU + 0.03, uu))); // it lands a little large, then settles
          tmp2.set(0.41 * ts, 0.41 * ts, 0.1).applyQuaternion(quat).add(tmp);
          mtx.compose(tmp2, quat, scl.set(Math.max(s, 0.0001), Math.max(s, 0.0001), 1)); ticks.setMatrixAt(i, mtx);
        }
        tiles.mesh.instanceMatrix.needsUpdate = true; ticks.instanceMatrix.needsUpdate = true;
        // a gate warms up while a tile goes through it
        if (set) gateU.forEach((gu, i) => {
          const d = (((gu - phase) * n) % 1 + 1) % 1, near = Math.min(d, 1 - d);
          setCol(col, fade(set, amt, LoopColor.mix(set.tone, set.warm, smooth(0.2, 0.02, near)))); gates.setColorAt(i, col);
        });
        if (gates.instanceColor) gates.instanceColor.needsUpdate = true;
      },
      paint(s, a) {
        a *= soft; set = s; amt = a;
        setCol(fog.color, s.ground); setCol(pipeMat.color, fade(s, a * 0.8));
        tiles.tintAll(fade(s, a)); v3(tiles.mat.uniforms.uInk, s.ground); v3(tiles.mat.uniforms.uFogCol, s.ground); tiles.mat.uniforms.uFog.value.set(fog.near, fog.far);
        v3(tickMat.uniforms.uDisc, fade(s, a, s.warm)); v3(tickMat.uniforms.uCut, s.ground);
      },
    };
  }

  // ===== Tunnel: gates in a row to the vanishing point, tiles and shards flying past; it never ends =====
  function buildTunnel() {
    const phone = W < 700, soft = phone ? 0.6 : 1, NG = phone ? 12 : 18, GAP = 2.5, L = NG * GAP, NT = phone ? 12 : state.tier === 'high' ? 30 : 20, NS = phone ? 24 : state.tier === 'high' ? 70 : 40;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(phone ? 58 : 40, W / H, 0.1, 80);
    const basic = () => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const nSq = Math.ceil(NG * 0.62), nHex = NG - nSq;
    const sq = new THREE.InstancedMesh(gateFrame(4, 3.3, phone ? 3.27 : 3.25, Math.PI / 4, 0.06), basic(), nSq), hex = new THREE.InstancedMesh(gateFrame(6, 3.0, phone ? 2.972 : 2.955, 0, 0.06), basic(), nHex);
    const shards = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), basic(), NS);
    for (const m of [sq, hex, shards]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); }
    const R = rnd(31);
    const tl = Array.from({ length: NT }, () => ({ ang: R() * TAU, rad: 1.7 + R() * 1.5, z: R() * L, k: R() }));
    const sh = Array.from({ length: NS }, () => ({ ang: R() * TAU, rad: 2.5 + R() * 1.4, z: R() * L, sx: 0.05 + R() * 0.3, sy: 0.04 + R() * 0.14, sz: 0.1 + R() * 0.6, k: R() }));
    const tiles = makeTileSet(renderer, NT); for (let i = 0; i < NT; i++) tiles.setMark(i, i * 11 + 9); scene.add(tiles.mesh);
    let travel = 0, set = null, amt = 1;
    const mod = (v) => ((v % L) + L) % L;
    // how strongly a piece shows at a distance: nothing right at the camera, full a little ahead, gone toward the far end
    const show = (d) => smooth(0.8, 5, d) * (1 - smooth(L * 0.3, L * 0.96, d));
    // the tunnel bends a little, and the bend wanders, so the far end drifts off the middle
    const bendX = (d, t) => Math.sin(d * 0.085 + t * 0.11) * d * 0.05, bendY = (d, t) => Math.cos(d * 0.07 + t * 0.09) * d * 0.035;
    return {
      scene, camera,
      update(f) { travel += f.dt * (1.15 + f.speed * 0.0045); }, // a slow dive on its own; the scroll speeds it (or backs it out)
      // every piece gets its place and its colour here, after paint has said which ground it is drawn on
      place(f) {
        const gate = (mesh, k, i) => {
          const d = mod(i * GAP - travel) + 0.3;
          eul.set(0, 0, i * 0.12 + f.T * 0.02 * (i % 2 ? 1 : -1)); quat.setFromEuler(eul);
          mtx.compose(tmp.set(bendX(d, f.T), bendY(d, f.T), -d), quat, scl.set(1, 1, 1)); mesh.setMatrixAt(k, mtx);
          setCol(col, fade(set, amt * show(d))); mesh.setColorAt(k, col);
        };
        for (let i = 0; i < nSq; i++) gate(sq, i, i);
        for (let i = 0; i < nHex; i++) gate(hex, i, nSq + i);
        for (let i = 0; i < NS; i++) {
          const b = sh[i], d = mod(b.z - travel) + 0.3;
          eul.set(0, 0, b.ang); quat.setFromEuler(eul);
          mtx.compose(tmp.set(Math.cos(b.ang) * b.rad + bendX(d, f.T), Math.sin(b.ang) * b.rad + bendY(d, f.T), -d), quat, scl.set(b.sx, b.sy, b.sz)); shards.setMatrixAt(i, mtx);
          setCol(col, fade(set, amt * show(d) * (0.45 + 0.4 * b.k))); shards.setColorAt(i, col);
        }
        for (let i = 0; i < NT; i++) {
          const b = tl[i], d = mod(b.z - travel) + 0.3;
          eul.set(Math.sin(f.T * 0.6 + b.k * 20) * 0.2, Math.cos(f.T * 0.5 + b.k * 31) * 0.28, (b.k - 0.5) * 0.5); quat.setFromEuler(eul);
          mtx.compose(tmp.set(Math.cos(b.ang) * b.rad + bendX(d, f.T), Math.sin(b.ang) * b.rad + bendY(d, f.T), -d), quat, scl.set(0.6, 0.6, 0.6)); tiles.mesh.setMatrixAt(i, mtx);
          tiles.setTint(i, fade(set, amt * show(d)));
        }
        tiles.flush();
        for (const m of [sq, hex, shards]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      },
      paint(s, a) { set = s; amt = a * soft; v3(tiles.mat.uniforms.uInk, s.ground); },
    };
  }

  // ===== Planet: a wire globe that turns slowly, tiles going round it on rings; the scroll moves the camera =====
  function buildPlanet() {
    const phone = W < 700, RG = phone ? 1.25 : 1.5, soft = phone ? 0.7 : 1;
    const rings = (phone ? [[2.0, 6, 0.5, 0.2], [2.75, 8, -0.35, 1.3]] : [[2.3, state.tier === 'high' ? 8 : 6, 0.42, 0.2], [3.05, state.tier === 'high' ? 10 : 7, -0.3, 1.3], [3.85, state.tier === 'high' ? 12 : 8, 0.16, 2.6]])
      .map(([r, n, tilt, turn], i) => ({ r, n, w: (i % 2 ? -1 : 1) * (0.085 - i * 0.02), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, tilt * 0.6)) }));
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 60);
    const fog = new THREE.Fog(0xffffff, 8, 16.5); scene.fog = fog;
    const globeMat = new THREE.MeshBasicMaterial({ toneMapped: false }), ringMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    // the globe: twelve half-way lines from pole to pole and seven level ones, as thin tubes, joined into one piece
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push([new THREE.TorusGeometry(RG, 0.013, 4, 72), new THREE.Matrix4().makeRotationY((i / 6) * Math.PI)]);
    for (let i = -3; i <= 3; i++) { const la = (i / 4) * (Math.PI / 2); parts.push([new THREE.TorusGeometry(RG * Math.cos(la), 0.013, 4, 72), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, RG * Math.sin(la), 0)]); }
    const globe = new THREE.Mesh(joinParts(parts), globeMat); globe.rotation.z = 0.41; scene.add(globe);
    scene.add(new THREE.Mesh(joinParts(rings.map((g) => [new THREE.TorusGeometry(g.r, 0.008, 4, 120), new THREE.Matrix4().makeRotationFromQuaternion(g.q)])), ringMat));
    // where the globe stands in each part of the page: x and y from -1 to 1 on the screen, and how large (1 = as built)
    const PLACE = W >= 900 && W / H > 1.05
      ? { hello: [0, -0.05, 1], about: [-0.46, -0.06, 1], areas: [0.1, 0, 1.1], experience: [0.56, 0.4, 0.8], projects: [0, 0, 1], skills: [0.5, 0.46, 0.8], run: [0.5, 0.46, 0.8], contact: [0.44, -0.5, 0.82] }
      : { hello: [0, 0, 0.9], about: [0, 0, 0.9], areas: [0, 0, 0.9], experience: [0, 0, 0.9], projects: [0, 0, 0.9], skills: [0, 0, 0.9], run: [0, 0, 0.9], contact: [0, -0.3, 0.9] };
    const total = rings.reduce((a, g) => a + g.n, 0), tiles = makeTileSet(renderer, total);
    for (let i = 0; i < total; i++) tiles.setMark(i, i * 11 + 2);
    scene.add(tiles.mesh);
    return {
      scene, camera,
      update(f) {
        // each part of the page sees the globe from its own side: the camera goes round it, and over and under it, with the scroll
        const az = f.s * TAU * 0.85 + 0.5 + f.T * 0.012, el = 0.5 * Math.cos(f.s * TAU * 1.25) + 0.05 * Math.sin(f.T * 0.2);
        // and it stands where that part of the page has room: beside the About text, beside the Experience heading, under the contact form
        const at = placeAt(f.rm ? 0 : f.y, PLACE), d = 10 / at[2];
        camera.position.set(d * Math.sin(az) * Math.cos(el), d * Math.sin(el), d * Math.cos(az) * Math.cos(el)); camera.lookAt(0, 0, 0);
        camera.setViewOffset(W, H, (-at[0] * W) / 2, (at[1] * H) / 2, W, H);
        globe.rotation.y = f.T * 0.07;
        let k = 0;
        for (const g of rings) for (let i = 0; i < g.n; i++, k++) {
          const a = (i / g.n) * TAU + f.T * g.w;
          tmp.set(Math.cos(a) * g.r, Math.sin(a) * g.r, 0).applyQuaternion(g.q);
          mtx.compose(tmp, camera.quaternion, scl.set(0.56, 0.56, 0.56)); tiles.mesh.setMatrixAt(k, mtx);
        }
        tiles.mesh.instanceMatrix.needsUpdate = true;
      },
      paint(s, a) {
        a *= soft;
        setCol(fog.color, s.ground); setCol(globeMat.color, fade(s, a * 0.9)); setCol(ringMat.color, fade(s, a * 0.6));
        tiles.tintAll(fade(s, a)); v3(tiles.mat.uniforms.uInk, s.ground); v3(tiles.mat.uniforms.uFogCol, s.ground); tiles.mat.uniforms.uFog.value.set(fog.near, fog.far);
      },
    };
  }

  const BUILD = { swarm: buildSwarm, pipeline: buildPipeline, tunnel: buildTunnel, planet: buildPlanet };
  let frameInfo = null;

  let painting = false, withCompanion = false;
  function rebuild() {
    if (built) { disposeTree(built.scene); built = null; }
    W = innerWidth; H = innerHeight;
    const on = LOOPS.includes(state.loop) && state.tier !== 'still';
    // the canvas paints the page's grounds while a loop is on, and also for the companion alone (it stands on the ground)
    withCompanion = typeof companionFits === 'function' && companionFits(state);
    painting = on || withCompanion;
    root.classList.toggle('loop-on', painting); root.classList.toggle('companion-on', withCompanion); root.dataset.loop = state.loop;
    Theme3D.clear('loop'); // DARK MODE
    if (!painting) return;
    sets = tones(); stale = true;
    // DARK MODE: on a flip the tones are worked out again (same rule, the new tokens) and written into the same sets,
    // which every loop reads each frame. Nothing is built.
    Theme3D.follow('loop', () => flatTones(tones()), (v) => SET_PARTS.forEach(([a, b], i) => { for (let j = 0; j < 3; j++) sets[a][b][j] = v[i * 3 + j]; }), flatTones(sets));
    if (on) built = BUILD[state.loop]();
  }
  new ResizeObserver(() => { stale = true; }).observe(document.body);
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; });

  return {
    rebuild,
    get on() { return !!built; },
    get sized() { return W + 'x' + H; },
    get page() { return page; },
    // the strongest colours the loop can show, for checking the contrast
    get tones() { return sets; },
    // once a frame, before anything is drawn. Returns what the stage needs to lay the loop under the page:
    //   light, dark: how strongly it shows on each ground (0 to 1)
    //   split: the row where the dark ground starts (0 = the whole window is dark, H = none of it)
    //   stage: the row where the run's own page starts (it masks itself; nothing dark may show above it)
    //   foot: the row where the footer starts (the dark scene must not show through it)
    begin(dt, p) {
      if (!painting) return null;
      if (W !== innerWidth || H !== innerHeight) rebuild(); // the track and the counts depend on the window
      if (!painting) return null;
      if (stale) measure();
      const y = scrollY, rm = state.motion === 'reduced';
      if (rm || hidden) dt = 0; // reduced motion: one still frame. A hidden tab: nothing moves.
      if (dt > 0) {
        speed += ((y - lastY) / dt - speed) * Math.min(1, dt * 9); // px a second, with its sign
        energy = Math.min(1, Math.abs(speed) / 2600);
        T += dt * (1 + 4 * energy); // it always moves; scrolling makes it move faster
      } else speed = energy = 0;
      lastY = y;
      frameInfo = { T, dt, y, speed, energy, rm, s: rm ? 0.3 : clamp01(y / page.max) };
      if (built) built.update(frameInfo);
      const runTop = page.run - y, gx = root.dataset.glass === 'on' ? GLASS.extra : 0; // with the glass break on, the avatar lands later
      // before the run the loop steps back: it is gone by the time the laptop's page comes up, and returns as the avatar lands
      return rm
        ? { companion: withCompanion, light: 1, dark: p >= 0.99 ? 1 : 0, split: Math.max(0, Math.min(H, runTop)), stage: Math.max(0, Math.min(H, runTop)), foot: Math.max(0, Math.min(H, page.foot - y)) }
        : { companion: withCompanion, light: smooth(H * 1.02, H * 1.55, runTop), dark: smooth(0.9 + gx, 0.99 + gx, p), split: p >= 0.1 ? 0 : H, stage: Math.max(0, Math.min(H, runTop)), foot: Math.max(0, Math.min(H, page.foot - y)) };
    },
    // draws it over the whole window; the caller has cleared the ground and set the rows to draw into
    draw(name, amt) {
      if (!built) return;
      const set = sets[name];
      built.paint(set, amt, name);
      if (built.place) built.place(frameInfo);
      renderer.setViewport(0, 0, W, H);
      built.camera.aspect = W / H; built.camera.updateProjectionMatrix();
      renderer.render(built.scene, built.camera);
    },
    ground(name) { return sets[name].ground; },
  };
}
