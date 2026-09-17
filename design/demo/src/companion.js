// ---------- the companion (demo, 5 Dec): after the hero the avatar stays with the visitor, small, in the left margin ----------
// It is the hero window's own avatar, drawn a second time into the strip left of the text (no second model, no
// second scene): it waves at About, juggles three tiles at What I do, walks at Experience, points at the cards at
// Projects and types at Skills. Which act it plays comes from the scroll alone, and one act eases into the next.
// A few seconds after the scrolling stops it settles into standing, breathing and blinking, so nothing waves
// beside text that is being read. It leaves before the run: the run and the contact scene have the avatar themselves.
// Expects THREE (boot.js), clamp01, lerp, smooth (scene.js) and makeTileSet, LoopColor (loop.js) in scope.
const COMPANION = {
  minPad: 64,     // the margin must be this wide (px). It is 5% of the window, so the window must be 1280 px wide or more.
  acts: { about: 'wave', areas: 'juggle', experience: 'walk', projects: 'point', skills: 'desk' },
  rest: 3.5,      // seconds after the last scroll before it settles
};
// it needs a mouse-sized screen with a wide enough margin; never with the Still tier
function companionFits(state) {
  return state.companion === 'on' && state.tier !== 'still' && state.avatar === 'standin'
    && Math.max(innerWidth * 0.05, 24) >= COMPANION.minPad && matchMedia('(pointer: fine)').matches;
}
function createCompanion(renderer, state) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30); cam.position.set(0, 0, 9);
  const mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const rect = { x: 0, y: 0, w: 1, h: 1 }, TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), TURN = 0.32, turnQ = new THREE.Quaternion().setFromAxisAngle(UP, TURN);
  let tiles = null, home = null, busy = 1, lastMove = -99, step = 0, lastY = scrollY;
  // three small tiles: juggled at What I do, and one lies under the hands as the keyboard at Skills
  function props(hero, pal) {
    if (home === hero.scene) return;
    home = hero.scene;
    tiles = makeTileSet(renderer, 3);
    for (let i = 0; i < 3; i++) tiles.setMark(i, [0, 3, 6][i]); // Python, React, FastAPI
    const C = LoopColor, field = C.parse(pal.field), ink = C.parse(pal.ink);
    tiles.tintAll(field); const k = C.mix(field, ink, 0.8); tiles.mat.uniforms.uInk.value.set(k[0], k[1], k[2]);
    // DARK MODE: the tiles' tone and the ink of their marks follow the palette in place. The tiles are not lit by the
    // scene's lamps, so in dark they are turned down a little to sit with the avatar (DARK3D.tile).
    Theme3D.clear('companion');
    Theme3D.follow('companion', () => {
      const p = Theme3D.pal, g = DARK3D.tile[Theme3D.dark() ? 'dark' : 'light'], f = C.parse(p.field).slice(0, 3), m = C.mix(f, C.parse(p.ink), 0.8);
      return g < 1 ? f.concat(m).map((x) => x * g) : f.concat(m);
    }, (v) => { tiles.tintAll(v); tiles.mat.uniforms.uInk.value.set(v[3], v[4], v[5]); }, field.slice(0, 3).concat(k));
    tiles.mesh.visible = false; hero.scene.add(tiles.mesh);
  }
  return {
    // Draws it. hero: the hero scene with its avatar and tokens; page: where the sections are; draw: the stage's
    // "draw this scene into this rectangle, on top of what is there".
    draw(hero, pal, page, t, dt, W, H, rm, draw) {
      const y = scrollY, pad = Math.max(W * 0.05, 24), ss = page.sections;
      // it comes in from the left edge as the hero leaves, and goes the same way before the run's page comes up
      const here = smooth(0.42 * H, 0.9 * H, y) * (1 - smooth(page.run - 1.6 * H, page.run - 1.1 * H, y));
      if (y !== lastY) { if (!rm) step += (y - lastY) / 34; lastMove = t; lastY = y; }
      if (here < 0.004 || !hero.av || hero.av.real) return;
      props(hero, pal);
      // settles a few seconds after the last scroll (with reduced motion it simply holds each act's pose)
      const want = rm || t - lastMove < COMPANION.rest ? 1 : 0;
      busy = rm ? 1 : busy + (want - busy) * Math.min(1, dt * (want ? 6 : 1.6));
      // how much of each act, from where the page is: an act fades in as its section's top passes the middle of the
      // screen and fades out as the next section's does
      const w = { idle: 0.0001 }; let acting = 0;
      for (let i = 0; i < ss.length; i++) {
        let a = COMPANION.acts[ss[i][0]]; if (!a) continue;
        if (a === 'walk' && rm) a = 'idle'; // reduced motion: no walking
        const k = smooth(ss[i][1] - 0.62 * H, ss[i][1] - 0.22 * H, y) * (i + 1 < ss.length ? 1 - smooth(ss[i + 1][1] - 0.62 * H, ss[i + 1][1] - 0.22 * H, y) : 1) * busy;
        if (k > 0.001) { w[a] = (w[a] || 0) + k; acting += k; }
      }
      w.idle += Math.max(0, 1 - acting);
      const jug = (w.juggle || 0), desk = (w.desk || 0), point = (w.point || 0);
      // the rectangle: the left margin, standing on the bottom edge. The avatar is 2.27 units tall; the strip also
      // holds the tiles above its head and the hand that points.
      const px = Math.min(170, pad * 1.4) / 2.27, top = 1.8, bottom = -1.03, left = -0.62;
      rect.w = pad; rect.h = Math.round((top - bottom) * px); rect.x = 0; rect.y = H - 14 - rect.h;
      cam.left = left; cam.right = left + pad / px; cam.top = top; cam.bottom = bottom;
      // pose it: it looks toward the page, and at the cards while it points
      const av = hero.av, blink = rm ? 0 : (t % 3.7 < 0.15 ? Math.sin((Math.PI * (t % 3.7)) / 0.15) : 0);
      av.pose(w, t, lerp(0.5, 1, point), 0.12 * jug * Math.sin(t * 2.8) + 0.1 * jug, { step, blink });
      // turned a little toward the page; while it waves it stands a step to the right, so the raised arm stays on the screen
      av.root.position.set((1 - here) * -1.9 + 0.38 * (w.wave || 0), 0, 0); av.root.rotation.set(0, TURN, 0);
      // the tiles
      for (let i = 0; i < 3; i++) {
        const s = (t * 0.8 + i / 3) % 1, sj = smooth(0.25, 0.8, jug), sd = i === 0 ? smooth(0.25, 0.8, desk) : 0;
        if (sj > sd) { pos.set(0.36 * Math.cos(TAU * s), 0.86 + 0.72 * Math.abs(Math.sin(TAU * s)), 0.5); eul.set(0.3, t * 2 + i * 2, t * 1.7 + i); scl.setScalar(0.3 * sj); }
        else { pos.set(0, 0.33, 0.56); eul.set(-1.2, 0, 0); scl.set(0.86 * sd, 0.4 * sd, 0.4 * sd); }
        if (scl.x < 0.001) scl.setScalar(0.0001);
        // the tiles are placed in the avatar's own space, so they turn and slide with it
        pos.applyAxisAngle(UP, TURN); pos.x += av.root.position.x;
        quat.setFromEuler(eul).premultiply(turnQ); mtx.compose(pos, quat, scl); tiles.mesh.setMatrixAt(i, mtx);
      }
      tiles.mesh.instanceMatrix.needsUpdate = true;
      // draw: only the avatar and its tiles, none of the hero's tokens
      for (const tk of hero.tokens) tk.g.visible = false;
      tiles.mesh.visible = true;
      draw(rect, hero.scene, cam);
      tiles.mesh.visible = false;
      for (const tk of hero.tokens) tk.g.visible = true;
      av.root.position.set(0, 0, 0); av.root.rotation.set(0, 0, 0);
    },
  };
}
