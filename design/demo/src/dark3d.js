// ---------- DARK MODE (demo, 6 Dec; K1b): the dark look of every 3D scene ----------
// The page's theme is <html data-theme="light|dark"> (theme-head.js, dark.js) and its colours are tokens on <html>
// (dark.css; the 3D's own are in the block "K1b: 3D tokens" at its end). On a flip dark.js calls
// stage.applyPalette() and nothing is built: every value that follows the theme is read again and written, in place,
// into the lights, materials and uniforms that are already there. No light, pass, material or draw call is added and
// no shader is compiled again: only colours, strengths and positions change.
//   colours   are tokens. A builder still gets its palette from palette() in scene.js; Theme3D.adopt() then finds
//             the materials made in those colours and keeps each one on its token.
//   numbers   (how strong a light is, where it stands, the caps) are in DARK3D below, one row for each theme.
// The light rows hold the values the scenes always had, and while the page is light nothing is written at all, so
// light Mint is drawn exactly as before.
// Expects THREE (boot.js), cssVar (scene.js) and LoopColor (loop.js) in scope.

// ----- the palette table: every number the dark look changes -----
const DARK3D = {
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
  },
  // a material made in one of the palette's colours follows that colour (palette() reads its token again on a flip)
  follow: ['paper', 'field', 'ink', 'accent', 'dark'],
  // a colour written out in a builder (the avatar's hair, trousers and shoes), and the token it follows
  raw: [['#1b1412', '--obj-hair'], ['#222a2a', '--obj-trouser'], ['#101212', '--obj-shoe']],
  // uniforms that hold one of the palette's colours as plain screen values (the tiles' ink and fog)
  uniforms: ['uInk', 'uFogCol'],
  // the loop: how far its tone may go toward the strongest one on which the text still reads (1 = all the way)
  loop: { light: { page: 1, dark: 1 }, dark: { page: 0.8, dark: 0.92 } },
  // the companion's three tiles are not lit by the lamps, so in dark they are turned down to sit with the avatar
  tile: { light: 1, dark: 0.82 },
  // the glass at the end of the run, whichever look is on. Everything here goes by the name of a uniform, so a new
  // look is covered as long as it keeps to these names (or adds its own here).
  glass: {
    flash: ['uFlash', 'uBeat'], // the uniforms that carry the flash at the moment of breaking
    cap: 0.45,                  // dark: the flash is at most this much of what the look asks for
    gap: 1,                     // dark: seconds before another flash may show (one flash, never a row of them)
    // dark: colour uniforms, each [brightness, how far toward --glow]. Light: as the look made them.
    grade: { uTint: [0.8, 0.4], uEdge: [0.62, 0], uGlint: [0.8, 0], uSideCol: [0.92, 0.25], uLit: [0.85, 0], uStripCol: [0.85, 0], uDoorCol: [0.9, 0], uCol: [0.82, 0], uHot: [0.85, 0], uAmber: [0.92, 0] },
    // and what one look needs on top (by its name in ?glassLook=). The approved pane lays its tint over the whole
    // room as a veil of light, so in dark the veil is thinner and the room behind it deeper.
    // B's amber gate lights the whole hall, so its amber (as uAmber, and as uCol in its soft glows) and its white-hot
    // core are a step further down; the thin line round the pane is the accent itself and stays as it is.
    gradeFor: { current: { uTint: [0.55, 0.4] }, b: { uAmber: [0.8, 0], uCol: [0.8, 0], uHot: [0.74, 0] } },
  },
  fade: 600, // ms, when the canvas eases by itself (browsers without view transitions; dark.css "6 FADE")
};

