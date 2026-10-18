import * as THREE from "three";
import { glassOn } from "../lib/glass";
import type { StageStore } from "../lib/store";
import { createCompanion, type Companion } from "./companion.client";
import { buildDark, type DarkOptions, type DarkScene } from "./dark.client";
import { buildHero, type HeroScene, type Rect } from "./hero.client";
import type { MailProbe } from "./mail.client";
import type { Box } from "../lib/contact/mailPath";
import { cssVar } from "./math.client";
import { createLoop, type Loop, type Tones } from "./pipeline.client";
import { createTheme3D, DARK3D, themeNow, type Theme3DName } from "./theme3d.client";
import { disposeTiles } from "./tiles.client";
import { disposeTree, type Palette } from "./tokens.client";
import { warmUp } from "./warm";

// The stage: one renderer, two scenes, drawn into page rectangles with viewport + scissor.
// createStage() from design/demo/src/scene.js; keep the behaviour and the numbers.
// Differences on purpose: the pixel ratio cap comes from the quality level in the store (2, 1.5, 1.25;
// see LEVELS in tier.client.ts), rebuildDark() for a tier step, and dispose().
// Phase 6h (demo final picks, scene.js LOOP / ICONS / GLASS / COMPANION blocks): the Pipeline loop is drawn into this
// same canvas first, each frame, over the whole window (pipeline.client.ts), on the two grounds the canvas now paints;
// the hero window's round corners are painted over in WebGL; the companion is drawn into the left margin; the dark
// scene is drawn on top of the loop without clearing, never above the run's own page and never into the footer.
// One canvas, one WebGL context, one render loop (the mount's "draw" tick).

export interface StageOptions {
  /** Seed for the hero token layout (`?seed=`); the demo uses 7. */
  seed?: number;
}

export interface Stage {
  /** Rebuilds both scenes (palette change). */
  rebuild(): void;
  /**
   * DARK MODE (phase 6k, K5): the theme was flipped (lib/theme.client.ts dispatches `themechange`; the mount calls this)
   * or a token changed. Nothing is built: the palette is read again and every colour, fog and light value that follows
   * it is set in place (theme3d.client.ts). With html.theme-fade (a browser without view transitions) the canvas eases
   * there over DARK3D.fade ms; otherwise (the view transition cross-fades a picture of the old page) it is there on the
   * next frame. `fade` overrides the length (ms).
   */
  applyPalette(o?: { fade?: number }): void;
  /** Rebuilds only the dark scene: the one part that differs between High and Medium. The hero keeps its tokens. */
  rebuildDark(): void;
  /** Reads the window size and the store's pixel ratio cap. */
  resize(): void;
  /**
   * heroRect / darkRect: {x, y, w, h} in CSS pixels from the top-left, or null to skip. redraw (DARK MODE): an extra draw
   * of the same moment (a theme flip, drawn at once with dt 0): the loop keeps its scroll pace.
   */
  frame(dt: number, heroRect: Rect | null, darkRect: Rect | null, p: number, c: number, fx: number, fy: number, redraw?: boolean): void;
  /** The avatar cheers and the contact tokens wobble fast for 4 s (the stage's own clock). */
  cheer(): void;
  /** Ends a running cheer now (frozen clock: mount.client.ts calls it after 4 s). */
  endCheer(): void;
  /**
   * Debug probe, only in dev builds and builds made with VITE_PROBE=1 (absent from the real build):
   * frames rendered so far, and the avatar's on-screen box in CSS px.
   */
  probe?: () => StageProbe;
  /**
   * Phase 8: the page boxes the sent message's token works from (the form card and the boxes it must not
   * cover) and the window size, for the next frame. The tracker's stage is read from the store.
   */
  mailInput(card: Box | null, avoid: readonly Box[], W: number, H: number): void;
  /** True when the sent message's token needs this frame's page boxes (a new send, or while it rests, flies or settles back). */
  mailWantsBoxes(): boolean;
  /** The loader's wipe began `ageS` seconds ago: the hero's first token grows in and springs home (M1 hand-off). */
  handoff(ageS?: number): void;
  /** Phase 6h: the canvas paints the page's grounds (the loop is on, or the companion alone); the mount sets html.loop-on. */
  readonly painting: boolean;
  /** Phase 6h: the companion fits on this screen (html.companion-on). */
  readonly companion: boolean;
  /** GLASS LOOK: the reduced-motion fade of the glass is running; a frozen page keeps drawing until it ends. */
  readonly fading: boolean;
  /**
   * Phase 9a: the shader programs of what the first frame draws (the Pipeline loop, the hero, its corners) are compiled.
   * They are compiled in the background after creation (renderer.compileAsync: with KHR_parallel_shader_compile the GPU
   * process compiles them while the page keeps running); the mount does not draw the first frame before this, or
   * before a time limit, so that frame does not stop the page (and the loader's count) while the GPU compiles.
   * It only ever turns true; scenes built later (a tier step, a resize) compile at their first draw, as before.
   */
  readonly ready: boolean;
  dispose(): void;
}

