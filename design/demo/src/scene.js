// ---------- 3D: stand-in avatar, job tokens, the run (tunnel), all drawn with three.js ----------
// Expects THREE in scope. Everything here is made in code: no model files, no textures.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

let _ramp = null;
function toonRamp() {
  if (_ramp) return _ramp;
  _ramp = new THREE.DataTexture(new Uint8Array([70, 150, 215, 255]), 4, 1, THREE.RedFormat);
  _ramp.minFilter = THREE.NearestFilter; _ramp.magFilter = THREE.NearestFilter; _ramp.needsUpdate = true;
  return _ramp;
}

function matFactory(finish) {
  const lo = finish === 'blocky';
  return (color, o = {}) => {
    let m;
    if (finish === 'toon') m = new THREE.MeshToonMaterial({ color, gradientMap: toonRamp() });
    else m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.82, metalness: o.metal ?? 0, flatShading: lo });
    if (o.opacity != null) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
    return m;
  };
}

// ---------- the stand-in avatar (simple shapes; the real one comes from the photo at Stop 2) ----------
function buildAvatar(finish) {
  const lo = finish === 'blocky';
  const seg = lo ? 7 : 28, cap = lo ? 2 : 8;
  const M = matFactory(finish);
  const C = { blazer: 0xb6cbca, lapel: 0x9db5b3, shirt: 0xf6f6f1, skin: 0xc8916f, hair: 0x1b1412, trouser: 0x222a2a, shoe: 0x101212, metal: 0xc9ccd1, lip: 0x8c4b3d, eye: 0x1a1210 };
  const m = {
    blazer: M(C.blazer), lapel: M(C.lapel), shirt: M(C.shirt, { rough: 0.9 }), skin: M(C.skin, { rough: 0.7 }), hair: M(C.hair, { rough: 0.55 }),
    trouser: M(C.trouser), shoe: M(C.shoe, { rough: 0.5 }), metal: M(C.metal, { rough: 0.3, metal: 0.7 }), eye: M(C.eye, { rough: 0.4 }), lip: M(C.lip), lens: M(0xffffff, { rough: 0.1, opacity: 0.16 }),
  };
  const mk = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); return o; };
  const grp = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

  const root = new THREE.Group();
  const body = grp(); root.add(body);

  // torso: blazer, shirt, lapels, pin
  const torso = grp(); body.add(torso);
  const chest = mk(new THREE.CapsuleGeometry(0.235, 0.44, cap, seg), m.blazer, 0, 0.2, 0); chest.scale.set(1.2, 1, 0.74); torso.add(chest);
  const v = new THREE.Shape(); v.moveTo(-0.135, 0.2); v.lineTo(0.135, 0.2); v.lineTo(0, -0.2); v.closePath();
  const shirt = mk(new THREE.ShapeGeometry(v), m.shirt, 0, 0.42, 0.186); shirt.rotation.x = -0.2; torso.add(shirt);
  for (const s of [-1, 1]) {
    const lap = mk(new THREE.BoxGeometry(0.07, 0.46, 0.014), m.lapel, s * 0.105, 0.42, 0.19); lap.rotation.set(-0.2, 0, -s * 0.33); torso.add(lap);
  }
  torso.add(mk(new THREE.SphereGeometry(0.02, 10, 8), m.metal, 0.17, 0.5, 0.16));
  torso.add(mk(new THREE.SphereGeometry(0.017, 10, 8), m.trouser, 0, 0.1, 0.176));
  torso.add(mk(new THREE.CylinderGeometry(0.105, 0.125, 0.17, seg), m.shirt, 0, 0.67, 0));
  const collar = mk(new THREE.TorusGeometry(0.108, 0.034, lo ? 5 : 10, seg), m.shirt, 0, 0.725, 0); collar.rotation.x = Math.PI / 2; torso.add(collar);

  // head
  const head = grp(0, 0.76, 0); body.add(head);
  const skull = mk(new THREE.SphereGeometry(0.25, seg, Math.max(6, seg / 2)), m.skin, 0, 0.25, 0); skull.scale.set(0.94, 1.06, 0.97); head.add(skull);
  for (const s of [-1, 1]) head.add(mk(new THREE.SphereGeometry(0.05, 12, 8), m.skin, s * 0.232, 0.22, 0));
  const capHair = mk(new THREE.SphereGeometry(0.262, seg, Math.max(6, seg / 2), 0, Math.PI * 2, 0, Math.PI * 0.5), m.hair, 0, 0.262, -0.02); capHair.rotation.x = -0.52; capHair.scale.set(0.97, 1.04, 1.03); head.add(capHair);
  // swept-up front: one wide roll along the hairline, a volume on top, short sides
  const tufts = [[0, 0.482, 0.135, 2.0, 0.82, 0.95, -0.5], [0, 0.505, 0.0, 2.05, 0.72, 2.1, -0.12]];
  for (const t of tufts) { const q = mk(new THREE.SphereGeometry(0.1, seg, Math.max(6, seg / 2)), m.hair, t[0], t[1], t[2]); q.scale.set(t[3], t[4], t[5]); q.rotation.x = t[6]; head.add(q); }
  for (const s of [-1, 1]) { const side = mk(new THREE.SphereGeometry(0.1, seg, Math.max(6, seg / 2)), m.hair, s * 0.205, 0.38, -0.04); side.scale.set(0.42, 0.95, 1.45); head.add(side); }
  const eyes = []; // COMPANION: kept so the avatar can blink
  for (const s of [-1, 1]) {
    eyes.push(mk(new THREE.SphereGeometry(0.021, 12, 8), m.eye, s * 0.088, 0.252, 0.226)); head.add(eyes[eyes.length - 1]);
    const brow = mk(new THREE.BoxGeometry(0.075, 0.016, 0.012), m.hair, s * 0.09, 0.318, 0.228); brow.rotation.z = -s * 0.1; head.add(brow);
  }
  head.add(mk(new THREE.SphereGeometry(0.03, 12, 8), m.skin, 0, 0.19, 0.245));
  const smile = mk(new THREE.TorusGeometry(0.05, 0.008, 6, 14, Math.PI), m.lip, 0, 0.128, 0.222); smile.rotation.z = Math.PI; head.add(smile);
  // glasses: built separately from the body, as the plan says the real ones will be
  const glasses = grp(0, 0.25, 0.248); head.add(glasses);
  for (const s of [-1, 1]) {
    const rim = mk(new THREE.TorusGeometry(0.07, 0.0075, 8, lo ? 8 : 30), m.metal, s * 0.092, 0, 0); rim.scale.set(1, 0.86, 1); glasses.add(rim);
    const lens = mk(new THREE.CircleGeometry(0.066, lo ? 8 : 26), m.lens, s * 0.092, 0, 0.001); lens.scale.set(1, 0.86, 1); glasses.add(lens);
    glasses.add(mk(new THREE.BoxGeometry(0.008, 0.008, 0.22), m.metal, s * 0.166, 0.012, -0.11));
  }
  glasses.add(mk(new THREE.BoxGeometry(0.05, 0.008, 0.008), m.metal, 0, 0.022, 0));

  // arms
  const arm = (s) => {
    const sh = grp(s * 0.325, 0.55, 0); torso.add(sh);
    sh.add(mk(new THREE.CapsuleGeometry(0.08, 0.25, cap, seg), m.blazer, 0, -0.16, 0));
    const el = grp(0, -0.34, 0); sh.add(el);
    el.add(mk(new THREE.CapsuleGeometry(0.072, 0.23, cap, seg), m.blazer, 0, -0.14, 0));
    el.add(mk(new THREE.SphereGeometry(0.076, seg, Math.max(6, seg / 2)), m.skin, 0, -0.33, 0));
    return [sh, el];
  };
  const [aR, eR] = arm(-1), [aL, eL] = arm(1);
  // legs
  const leg = (s) => {
    const hip = grp(s * 0.125, -0.18, 0); body.add(hip);
    hip.add(mk(new THREE.CapsuleGeometry(0.1, 0.5, cap, seg), m.trouser, 0, -0.34, 0));
    const shoe = mk(new THREE.SphereGeometry(0.11, seg, Math.max(6, seg / 2)), m.shoe, 0, -0.72, 0.06); shoe.scale.set(1, 0.6, 1.7); hip.add(shoe);
    return hip;
  };
  const lR = leg(-1), lL = leg(1);

  const POSES = {
    idle: { aR: [0, 0, -0.1], eR: [0, 0, -0.08], aL: [0, 0, 0.1], eL: [0, 0, 0.08], lR: [0, 0, 0], lL: [0, 0, 0] },
    desk: { aR: [-0.95, 0, -0.12], eR: [-0.75, 0, 0.28], aL: [-0.95, 0, 0.12], eL: [-0.75, 0, -0.28], lR: [0, 0, 0], lL: [0, 0, 0] },
    float: { aR: [0, 0, -1.2], eR: [0, 0, -0.32], aL: [0, 0, 1.2], eL: [0, 0, 0.32], lR: [0.16, 0, -0.15], lL: [-0.22, 0, 0.15] },
    wave: { aR: [0, 0, -2.5], eR: [0, 0, -0.6], aL: [0, 0, 0.1], eL: [0, 0, 0.08], lR: [0, 0, 0], lL: [0, 0, 0] },
    cheer: { aR: [0, 0, -2.75], eR: [0, 0, -0.15], aL: [0, 0, 2.75], eL: [0, 0, 0.15], lR: [0, 0, -0.05], lL: [0, 0, 0.05] },
    // COMPANION (demo, 5 Dec): three more, used only by the small avatar in the margin
    walk: { aR: [0, 0, -0.12], eR: [-0.4, 0, -0.05], aL: [0, 0, 0.12], eL: [-0.4, 0, 0.05], lR: [0, 0, 0], lL: [0, 0, 0] },
    point: { aR: [0, 0, -0.1], eR: [0, 0, -0.08], aL: [0, 0, 1.42], eL: [0, 0, 0.14], lR: [0, 0, 0], lL: [0, 0, 0] },
    juggle: { aR: [-1.3, 0, -0.08], eR: [-1.2, 0, 0], aL: [-1.3, 0, 0.08], eL: [-1.2, 0, 0], lR: [0, 0, -0.04], lL: [0, 0, 0.04] },
    // GLASS LOOK (demo, 6 Dec): the dive at the glass: both palms ahead (toward the camera), legs trailing
    dive: { aR: [-1.95, 0, -0.16], eR: [-0.12, 0, 0.05], aL: [-1.95, 0, 0.16], eL: [-0.12, 0, -0.05], lR: [0.5, 0, -0.08], lL: [0.22, 0, 0.08] },
  };
  const joints = { aR, eR, aL, eL, lR, lL };
  const look = { x: 0, y: 0 };

  return {
    root, body, head,
    // weights: {idle, desk, float, wave, cheer}; t: seconds; lookAt: -1..1 on both axes
    // ex (COMPANION): { step: where the walk is in its stride, blink: 0 to 1 }
    pose(w, t, lx = 0, ly = 0, ex = null) {
      if (w.fall) { w = { ...w, float: (w.float || 0) + w.fall }; delete w.fall; } // the stand-in has no falling movement
      let sum = 0; for (const k in w) sum += w[k];
      for (const j in joints) {
        let x = 0, y = 0, z = 0;
        for (const k in w) { if (!w[k]) continue; const a = POSES[k][j]; x += a[0] * w[k]; y += a[1] * w[k]; z += a[2] * w[k]; }
        if (sum > 0) { x /= sum; y /= sum; z /= sum; }
        joints[j].rotation.set(x, y, z);
      }
      const wv = (w.wave || 0) / (sum || 1), fl = (w.float || 0) / (sum || 1), dk = (w.desk || 0) / (sum || 1), ch = (w.cheer || 0) / (sum || 1);
      eR.rotation.z += wv * 0.45 * Math.sin(t * 7);
      aR.rotation.z += fl * 0.1 * Math.sin(t * 1.3); aL.rotation.z -= fl * 0.1 * Math.sin(t * 1.3 + 0.6);
      lR.rotation.x += fl * 0.12 * Math.sin(t * 1.1); lL.rotation.x -= fl * 0.12 * Math.sin(t * 1.1);
      eR.rotation.x += dk * 0.09 * Math.sin(t * 9); eL.rotation.x += dk * 0.09 * Math.sin(t * 9 + 1.7);
      aR.rotation.z += ch * 0.12 * Math.sin(t * 9); aL.rotation.z -= ch * 0.12 * Math.sin(t * 9);
      // COMPANION: the walk swings arms and legs by its stride (it only moves on when the page is scrolled), the
      // juggle tosses with one forearm after the other, and the eyes can blink
      const wk = (w.walk || 0) / (sum || 1), jg = (w.juggle || 0) / (sum || 1);
      if (wk) { const ph = ex && ex.step != null ? ex.step : t * 6, sw = Math.sin(ph); aR.rotation.x += wk * 0.6 * sw; aL.rotation.x -= wk * 0.6 * sw; lR.rotation.x -= wk * 0.55 * sw; lL.rotation.x += wk * 0.55 * sw; }
      body.position.y = wk ? wk * 0.035 * Math.abs(Math.cos(ex && ex.step != null ? ex.step : t * 6)) : 0;
      if (jg) { const sw = Math.sin(t * 5); eR.rotation.x += jg * 0.3 * sw; eL.rotation.x -= jg * 0.3 * sw; }
      const shut = ex && ex.blink ? ex.blink : 0; for (const e of eyes) e.scale.y = 1 - 0.88 * shut;
      torso.scale.y = 1 + 0.012 * Math.sin(t * 1.6);
      head.position.y = 0.76 + 0.006 * Math.sin(t * 1.6);
      look.x += (lx - look.x) * 0.09; look.y += (ly - look.y) * 0.09;
      head.rotation.set(-look.y * 0.3 + dk * 0.22, look.x * 0.55, 0);
      torso.rotation.y = look.x * 0.12;
    },
  };
}