const Theme3D = (() => {
  const root = document.documentElement, T = DARK3D;
  const groups = {};  // name → the values that follow the theme. A group is dropped when its scene is built again.
  const flashes = {}; // name → the glass's flash uniforms in that scene
  const bound = new WeakSet(); // colours that already follow something
  let pal = null;     // the palette the scenes were last given
  let fade = null;    // { t0, ms } while the canvas is easing to a new theme by itself
  let shade = root.dataset.theme === 'dark' ? 1 : 0, shadeFrom = shade, shadeTo = shade; // how dark the canvas shows now: 0 light, 1 dark
  let calls = 0, lastCalls = 0, counted = null;
  const tmpC = new THREE.Color(), rgb = { r: 0, g: 0, b: 0 };

  const dark = () => root.dataset.theme === 'dark';
  const tok = (name, or) => cssVar(name) || or;
  const parse = (s) => LoopColor.parse(s).slice(0, 3);
  const screen = (c) => { c.getRGB(rgb, THREE.SRGBColorSpace); return [rgb.r, rgb.g, rgb.b]; }; // a colour as screen values
  const linear = (v) => tmpC.setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace);                      // and back
  const same = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-5);
  const id = (v) => v.map((x) => Math.round(x * 255)).join();
  // the page's own curve, --ease-a: cubic-bezier(0.4, 0, 0.1, 1)
  const ease = (x) => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const t = (lo + hi) / 2; if (1.2 * (1 - t) * (1 - t) * t + 0.3 * (1 - t) * t * t + t * t * t < x) lo = t; else hi = t; } const t = (lo + hi) / 2; return 3 * (1 - t) * t * t + t * t * t; };

  // One value that follows the theme. get(): what it should be now, as numbers (a colour is three screen values).
  // put(v): writes it where it lives. built: what the builder made; while get() says the same, nothing is written.
  function follow(group, get, put, built) {
    const v = get(), s = { get, put, from: v, to: v, cur: v };
    (groups[group] || (groups[group] = [])).push(s);
    if (!built || !same(v, built)) put(v);
    return s;
  }
  // a THREE.Color that follows a colour given as text (a token's value)
  function color(group, c, get) {
    if (bound.has(c)) return; bound.add(c);
    follow(group, () => parse(get()), (v) => c.setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace), screen(c)).key = c;
  }
  // the three lights of a scene
  function rig(which, hemi, key, rim) {
    const row = () => T.rig[which][dark() ? 'dark' : 'light'];
    // userData.full: a light's strength for this theme, for a scene that turns its lights down for a while (the glass, look B)
    hemi.userData.full = hemi.intensity; key.userData.full = key.intensity; rim.userData.full = rim.intensity;
    follow(which, () => [row().hemi, row().key, row().rim], (v) => { hemi.intensity = hemi.userData.full = v[0]; key.intensity = key.userData.full = v[1]; rim.intensity = rim.userData.full = v[2]; }, [hemi.intensity, key.intensity, rim.intensity]);
    follow(which, () => row().keyAt.concat(row().rimAt), (v) => { key.position.set(v[0], v[1], v[2]); rim.position.set(v[3], v[4], v[5]); }, key.position.toArray().concat(rim.position.toArray()));
    color(which, hemi.color, () => tok('--light-sky', '#ffffff'));
    color(which, hemi.groundColor, () => pal.dark);
    color(which, key.color, () => tok('--light-key', '#ffffff'));
    if (which === 'hero') color(which, rim.color, () => pal.rim); // the run's rim takes the tunnel's colours as it goes (scene.js)
  }
  // Looks through everything a builder made and finds what follows the theme:
  //   a material colour equal to one of the palette's own, or to one of the colours in DARK3D.raw;
  //   the tiles' ink and fog; and the glass's colour and flash uniforms, by name.
  function adopt(group, obj) {
    const by = {};
    for (const role of T.follow) by[id(parse(pal[role]))] = () => pal[role];
    for (const [hex, name] of T.raw) by[id(parse(hex))] = () => tok(name, hex);
    const seen = new Set(), grade = Object.assign({}, T.glass.grade, (T.glass.gradeFor || {})[root.dataset.glassLook || 'current']);
    obj.traverse((o) => {
      for (const m of o.material ? [].concat(o.material) : []) {
        if (seen.has(m)) continue; seen.add(m);
        if (m.color && m.color.isColor && by[id(screen(m.color))]) color(group, m.color, by[id(screen(m.color))]);
        const U = m.uniforms; if (!U) continue;
        for (const name of T.uniforms) {
          const u = U[name]; if (!u || !u.value || !u.value.isVector3 || bound.has(u.value)) continue;
          const was = u.value.toArray(), get = by[id(was)]; if (!get) continue;
          bound.add(u.value); follow(group, () => parse(get()), (v) => u.value.set(v[0], v[1], v[2]), was).key = u.value;
        }
        for (const name in grade) {
          const u = U[name]; if (!u || !u.value || !(u.value.isVector3 || u.value.isColor) || bound.has(u.value)) continue;
          const lin = u.value.isColor ? [u.value.r, u.value.g, u.value.b] : u.value.toArray(), was = screen(tmpC.setRGB(lin[0], lin[1], lin[2])), [gain, k] = grade[name];
          bound.add(u.value);
          follow(group, () => { if (!dark()) return was; const g = parse(tok('--glow', '#7fe3c4')); return was.map((x, i) => (x + (g[i] - x) * k) * gain); },
            (v) => { const c = v === was ? tmpC.setRGB(lin[0], lin[1], lin[2]) : linear(v); if (u.value.isColor) u.value.copy(c); else u.value.set(c.r, c.g, c.b); }, was).key = u.value; // back in light: the look's own numbers, to the bit
        }
        for (const name of T.glass.flash) if (U[name] && typeof U[name].value === 'number') (flashes[group] || (flashes[group] = [])).push({ u: U[name], was: 0, at: -1e9, mute: false, shown: 0 });
      }
    });
  }
  function write(e) {
    for (const g in groups) for (const s of groups[g]) {
      if (s.cur === s.to) continue;
      s.cur = e >= 1 ? s.to : s.from.map((a, i) => a + (s.to[i] - a) * e);
      s.put(s.cur);
    }
    shade = e >= 1 ? shadeTo : shadeFrom + (shadeTo - shadeFrom) * e;
  }

  // for the checks only: how much follows the theme, how dark the canvas is, the flash as it was last shown, draw calls
  window.__theme3d = {
    get slots() { const o = {}; for (const g in groups) o[g] = groups[g].length; return o; },
    get shade() { return shade; },
    get fading() { return !!fade; },
    get flash() { const o = []; for (const g in flashes) for (const f of flashes[g]) o.push({ raw: f.was, shown: f.shown, mute: f.mute }); return o; },
    get calls() { return lastCalls; },
    get took() { return api.took || null; }, // the last flip: ms the page's styles took, ms the 3D's own work took
    get programs() { return counted ? counted.info.programs.length : null; }, // shaders compiled so far (?probe=calls)
    table: T, // so a check can try other numbers without a new build
  };

  const api = {
    get pal() { return pal; },
    dark, tok, follow, color, rig, adopt,
    // the 3D's own colours. A token's light value is the colour the scenes always used, and a look that has no
    // such token keeps the old one.
    palette(base, look) {
      base.paper = look === 'night' ? base.paper : tok('--paper', base.paper);
      base.field = tok('--obj-mint', base.field); base.ink = tok('--obj-ink', base.ink); base.rim = tok('--light-rim', base.accent);
      return base;
    },
    use(p) { pal = p; },
    clear(group) { for (const s of groups[group] || []) if (s.key) bound.delete(s.key); delete groups[group]; delete flashes[group]; },
    // The theme (or a token) changed: every value is read again. ms: the canvas eases there by itself; 0: it is there
    // on the next frame (dark.js cross-fades a picture of the old page into the new one, so 0 is what it asks for).
    apply(p, ms = 0) {
      pal = p;
      let moved = false;
      for (const g in groups) for (const s of groups[g]) { s.from = s.cur; s.to = s.get(); if (!same(s.cur, s.to)) moved = true; }
      shadeFrom = shade; shadeTo = dark() ? 1 : 0;
      if (ms > 0 && (moved || shadeFrom !== shadeTo)) fade = { t0: performance.now(), ms }; else { fade = null; write(1); }
    },
    // once a frame, before anything is drawn
    frame() {
      lastCalls = calls; calls = 0;
      if (!fade) return;
      const x = Math.min(1, (performance.now() - fade.t0) / fade.ms);
      write(x >= 1 ? 1 : ease(x)); if (x >= 1) fade = null;
    },
    // The flash at the glass break, in dark: at most DARK3D.glass.cap of what the look asks for, and one flash only:
    // a flash that starts within `gap` seconds of the last one is not shown. Called once a frame, after the glass has
    // set its uniforms. In light nothing is touched.
    flash(group) {
      const list = flashes[group]; if (!list) return;
      const now = performance.now(), cap = 1 + (T.glass.cap - 1) * shade;
      for (const f of list) {
        const raw = f.u.value;
        if (shade <= 0) { f.was = f.shown = raw; continue; }
        if (raw === f.shown) continue; // the glass did not write this frame (it is out of sight): leave it
        if (raw - f.was > 0.25) { if (now - f.at < T.glass.gap * 1000) f.mute = true; else { f.at = now; f.mute = false; } }
        else if (raw < 0.02) f.mute = false;
        f.was = raw; f.shown = f.u.value = f.mute ? 0 : raw * cap;
      }
    },
    // for the checks only (?probe=calls): counts the draw calls of a frame
    count(renderer) { counted = renderer; const draw = renderer.render.bind(renderer); renderer.render = (s, c) => { draw(s, c); calls += renderer.info.render.calls; }; },
  };
  return api;
})();
// ---------- end DARK MODE ----------