/** A box on screen in CSS px from the top-left. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface StageProbe {
  /** renderer.info.render.frame: one per scene drawn. */
  frame: number;
  /** The avatar's box on screen in the last dark draw, or null when the dark scene was not drawn. */
  avatar: ScreenBox | null;
  /** One box per avatar mesh (a tighter outline than `avatar`). */
  parts: ScreenBox[];
  /** The sent message's token (phase 8), or null when the dark scene was not drawn. */
  mail: MailProbe | null;
  /** Count of cheer requests so far (lib/cheer.ts), read-only. */
  cheers: number;
  /** Phase 6h: the loop's strongest colours (contrast check), the companion's place (0..1), the icons and shards. */
  loop: { on: boolean; tones: Tones | null; companion: number; icons: number; shards: number; builds: number };
  /**
   * DARK MODE (K5) checks: the theme the canvas shows, how many values follow it (by group), how dark it is now (0..1,
   * eases with html.theme-fade), the flash at the break, the draw calls of the last frame, the shader programs compiled
   * so far, and the last flip's cost (ms for the page's styles, ms for the 3D's own work).
   */
  theme: {
    shown: Theme3DName;
    slots: Record<string, number>;
    shade: number;
    fading: boolean;
    flash: { raw: number; shown: number; mute: boolean }[];
    calls: number;
    programs: number;
    took: { page: number; stage: number; frame?: number } | null;
  };
}

// DARK MODE (K5, demo scene.js palette() + Theme3D.palette): the 3D's own colours come from tokens too: paper, the
// mint and the ink of the objects (--obj-mint / --obj-ink: the page's dark --field and --ink are not for 3D objects),
// the rim light. Their light values are the colours the scenes always used (--obj-mint is var(--field), and so on).
export function palette(): Palette {
  const tok = (name: string, or: string) => cssVar(name) || or;
  const accent = cssVar("--accent");
  return {
    ground: cssVar("--ground"),
    ink: tok("--obj-ink", cssVar("--ink")),
    field: tok("--obj-mint", cssVar("--field")),
    accent,
    dark: cssVar("--dark"),
    window: cssVar("--window"),
    onDark: cssVar("--on-dark"),
    paper: tok("--paper", "#fbfbf8"),
    rim: tok("--light-rim", accent),
  };
}