// ---------- job tokens: small objects from the work (mail, key, statement, ticket, tick) ----------
function buildToken(kind, pal, finish) {
  const M = matFactory(finish);
  const g = new THREE.Group();
  const mk = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); g.add(o); return o; };
  if (kind === 'mail') {
    mk(new THREE.BoxGeometry(0.58, 0.4, 0.07), M(pal.paper));
    const f = new THREE.Shape(); f.moveTo(-0.29, 0.2); f.lineTo(0.29, 0.2); f.lineTo(0, -0.03); f.closePath();
    mk(new THREE.ShapeGeometry(f), M(pal.field), 0, 0, 0.037);
    mk(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), M(pal.accent), 0, -0.02, 0.045).rotation.x = Math.PI / 2;
  } else if (kind === 'key') {
    const k = M(pal.accent, { rough: 0.35, metal: 0.5 });
    mk(new THREE.TorusGeometry(0.13, 0.045, 10, 22), k, -0.2, 0, 0);
    mk(new THREE.BoxGeometry(0.42, 0.07, 0.07), k, 0.12, 0, 0);
    mk(new THREE.BoxGeometry(0.06, 0.12, 0.07), k, 0.22, -0.08, 0);
    mk(new THREE.BoxGeometry(0.06, 0.09, 0.07), k, 0.31, -0.065, 0);
  } else if (kind === 'sheet') {
    mk(new THREE.BoxGeometry(0.44, 0.56, 0.05), M(pal.paper));
    const ink = M(pal.ink), fld = M(pal.field), ac = M(pal.accent);
    mk(new THREE.BoxGeometry(0.2, 0.04, 0.01), ink, -0.08, 0.2, 0.03);
    [0.1, 0.02, -0.06].forEach((y, i) => mk(new THREE.BoxGeometry([0.32, 0.28, 0.32][i], 0.028, 0.01), fld, [0, -0.02, 0][i], y, 0.03));
    mk(new THREE.BoxGeometry(0.14, 0.06, 0.012), ac, 0.09, -0.19, 0.03);
  } else if (kind === 'ticket') {
    mk(new THREE.BoxGeometry(0.62, 0.3, 0.06), M(pal.field));
    mk(new THREE.BoxGeometry(0.03, 0.3, 0.064), M(pal.ink), 0.14, 0, 0);
    mk(new THREE.CylinderGeometry(0.06, 0.06, 0.066, 16), M(pal.accent), -0.14, 0, 0).rotation.x = Math.PI / 2;
  } else if (kind === 'db') {
    const d = M(pal.field), band = M(pal.accent);
    [-0.17, 0, 0.17].forEach((y, i) => mk(new THREE.CylinderGeometry(0.22, 0.22, 0.13, 28), i === 1 ? band : d, 0, y, 0));
  } else if (kind === 'graph') {
    const nd = M(pal.accent), ln = M(pal.paper);
    const pts = [[-0.24, -0.14], [0.02, 0.2], [0.26, -0.1], [0.0, -0.22]];
    pts.forEach((p, i) => mk(new THREE.SphereGeometry(i === 1 ? 0.1 : 0.075, 18, 12), nd, p[0], p[1], 0));
    [[0, 1], [1, 2], [0, 3], [3, 2]].forEach(([i, j]) => {
      const a = pts[i], b = pts[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bar = mk(new THREE.BoxGeometry(len, 0.028, 0.028), ln, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0); bar.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    });
  } else {
    mk(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 30), M(pal.ink), 0, 0, 0).rotation.x = Math.PI / 2;
    const a = M(pal.accent);
    const s1 = mk(new THREE.BoxGeometry(0.07, 0.3, 0.03), a, 0.05, 0.01, 0.055); s1.rotation.z = -0.62;
    const s2 = mk(new THREE.BoxGeometry(0.07, 0.15, 0.03), a, -0.095, -0.05, 0.055); s2.rotation.z = 0.75;
  }
  return g;
}
const TOKEN_KINDS = ['graph', 'db', 'key', 'sheet', 'mail', 'tick', 'ticket'];
// tokens mostly face the camera so they stay readable; energy adds wobble
function wobble(g, t, i, energy = 0) {
  const e = 0.34 + Math.min(1.2, energy);
  g.rotation.set(Math.sin(t * 0.7 + i * 1.9) * e, Math.sin(t * 0.55 + i * 2.7) * e * 1.25, Math.sin(t * 0.4 + i) * 0.3 + (i % 3 - 1) * 0.35);
}