export function createStage(canvas: HTMLCanvasElement, store: StageStore, opts: StageOptions = {}): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.autoClear = false; // every draw below clears its own rows itself
  const clearCol = new THREE.Color();
  let W = 1,
    H = 1,
    hero: HeroScene | null = null,
    dark: DarkScene | null = null,
    pal: Palette = palette();
  const seed = opts.seed ?? 7;
  const sceneTier = (): "high" | "medium" => (store.getState().tier === "high" ? "high" : "medium");
  const read = () => store.getState();
  const motion = () => {
    const s = store.getState();
    return { frozen: s.frozen, rm: s.reducedMotion };
  };
  // DARK MODE (K5): what follows the theme in this stage's scenes (one per stage; dropped with it)
  const theme = createTheme3D();
  const darkOpts = (): DarkOptions => ({ tier: sceneTier(), icons: true, glass: glassOn(), phone: window.innerWidth < 700, renderer, motion, theme });
  const finePointer = () => matchMedia("(pointer: fine)").matches;
  // LOOP: the background that loops behind the whole page; COMPANION: the small avatar in the left margin
  let loop: Loop, companion: Companion;
  try {
    loop = createLoop(renderer, finePointer, store.getState().tier, theme);
    companion = createCompanion(renderer, theme);
  } catch (err) {
    // creation failed half-way: the caller never gets a stage to dispose, so the WebGL context is let go here
    renderer.dispose();
    renderer.forceContextLoss();
    throw err;
  }
  const clearTo = (c: readonly number[]) => {
    renderer.setClearColor(clearCol.setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace), 1);
    renderer.clear();
  };
  // the hero window's round corners: with the loop on nothing in the page masks them, so the ground is painted over them here
  const cornerU = { uSize: { value: new THREE.Vector2(1, 1) }, uR: { value: 20 }, uCol: { value: new THREE.Vector3() } };
  const cornerMat = new THREE.ShaderMaterial({
    uniforms: cornerU,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader:
      "uniform vec2 uSize; uniform float uR; uniform vec3 uCol; varying vec2 vUv; void main() { vec2 q = abs((vUv - 0.5) * uSize) - (uSize * 0.5 - uR); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uR; float a = smoothstep(-0.6, 0.6, d); if (a <= 0.0) discard; gl_FragColor = vec4(uCol, a); }",
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const cornerScene = new THREE.Scene(),
    cornerCam = new THREE.Camera();
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cornerMat);
    m.frustumCulled = false;
    cornerScene.add(m);
  }

  /** The dark scene's tree, and what its glass holds that disposeTree does not free (the dust's points). */
  function disposeDark(d: DarkScene) {
    disposeTree(d.scene);
    d.dispose();
  }
  // DARK MODE: the two grounds the scenes are cleared to (the hero's window, the dark world). They follow the theme in place.
  const win = new THREE.Color(),
    drk = new THREE.Color();
  let shown: Theme3DName = themeNow(), // the theme the canvas was last given
    took: { page: number; stage: number; frame?: number } | null = null,
    timeFrame = false; // checks only: the first frame after a flip is timed (took.frame, ms)
  function rebuild() {
    if (hero) disposeTree(hero.scene);
    if (dark) disposeDark(dark);
    pal = palette();
    // DARK MODE: what followed the theme in the old scenes is dropped; the new ones say again what follows it
    for (const g of ["stage", "hero", "run"]) theme.clear(g);
    theme.use(pal);
    shown = themeNow();
    win.set(pal.window);
    drk.set(pal.dark);
    theme.color("stage", win, () => theme.pal.window);
    theme.color("stage", drk, () => theme.pal.dark);
    hero = buildHero(pal, { tier: sceneTier(), seed, read, theme });
    dark = buildDark(pal, darkOpts());
    keepCheer();
    loop.rebuild();
  }
  function rebuildDark() {
    if (dark) disposeDark(dark);
    theme.clear("run");
    dark = buildDark(pal, darkOpts());
    keepCheer();
  }
  function applyPalette(o: { fade?: number } = {}) {
    const t0 = performance.now();
    cssVar("--ground"); // the first read makes the browser work out the page's new styles (it would do so before the next frame anyway)
    const t1 = performance.now();
    pal = palette();
    shown = themeNow();
    const st = store.getState(),
      still = st.reducedMotion || st.frozen || st.tier === "still";
    theme.apply(pal, o.fade ?? (document.documentElement.classList.contains("theme-fade") && !still ? DARK3D.fade : 0));
    took = { page: +(t1 - t0).toFixed(2), stage: +(performance.now() - t1).toFixed(2) };
    timeFrame = true;
  }
  /** A rebuilt dark scene picks up a cheer that is still running (a tier step or palette change mid-cheer). */
  function keepCheer() {
    if (dark && cheerUntil > time) dark.cheer(cheerUntil - 4);
  }
  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    loop.fit(); // LOOP + COMPANION: both depend on the window (phase 9b: a phone toolbar step builds nothing)
    let cap = store.getState().pixelRatio;
    if (loop.on && W < 700) cap = Math.min(cap, 1.5); // LOOP: a phone draws the loop over the whole window, so it gets a lighter canvas
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(W, H, false);
  }
  const fit = (camera: THREE.Camera, w: number, h: number) => {
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
  };
  // the dark scene (and the companion) drawn on top of what is there: no colour is cleared, and nothing is drawn
  // above row `top` or below row `bottom`
  function drawOver(view: Rect, scene: THREE.Scene, camera: THREE.Camera, top: number, bottom: number) {
    const x0 = Math.max(0, view.x),
      y0 = Math.max(0, view.y, top),
      x1 = Math.min(W, view.x + view.w),
      y1 = Math.min(H, view.y + view.h, bottom);
    if (x1 - x0 < 2 || y1 - y0 < 2) return false;
    renderer.setViewport(view.x, H - view.y - view.h, view.w, view.h);
    renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
    renderer.clearDepth();
    fit(camera, view.w, view.h);
    renderer.render(scene, camera);
    return true;
  }
  function draw(view: Rect, scene: THREE.Scene, camera: THREE.PerspectiveCamera, clear: THREE.Color) {
    const x0 = Math.max(0, view.x),
      y0 = Math.max(0, view.y),
      x1 = Math.min(W, view.x + view.w),
      y1 = Math.min(H, view.y + view.h);
    if (x1 - x0 < 2 || y1 - y0 < 2) return false;
    renderer.setViewport(view.x, H - view.y - view.h, view.w, view.h);
    renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
    renderer.setClearColor(clear, 1);
    renderer.clear();
    camera.aspect = view.w / view.h;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    return true;
  }
  let time = 0,
    cheerUntil = 0,
    lastDarkRect: Rect | null = null,
    mailIn: { card: Box | null; avoid: readonly Box[]; W: number; H: number } = { card: null, avoid: [], W: 1, H: 1 };
  function release() {
    if (hero) disposeTree(hero.scene);
    if (dark) disposeDark(dark);
    hero = dark = null;
    loop.dispose();
    disposeTree(cornerScene);
    disposeTiles(renderer);
    renderer.dispose();
    renderer.forceContextLoss();
  }
  try {
    rebuild();
    resize();
  } catch (err) {
    release(); // a scene that failed to build half-way: what was made is let go before the error goes on
    throw err;
  }
  renderer.setScissorTest(true);
  // phase 9a: the first frame's programs, compiled in the background (see Stage.ready and three/warm.ts). The dark
  // scene is not drawn before the run, so it compiles at its first draw as before.
  const warm = warmUp<[THREE.Object3D, THREE.Camera]>(
    () => {
      const h = hero; // null after dispose(): nothing left to compile
      if (!h) return null;
      const views: [THREE.Object3D, THREE.Camera][] = [[cornerScene, cornerCam], [h.scene, h.camera]];
      if (loop.view) views.push([loop.view.scene, loop.view.camera]);
      return views;
    },
    ([s, c]) => renderer.compileAsync(s, c),
  );
  // checks only (dev and VITE_PROBE builds; the constant condition lets the real build drop it): draw calls a frame
  let calls = 0,
    lastCalls = 0;
  if (import.meta.env.DEV || import.meta.env.VITE_PROBE) {
    const render = renderer.render.bind(renderer);
    renderer.render = (s, c) => {
      render(s, c);
      calls += renderer.info.render.calls;
    };
  }
  const api: Stage = {
    rebuild,
    rebuildDark,
    resize,
    applyPalette,
    frame(dt, heroRect, darkRect, p, c, fx, fy, redraw = false) {
      const tf = (import.meta.env.DEV || import.meta.env.VITE_PROBE) && timeFrame ? performance.now() : 0;
      const st = store.getState();
      if (!st.frozen) time += dt;
      lastCalls = calls;
      calls = 0;
      // DARK MODE: a flip the stage was not told about is taken up here; one that is easing moves on
      if (themeNow() !== shown) applyPalette();
      theme.frame();
      // LOOP: first the two grounds and the loop on them, over the whole window (lp is null when the canvas does not paint them)
      const lp = loop.begin(dt, p, { y: st.scroll.y, rm: st.reducedMotion, tier: st.tier, glass: glassOn(), redraw });
      if (lp) {
        renderer.setViewport(0, 0, W, H);
        if (lp.split > 0) {
          renderer.setScissor(0, H - lp.split, W, lp.split);
          clearTo(loop.ground("light"));
          if (lp.light > 0.004) loop.draw("light", lp.light);
        }
        if (lp.split < H) {
          renderer.setScissor(0, 0, W, H - lp.split);
          clearTo(loop.ground("dark"));
          if (lp.dark > 0.004) loop.draw("dark", lp.dark);
        }
      }
      if (heroRect && hero) {
        hero.update(time, dt, heroRect);
        if (draw(heroRect, hero.scene, hero.camera, win) && lp) { // DARK MODE: win is pal.window, kept in step with the theme
          const g = loop.ground("light");
          cornerU.uSize.value.set(heroRect.w, heroRect.h);
          cornerU.uCol.value.set(g[0], g[1], g[2]);
          renderer.render(cornerScene, cornerCam);
        }
      }
      // COMPANION: the small avatar in the margin, on top of the ground and the loop
      if (lp && lp.companion && hero)
        companion.draw({ hero, pal, page: loop.page, y: st.scroll.y, t: time, dt: st.frozen ? 0 : dt, W, H, rm: st.reducedMotion, draw: (r, s, c2) => drawOver(r, s, c2, 0, H) });
      lastDarkRect = null;
      if (darkRect && dark) {
        dark.setMail({ state: st.mail, ...mailIn }, darkRect, st.frozen);
        dark.update(time, p, darkRect.w / darkRect.h, c, fx, fy);
        let drawn: boolean;
        if (!lp) drawn = draw(darkRect, dark.scene, dark.camera, drk); // DARK MODE: drk is pal.dark, kept in step with the theme (here and below)
        else if (lp.split >= H) {
          // the laptop is still a window in the light page. Its opening is tilted, so first lay dark under all of it
          // (the page masks everything outside the opening), then draw the scene as always.
          const ex = darkRect.h * 0.056 + 2,
            ey = darkRect.w * 0.056 + 2;
          const ux0 = Math.max(0, darkRect.x - ex),
            ux1 = Math.min(W, darkRect.x + darkRect.w + ex),
            uy0 = Math.max(lp.stage, darkRect.y - ey),
            uy1 = Math.min(H, darkRect.y + darkRect.h + ey);
          if (ux1 - ux0 > 1 && uy1 - uy0 > 1) {
            renderer.setViewport(0, 0, W, H);
            renderer.setScissor(ux0, H - uy1, ux1 - ux0, uy1 - uy0);
            clearTo(loop.ground("dark"));
          }
          drawn = draw(darkRect, dark.scene, dark.camera, drk);
        } else drawn = drawOver(darkRect, dark.scene, dark.camera, lp.split, lp.foot);
        // the probe reports bounds only for a frame where the dark scene was really drawn
        if (drawn) lastDarkRect = darkRect;
      }
      if (tf && took) {
        took.frame = +(performance.now() - tf).toFixed(2);
        timeFrame = false;
      }
    },
    get painting() {
      return loop.painting;
    },
    get companion() {
      return loop.companion;
    },
    get fading() {
      return !!dark?.fading();
    },
    get ready() {
      return warm.ready;
    },
    cheer() {
      cheerUntil = time + 4;
      dark?.cheer(time);
    },
    endCheer() {
      cheerUntil = 0;
      dark?.endCheer();
    },
    mailInput(card, avoid, W, H) {
      mailIn = { card, avoid, W, H };
    },
    mailWantsBoxes() {
      return !!dark && dark.mailWantsBoxes(store.getState().mail);
    },
    handoff(ageS = 0) {
      hero?.handoff(ageS);
    },
    dispose() {
      warm.cancel();
      release();
    },
  };
  // dev and VITE_PROBE builds only: the constant condition lets the real build drop this code
  if (import.meta.env.DEV || import.meta.env.VITE_PROBE) {
    api.probe = () => {
      const frame = renderer.info.render.frame;
      const r = lastDarkRect;
      const cheers = store.getState().cheerAt;
      const loopInfo = { builds: loop.builds, on: loop.on, tones: loop.tones, companion: companion.here, icons: dark?.iconCount ?? 0, shards: dark?.shardCount ?? 0 };
      const themeInfo = { shown, slots: theme.slots, shade: theme.shade, fading: theme.fading, flash: theme.flashes, calls: lastCalls, programs: renderer.info.programs?.length ?? 0, took };
      if (!r || !dark) return { frame, avatar: null, parts: [], mail: null, cheers, loop: loopInfo, theme: themeInfo };
      // each mesh's world box (from its vertices, in the pose of the last draw), projected through the dark camera
      const box = new THREE.Box3(),
        v = new THREE.Vector3();
      const parts: ScreenBox[] = [];
      dark.avatar.updateWorldMatrix(true, true);
      dark.avatar.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !o.visible) return;
        box.setFromObject(o, true);
        const b = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (let i = 0; i < 8; i++) {
          v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(dark!.camera);
          const x = r.x + ((v.x + 1) / 2) * r.w,
            y = r.y + ((1 - v.y) / 2) * r.h;
          b.left = Math.min(b.left, x);
          b.right = Math.max(b.right, x);
          b.top = Math.min(b.top, y);
          b.bottom = Math.max(b.bottom, y);
        }
        parts.push(b);
      });
      const avatar = parts.reduce<ScreenBox | null>(
        (u, b) => (u ? { left: Math.min(u.left, b.left), top: Math.min(u.top, b.top), right: Math.max(u.right, b.right), bottom: Math.max(u.bottom, b.bottom) } : { ...b }),
        null,
      );
      return { frame, avatar, parts, mail: dark.mailProbe(), cheers, loop: loopInfo, theme: themeInfo };
    };
  }
  return api;
}