function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => mm.dispose());
  });
}

// ---------- the stage: one renderer, two scenes, drawn into page rectangles ----------
function createStage(canvas, state) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const tmp = new THREE.Vector3(), mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), scl = new THREE.Vector3(), col = new THREE.Color();
  let W = 1, H = 1, hero = null, dark = null, pal = null;

  function palette() {
    // DARK MODE: the 3D's own colours come from tokens too (dark3d.js): paper, the mint and the ink of the objects, the rim light
    return Theme3D.palette({
      ground: cssVar('--ground'), ink: cssVar('--ink'), field: cssVar('--field'), accent: cssVar('--accent'),
      dark: cssVar('--dark'), window: cssVar('--window'), onDark: cssVar('--on-dark'),
      paper: state.look === 'night' ? '#e9efec' : '#fbfbf8',
    }, state.look);
  }
  // which: 'hero' or 'run'. DARK MODE: the three lights follow the theme in place (dark3d.js, DARK3D.rig)
  function lights(scene, p, rimColor, which) {
    const hemi = new THREE.HemisphereLight(0xffffff, new THREE.Color(p.dark), 1.15); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(3, 4.5, 6); scene.add(key);
    const rim = new THREE.DirectionalLight(new THREE.Color(rimColor), 1.6); rim.position.set(-4, 2, -3); scene.add(rim);
    Theme3D.rig(which, hemi, key, rim);
    return rim;
  }

  function buildHero() {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 2, 0.1, 60);
    lights(scene, pal, pal.rim, 'hero'); // DARK MODE: pal.rim is the accent in light
    const av = makeAvatar(state.finish, state.avatar); scene.add(av.root);
    const n = state.tier === 'high' ? 10 : 6;
    const tokens = [];
    const R = rnd(7);
    for (let i = 0; i < n; i++) {
      const g = buildToken(TOKEN_KINDS[i % TOKEN_KINDS.length], pal, state.finish);
      scene.add(g);
      tokens.push({ g, home: new THREE.Vector3(), p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9), r: 0.46, a: R(), b: R(), c: R(), side: i % 2 ? 1 : -1 });
      g.scale.setScalar(1.18);
    }
    let lastAspect = 0;
    function layout(aspect) {
      if (Math.abs(aspect - lastAspect) < 0.02) return; lastAspect = aspect;
      const narrow = aspect < 1.15;
      const visH = narrow ? 4.3 : 3.15;
      const dist = (visH / 2) / Math.tan((32 * Math.PI / 180) / 2);
      camera.position.set(0, 0.2, dist); camera.lookAt(0, 0.2, 0);
      const halfW = (visH * aspect) / 2;
      for (const t of tokens) {
        if (narrow) t.home.set(t.side * lerp(0.55, Math.max(0.7, halfW - 0.3), t.a), lerp(-1.75, 1.95, t.b), lerp(-0.8, 0.5, t.c));
        else t.home.set(t.side * lerp(1.0, Math.max(1.3, halfW - 0.45), t.a), lerp(-1.05, 1.25, t.b), lerp(-0.9, 0.6, t.c));
        if (t.p.lengthSq() === 0) t.p.copy(t.home);
      }
    }
    const ptr = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    function update(t, dt, rect) {
      layout(rect.w / rect.h);
      const px = state.pointer.x, py = state.pointer.y;
      const inside = px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h && !state.frozen;
      ndc.set(((px - rect.x) / rect.w) * 2 - 1, -(((py - rect.y) / rect.h) * 2 - 1));
      if (inside) { ray.setFromCamera(ndc, camera); const k = -ray.ray.origin.z / ray.ray.direction.z; ptr.copy(ray.ray.origin).addScaledVector(ray.ray.direction, k); }
      av.pose({ idle: 1 }, t, inside ? ndc.x : Math.sin(t * 0.4) * 0.25, inside ? ndc.y : 0);
      const step = Math.min(dt, 0.033);
      for (let i = 0; i < tokens.length; i++) {
        const a = tokens[i];
        tmp.copy(a.home).sub(a.p).multiplyScalar(1.5);
        tmp.y += Math.sin(t * 0.7 + i * 1.7) * 0.12; tmp.x += Math.cos(t * 0.5 + i) * 0.08;
        if (inside) {
          const dx = a.p.x - ptr.x, dy = a.p.y - ptr.y, d = Math.hypot(dx, dy) || 0.001;
          if (d < 1.25) { const f = (1.25 - d) * 11; tmp.x += (dx / d) * f; tmp.y += (dy / d) * f; }
          else { tmp.x -= dx * 0.16; tmp.y -= dy * 0.16; }
        }
        for (let j = 0; j < tokens.length; j++) {
          if (j === i) continue; const b = tokens[j];
          const dx = a.p.x - b.p.x, dy = a.p.y - b.p.y, dz = a.p.z - b.p.z, d = Math.hypot(dx, dy, dz) || 0.001, min = a.r + b.r + 0.06;
          if (d < min) { const f = (min - d) * 16; tmp.x += (dx / d) * f; tmp.y += (dy / d) * f; tmp.z += (dz / d) * f; }
        }
        if (Math.abs(a.p.x) < 0.72 && a.p.y < 1.6) tmp.x += Math.sign(a.p.x || a.side) * (0.72 - Math.abs(a.p.x)) * 12;
        a.v.addScaledVector(tmp, step); a.v.multiplyScalar(Math.pow(0.05, step));
        a.p.addScaledVector(a.v, step);
        a.g.position.copy(a.p);
        wobble(a.g, t, i, a.v.length() * 0.35);
      }
    }
    Theme3D.adopt('hero', scene); // DARK MODE: the avatar's and the tokens' colours follow the theme in place
    return { scene, camera, update, av, tokens }; // COMPANION draws this avatar a second time, without the tokens
  }

  function buildDark() {
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(new THREE.Color(pal.dark), 9, 50);
    const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 120);
    const rim = lights(scene, pal, pal.rim, 'run'); // DARK MODE: pal.rim is the accent in light
    const av = makeAvatar(state.finish, state.avatar); scene.add(av.root);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.03, 8, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color(pal.accent), transparent: true, opacity: 0, fog: false }));
    halo.position.z = -1.6; scene.add(halo);
    // DARK MODE: the fog and the ring behind the desk follow their tokens in place (--halo is the accent in light)
    Theme3D.color('run', scene.fog.color, () => pal.dark); Theme3D.color('run', halo.material.color, () => Theme3D.tok('--halo', pal.accent));

    // tunnel of gates
    const NG = state.tier === 'high' ? 46 : 26, GAP = 2.3;
    const frame = (pts, inner) => {
      const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath();
      const h = new THREE.Path(); inner.slice().reverse().forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath(); s.holes.push(h);
      return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 1 });
    };
    const poly = (n, r, rot) => Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const sq = frame(poly(4, 3.3, Math.PI / 4), poly(4, 3.14, Math.PI / 4));
    const hex = frame(poly(6, 3.0, 0), poly(6, 2.86, 0));
    const basic = () => new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const nSq = Math.ceil(NG * 0.62), nHex = NG - nSq;
    const gatesSq = new THREE.InstancedMesh(sq, basic(), nSq), gatesHex = new THREE.InstancedMesh(hex, basic(), nHex);
    gatesSq.frustumCulled = false; gatesHex.frustumCulled = false; scene.add(gatesSq, gatesHex);
    const NB = state.tier === 'high' ? 420 : 150;
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), basic(), NB); blocks.frustumCulled = false; scene.add(blocks);
    const R = rnd(21);
    const bl = Array.from({ length: NB }, () => ({ gi: Math.floor(R() * NG), ang: R() * Math.PI * 2, rad: 2.3 + R() * 1.5, dz: (R() - 0.5) * 2, sx: 0.05 + R() * 0.34, sy: 0.04 + R() * 0.16, sz: 0.06 + R() * 0.6, k: R(), white: R() < 0.35 }));
    // ICONS (demo, 5 Dec): about a third of the flying pieces, the ones nearest the middle of the tunnel (they pass
    // closest to the camera, so the mark can be read), are small tiles with a technology mark. The other pieces are as before.
    const tileIdx = state.icons === 'on' ? bl.map((b, k) => k).sort((a, b) => bl[a].rad - bl[b].rad).slice(0, Math.round(NB / 3)) : [];
    const isTile = new Uint8Array(NB); tileIdx.forEach((k) => { isTile[k] = 1; });
    const tiles = tileIdx.length ? makeTileSet(renderer, tileIdx.length) : null;
    const tileRgb = { r: 0, g: 0, b: 0 };
    if (tiles) {
      tileIdx.forEach((k, j) => tiles.setMark(j, j * 11));
      const dk = LoopColor.parse(pal.dark); tiles.mat.uniforms.uInk.value.set(dk[0], dk[1], dk[2]); tiles.mat.uniforms.uFogCol.value.set(dk[0], dk[1], dk[2]);
      scene.add(tiles.mesh);
    }
    // GLASS (demo, 5 Dec): the room and the pane of glass at the end of the run (glass.js). The page reads data-glass:
    // the run is half a screen longer while it is on.
    // GLASS LOOK (demo, 6 Dec): ?glassLook=current|a|b picks the approved pane or one of the two new directions (glass.js)
    const glassLook = ['a', 'b'].includes(state.glassLook) ? state.glassLook : 'current';
    glassUse(glassLook); // the run's length and the moment of the hit belong to the look
    const glass = state.glass === 'on' && state.tier !== 'still' ? (glassLook === 'a' ? buildGlassA(scene, pal, state, renderer) : glassLook === 'b' ? buildGlassB(scene, pal, state, renderer) : buildGlass(scene, pal, state)) : null;
    document.documentElement.dataset.glass = glass ? 'on' : 'off';
    document.documentElement.dataset.glassLook = glassLook;
    const phaseCols = () => {
      if (state.look === 'signal') return ['#ffffff', pal.accent, '#ffffff'];
      if (state.look === 'night') return [pal.accent, '#49b8e8', '#ffffff'];
      return [Theme3D.tok('--tunnel-near', '#b6cbca'), pal.accent, Theme3D.tok('--tunnel-far', '#f2f4ef')]; // DARK MODE: tokens; in light the same two colours as before
    };
    const PC = phaseCols().map((c) => new THREE.Color(c));
    const white = new THREE.Color('#ffffff');
    // DARK MODE: the tunnel's three colours and its white pieces follow the theme in place
    PC.forEach((c, i) => Theme3D.color('run', c, () => phaseCols()[i])); Theme3D.color('run', white, () => Theme3D.tok('--tunnel-spark', '#ffffff'));
    const travelMax = NG * GAP + 22;

    // drifting tokens for the contact scene
    const drift = [];
    const RR = rnd(5);
    for (let i = 0; i < (state.tier === 'high' ? 8 : 5); i++) {
      const g = buildToken(TOKEN_KINDS[(i + 1) % TOKEN_KINDS.length], pal, state.finish); scene.add(g);
      drift.push({ g, a: RR(), b: RR(), c: RR(), sp: new THREE.Vector3(RR() - 0.5, RR() - 0.5, RR() - 0.5) });
    }
    let cheerUntil = 0;

    function update(t, p, aspect, c = 0, fx = 1, fy = 1) {
      // the view can be larger than the window (it covers it), so work from the part that is on screen
      const va = (aspect * fx) / fy, narrow = va < 1.05;
      const pull = lerp(1.9, 1, smooth(0.7, 1.3, va)); // tall screens: step the camera back
      const camZ = (p < 0.28 ? lerp(4.3, 3.7, smooth(0.1, 0.28, p)) : lerp(3.7, 6.2, smooth(0.28, 0.56, p))) * pull;
      const lookY = lerp(0.42, 0.1, smooth(0.08, 0.3, p));
      camera.position.set(0, lookY, camZ); camera.lookAt(0, lookY, -2);
      scene.fog.near = camZ + 3; scene.fog.far = camZ + 44;
      const T20 = Math.tan((20 * Math.PI) / 180), hh = T20 * camZ * fy, hw = T20 * camZ * aspect * fx; // half height and width on screen, at the avatar
      // avatar path
      const GX = glass && state.motion !== 'reduced' ? glass.extra : 0; // GLASS: the landing waits until the pane has broken
      const turn = smooth(0.25, 0.4, p), sink = smooth(0.24, 0.36, p), fall = smooth(0.42, 0.6, p), arrive = smooth(0.9 + GX, 0.99 + GX, p);
      const inTunnel = fall * (1 - arrive);
      // when the run ends the avatar waves in the middle; as the contact section scrolls in (c) it steps aside
      const cc = smooth(0.15, 0.95, c);
      const restX = lerp(0, narrow ? 0 : -0.57 * hw, cc), restY = lerp(-0.3, narrow ? lookY + hh * 0.42 : lookY - hh * 0.71, cc), restS = lerp(Math.min(1.1, hw * 0.75), narrow ? hw * 0.6 : hh * 0.325, cc);
      const x = lerp(Math.sin(t * 0.45) * 0.55 * inTunnel, restX, arrive);
      const y = lerp(lerp(lerp(-0.2, -1.85, sink), Math.cos(t * 0.37) * 0.35, fall), restY, arrive);
      const z = lerp(lerp(0, -7.5, fall) - (GX ? glass.fall(p) : 0), 0, arrive); // GLASS: it falls on, into the pane
      av.root.position.set(x, y, z);
      av.root.scale.setScalar(lerp(1, restS, arrive));
      av.root.rotation.set(inTunnel * Math.sin(t * 0.9) * 1.1, turn * (1 - arrive) * (1.3 + inTunnel * t * 0.6), inTunnel * Math.cos(t * 0.7) * 0.9);
      const cheering = t < cheerUntil ? 1 : 0;
      const wDesk = 1 - smooth(0.02, 0.1, p), wFloat = smooth(0.06, 0.16, p) * (1 - fall), wWave = arrive * (1 - cheering);
      // GLASS LOOK: a new look places the avatar itself from the last gates to the landing, and may pose it too
      const own = GX && glass.pose ? glass.pose(av, { t, p, x, y, z, rotX: av.root.rotation.x, rotY: av.root.rotation.y, rotZ: av.root.rotation.z, restX, restY, restS }) : null;
      if (own) av.pose(own.w, t, own.lx, own.ly);
      else av.pose({ desk: wDesk, float: wFloat, fall: inTunnel, wave: wWave, cheer: arrive * cheering, idle: 0.0001 }, t, arrive * Math.sin(t * 0.3) * 0.2 + arrive * cc * 0.4 * (narrow ? 0 : 1), 0);
      // halo
      halo.material.opacity = smooth(0.1, 0.2, p) * (1 - smooth(0.42, 0.56, p)) * 0.55;
      halo.visible = halo.material.opacity > 0.001; // GLASS LOOK: an unseen ring must not stand in front of the glass
      halo.rotation.z = t * 0.05;
      // tunnel
      const u = smooth(0.5, 0.93, p), travel = u * travelMax;
      const tunnelOn = p > 0.47 && p < 0.99;
      gatesSq.visible = gatesHex.visible = blocks.visible = tunnelOn;
      if (tiles) tiles.mesh.visible = tunnelOn; // ICONS
      if (tunnelOn) {
        const zOf = (i) => -i * GAP - 12 + travel, zCut = camZ + 1.3;
        const phaseOf = (i) => (i < NG * 0.34 ? 0 : i < NG * 0.67 ? 1 : 2);
        const set = (mesh, k, i) => {
          const wz = zOf(i), vis = wz < zCut;
          const lit = smooth(-16, -3, wz);
          eul.set(0, 0, i * 0.12 + (phaseOf(i) === 1 ? t * 0.12 : 0) + (phaseOf(i) === 2 ? -t * 0.2 + i * 0.25 : 0)); quat.setFromEuler(eul);
          const s = vis ? (phaseOf(i) === 2 ? 0.86 + 0.14 * Math.sin(i * 1.3) : 1) : 0.0001;
          mtx.compose(tmp.set(0, 0, wz), quat, scl.set(s, s, 1)); mesh.setMatrixAt(k, mtx);
          col.copy(PC[phaseOf(i)]).multiplyScalar(0.1 + 0.9 * lit); mesh.setColorAt(k, col);
        };
        for (let i = 0; i < nSq; i++) set(gatesSq, i, i);
        for (let i = 0; i < nHex; i++) set(gatesHex, i, nSq + i);
        for (let k = 0; k < NB; k++) {
          const b = bl[k], wz = zOf(b.gi) + b.dz, vis = wz < zCut, lit = smooth(-16, -3, wz);
          const a = b.ang + b.gi * 0.12, fl = 0.55 + 0.45 * Math.sin(t * (2 + b.k * 5) + b.k * 30);
          eul.set(0, 0, a); quat.setFromEuler(eul);
          const s = vis && !isTile[k] ? 1 : 0.0001; // ICONS: a piece that is a tile is drawn below, not here
          mtx.compose(tmp.set(Math.cos(a) * b.rad, Math.sin(a) * b.rad, wz), quat, scl.set(b.sx * s, b.sy * s, b.sz * s)); blocks.setMatrixAt(k, mtx);
          col.copy(b.white ? white : PC[phaseOf(b.gi)]).multiplyScalar((0.06 + 0.94 * lit) * fl); blocks.setColorAt(k, col);
        }
        for (const mesh of [gatesSq, gatesHex, blocks]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
        // ICONS: each tile stands where its piece was, upright and facing the camera with a small sway, in one tone
        // (the tunnel's first colour). Like the gates it is dim far away and lights up as it comes near; it does not flicker.
        if (tiles) {
          for (let j = 0; j < tileIdx.length; j++) {
            const b = bl[tileIdx[j]], wz = zOf(b.gi) + b.dz, lit = smooth(-16, -3, wz), a = b.ang + b.gi * 0.12, s = wz < zCut ? 0.62 : 0.0001;
            eul.set(Math.sin(t * 0.6 + b.k * 20) * 0.2, Math.cos(t * 0.5 + b.k * 31) * 0.3, (b.k - 0.5) * 0.44); quat.setFromEuler(eul);
            mtx.compose(tmp.set(Math.cos(a) * b.rad, Math.sin(a) * b.rad, wz), quat, scl.set(s, s, s)); tiles.mesh.setMatrixAt(j, mtx);
            col.copy(PC[0]).multiplyScalar(0.1 + 0.9 * lit).getRGB(tileRgb, THREE.SRGBColorSpace);
            tiles.tint[j * 3] = tileRgb.r; tiles.tint[j * 3 + 1] = tileRgb.g; tiles.tint[j * 3 + 2] = tileRgb.b;
          }
          tiles.mat.uniforms.uFog.value.set(scene.fog.near, scene.fog.far);
          tiles.flush();
        }
        const ph = u < 0.36 ? 0 : u < 0.68 ? 1 : 2; rim.color.copy(PC[ph]);
      } else rim.color.set(pal.rim); // DARK MODE: the accent in light, the mint glow in dark
      // drifting tokens in the contact scene
      for (let i = 0; i < drift.length; i++) {
        const d = drift[i], on = arrive;
        d.g.visible = on > 0.01;
        const side = i % 2 ? 1 : -1;
        const bx = narrow ? side * lerp(0.5, 0.95, d.a) * hw : (side * lerp(0.44, 1.05, d.a) - cc * 0.47) * hw;
        const by = lookY + (narrow ? lerp(0.05, 0.9, d.b) : lerp(-0.93, 0.19, d.b) - cc * 0.35) * hh;
        d.g.position.set(bx + Math.sin(t * 0.3 + i * 2) * 0.25, by + Math.cos(t * 0.4 + i) * 0.22 + (1 - on) * 3, lerp(-3.4, -1.2, d.c));
        d.g.scale.setScalar(on * (0.8 + d.c * 0.5) * (narrow ? Math.min(1, hw * 0.55) : 1));
        wobble(d.g, t * (cheering ? 4 : 1), i + 3, cheering ? 0.8 : 0);
      }
      if (glass) glass.update(t, p, camera, camZ, state.frozen, state.motion === 'reduced', { aspect, fx, fy, lookY, av }); // GLASS (the last argument is for the new looks)
      Theme3D.flash('run'); // DARK MODE: in dark the flash of the break is capped, and there is one flash only (dark3d.js)
    }
    Theme3D.adopt('run', scene); // DARK MODE: the avatar, the tokens, the tiles and the glass follow the theme in place
    // GLASS LOOK: pre draws what a look needs before the scene itself is drawn; dispose frees what it made
    return { scene, camera, update, cheer(t) { cheerUntil = t + 4; }, pre: glass && glass.pre ? (view) => glass.pre(view) : null, dispose() { if (glass && glass.dispose) glass.dispose(); } };
  }

  // LOOP (demo, 5 Dec): the background that loops behind the whole page is drawn into this same canvas, first, each frame
  // (loop.js). While it is on, the page's grounds are see-through (styles.css, html.loop-on) and this canvas paints them.
  renderer.autoClear = false; // every draw below clears its own rows itself, as it always did
  const loop = createLoop(renderer, state);
  const probe = new URLSearchParams(location.search).get('probe') === 'loop'; // for the contrast check only: draw the loop and nothing else
  const companion = createCompanion(renderer, state); // COMPANION: the small avatar in the left margin (companion.js)
  const clearCol = new THREE.Color();
  const clearTo = (c) => { renderer.setClearColor(clearCol.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace), 1); renderer.clear(); };
  // the hero window's round corners: with the loop on nothing in the page masks them, so the ground is painted over them here
  const cornerMat = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uR: { value: 20 }, uCol: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform vec2 uSize; uniform float uR; uniform vec3 uCol; varying vec2 vUv; void main() { vec2 q = abs((vUv - 0.5) * uSize) - (uSize * 0.5 - uR); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR; float a = smoothstep(-0.6, 0.6, d); if (a <= 0.0) discard; gl_FragColor = vec4(uCol, a); }',
    transparent: true, depthTest: false, depthWrite: false,
  });
  const cornerScene = new THREE.Scene(), cornerCam = new THREE.Camera();
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cornerMat); m.frustumCulled = false; cornerScene.add(m); }

  // DARK MODE: the two grounds the scenes are cleared to (the hero's window, the dark world). They follow the theme in place.
  const win = new THREE.Color(), drk = new THREE.Color();
  let shown = ''; // the theme the canvas was last given
  if (new URLSearchParams(location.search).get('probe') === 'calls') Theme3D.count(renderer); // for the checks only: draw calls a frame

  function rebuild() {
    if (hero) disposeTree(hero.scene);
    if (dark) { disposeTree(dark.scene); dark.dispose(); } // GLASS LOOK: a look may hold a picture of its own
    pal = palette();
    // DARK MODE: what followed the theme in the old scenes is dropped; the new ones say again what follows it
    for (const g of ['stage', 'hero', 'run']) Theme3D.clear(g);
    Theme3D.use(pal); shown = document.documentElement.dataset.theme;
    win.set(pal.window); drk.set(pal.dark); Theme3D.color('stage', win, () => pal.window); Theme3D.color('stage', drk, () => pal.dark);
    hero = buildHero(); dark = buildDark();
    loop.rebuild(); // LOOP
  }
  // DARK MODE: the theme was flipped (dark.js) or a token changed. Nothing is built: the palette is read again and
  // every colour, fog and light value that follows it is set in place (dark3d.js). dark.js cross-fades a picture of the
  // old page into the new one, so the canvas is simply there on its next frame. Only where the page has to fade by
  // transitions (html.theme-fade: a browser without view transitions) does the canvas ease by itself, over the same 600 ms.
  function applyPalette(o = {}) {
    const t0 = performance.now(); cssVar('--ground'); const t1 = performance.now(); // the first read makes the browser work out the page's new styles (it would do so before the next frame anyway)
    pal = palette(); shown = document.documentElement.dataset.theme;
    const still = state.motion === 'reduced' || state.tier === 'still';
    Theme3D.apply(pal, o.fade != null ? o.fade : document.documentElement.classList.contains('theme-fade') && !still ? DARK3D.fade : 0);
    Theme3D.took = { page: +(t1 - t0).toFixed(2), stage: +(performance.now() - t1).toFixed(2) }; // for the checks: ms for the page's styles, ms for the 3D's own work
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    if (loop.sized !== W + 'x' + H) loop.rebuild(); // LOOP + COMPANION: both depend on the window
    let cap = state.tier === 'high' ? 2 : 1.25;
    if (loop.on && W < 700) cap = Math.min(cap, 1.5); // LOOP: a phone draws the loop over the whole window, so it gets a lighter canvas
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(W, H, false);
  }
  function draw(view, scene, camera, clear) {
    const x0 = Math.max(0, view.x), y0 = Math.max(0, view.y), x1 = Math.min(W, view.x + view.w), y1 = Math.min(H, view.y + view.h);
    if (x1 - x0 < 2 || y1 - y0 < 2) return false;
    renderer.setViewport(view.x, H - view.y - view.h, view.w, view.h);
    renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
    renderer.setClearColor(new THREE.Color(clear), 1);
    renderer.clear();
    camera.aspect = view.w / view.h; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return true;
  }
  // LOOP: the dark scene drawn on top of the loop: no colour is cleared, and nothing is drawn above row `top` or below row `bottom`
  function drawOver(view, scene, camera, top, bottom) {
    const x0 = Math.max(0, view.x), y0 = Math.max(0, view.y, top), x1 = Math.min(W, view.x + view.w), y1 = Math.min(H, view.y + view.h, bottom);
    if (x1 - x0 < 2 || y1 - y0 < 2) return;
    renderer.setViewport(view.x, H - view.y - view.h, view.w, view.h);
    renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
    renderer.clearDepth();
    camera.aspect = view.w / view.h; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  let time = 0;
  rebuild(); resize();
  renderer.setScissorTest(true);
  return {
    rebuild, resize, applyPalette, // DARK MODE: applyPalette is what dark.js calls on a flip
    // heroRect / darkRect: {x, y, w, h} in CSS pixels from the top-left, or null to skip
    frame(dt, heroRect, darkRect, p, c, fx, fy) {
      if (!state.frozen) time += dt;
      // DARK MODE: a flip the stage was not told about is taken up here; one that is easing moves on
      if (document.documentElement.dataset.theme !== shown) applyPalette();
      Theme3D.frame();
      // LOOP: first the two grounds and the loop on them, over the whole window (lp is null when the loop is off)
      const lp = loop.begin(dt, p);
      if (lp) {
        const quiet = document.documentElement.classList.contains('locked'); // a project page covers everything
        renderer.setViewport(0, 0, W, H);
        if (lp.split > 0) { renderer.setScissor(0, H - lp.split, W, lp.split); clearTo(loop.ground('light')); if (lp.light > 0.004 && !quiet) loop.draw('light', lp.light); }
        if (lp.split < H) { renderer.setScissor(0, 0, W, H - lp.split); clearTo(loop.ground('dark')); if (lp.dark > 0.004 && !quiet) loop.draw('dark', lp.dark); }
      }
      if (probe) return;
      if (heroRect) {
        hero.update(time, dt, heroRect);
        if (draw(heroRect, hero.scene, hero.camera, win) && lp) { // DARK MODE: win is pal.window, kept in step with the theme
          const g = loop.ground('light');
          cornerMat.uniforms.uSize.value.set(heroRect.w, heroRect.h); cornerMat.uniforms.uCol.value.set(g[0], g[1], g[2]);
          renderer.render(cornerScene, cornerCam);
        }
      }
      // COMPANION: the small avatar in the margin, on top of the ground and the loop (never while a project page is open)
      if (lp && lp.companion && !document.documentElement.classList.contains('locked')) companion.draw(hero, pal, loop.page, time, state.frozen ? 0 : dt, W, H, state.motion === 'reduced', (r, s, c2) => drawOver(r, s, c2, 0, H));
      if (darkRect) {
        dark.update(time, p, darkRect.w / darkRect.h, c, fx, fy);
        if (dark.pre) dark.pre(darkRect); // GLASS LOOK
        if (!lp) draw(darkRect, dark.scene, dark.camera, drk); // DARK MODE: drk is pal.dark, kept in step with the theme (here and below)
        else if (lp.split >= H) {
          // the laptop is still a window in the light page. Its opening is tilted, so first lay dark under all of it
          // (the page masks everything outside the opening), then draw the scene as always.
          const ex = darkRect.h * 0.056 + 2, ey = darkRect.w * 0.056 + 2;
          const ux0 = Math.max(0, darkRect.x - ex), ux1 = Math.min(W, darkRect.x + darkRect.w + ex), uy0 = Math.max(lp.stage, darkRect.y - ey), uy1 = Math.min(H, darkRect.y + darkRect.h + ey);
          if (ux1 - ux0 > 1 && uy1 - uy0 > 1) { renderer.setViewport(0, 0, W, H); renderer.setScissor(ux0, H - uy1, ux1 - ux0, uy1 - uy0); clearTo(loop.ground('dark')); }
          draw(darkRect, dark.scene, dark.camera, drk);
        } else drawOver(darkRect, dark.scene, dark.camera, lp.split, lp.foot);
      }
    },
    setLoop() { loop.rebuild(); resize(); }, // LOOP: Demo controls switched it
    get loop() { return loop; },
    cheer() { dark.cheer(time); },
  };
}
