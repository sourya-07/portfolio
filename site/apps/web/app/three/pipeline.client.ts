import * as THREE from "three";
import { layoutVersion, watchLayout } from "../lib/layoutVersion.client";
import { GLASS } from "../lib/glass";
import { keepScaleFov, toolbarStep, touchNow } from "../lib/steadyHeight";
import { clamp01, cssVar, lerp, smooth } from "./math.client";
import { DARK3D, type Theme3D } from "./theme3d.client";
import { LoopColor, makeTileSet, setVec, type Rgb, type Rgba } from "./tiles.client";

// The background that loops behind the whole page (phase 6h; owner's pick 6 Dec: Pipeline): createLoop() and
// buildPipeline() from the demo's loop.js (final picks), with Swarm, Tunnel and Planet left out. Keep the behaviour and
// the numbers. The tiles ride a closed track that winds across the screen and back behind it; three gates on the near
// stretch, a tick at the middle one. It is drawn into the page's one canvas, first, each frame; while it is on, the
// page's own grounds step aside (html.loop-on, styles/loop.css; the mount sets it) and the canvas paints them. Also painted for the
// companion alone (it stands on the ground): `painting`.
// Site differences: the scroll comes from the frame loop's store (no scroll reads), page positions are read again when
// the layout version changes (lib/layoutVersion.client.ts, no observer of its own), and a hidden tab needs nothing here
// (the frame loop stops).

export interface LoopInputs {
  /** Page scroll (CSS px), as the frame loop read it this frame. */
  y: number;
  /** Reduced motion: one still frame. */
  rm: boolean;
  /** The 3D tier ("still" never reaches here: there is no canvas). */
  tier: "high" | "medium" | "still";
  /** The glass break is on (html[data-glass="on"]): the avatar lands later, so the loop comes back later. */
  glass: boolean;
  /**
   * DARK MODE (K5): an extra draw of the same moment (a theme flip draws once at once, with dt 0). It is not a frame of
   * the loop: the scroll's pace and energy are kept as they are (a still frame, dt 0 otherwise, clears them).
   */
  redraw?: boolean;
}

/** How fast the page scrolls and how much that speeds the loop up: the loop's clock, kept from frame to frame. */
export interface ScrollPace {
  speed: number;
  energy: number;
  T: number;
  lastY: number;
}

/**
 * One frame of the loop's scroll pace (the demo's loop.js rule): the speed in px a second follows the scroll, the energy
 * (0..1) speeds the loop up, the clock always moves. A frame with no time (a still frame, the first one after a pause)
 * clears speed and energy; an extra draw of the same moment (`redraw`) leaves everything as it was.
 */
export function stepPace(s: ScrollPace, y: number, dt: number, redraw = false): void {
  if (redraw) return;
  if (Number.isNaN(s.lastY)) s.lastY = y;
  if (dt > 0) {
    s.speed += ((y - s.lastY) / dt - s.speed) * Math.min(1, dt * 9); // px a second, with its sign
    s.energy = Math.min(1, Math.abs(s.speed) / 2600);
    s.T += dt * (1 + 4 * s.energy); // it always moves; scrolling makes it move faster
  } else s.speed = s.energy = 0;
  s.lastY = y;
}

/** Where the loop lies this frame (rows in CSS px from the top of the window). */
export interface LoopFrame {
  /** The companion is shown (the canvas paints the grounds for it). */
  companion: boolean;
  /** How strongly the loop shows on each ground, 0..1. */
  light: number;
  dark: number;
  /** The row where the dark ground starts (0: the whole window is dark; H: none of it). */
  split: number;
  /** The row where the run's own page starts (it masks itself; nothing dark may show above it). */
  stage: number;
  /** The row where the footer starts (the dark scene must not show through it). */
  foot: number;
}

export interface PageMarks {
  run: number;
  foot: number;
  max: number;
  /** [section id, page top], in page order. */
  sections: [string, number][];
}

interface ToneSet {
  ground: Rgb;
  tone: Rgb;
  warm: Rgb;
}
export interface Tones {
  light: ToneSet;
  dark: ToneSet;
}

export interface Loop {
  rebuild(): void;
  /**
   * Phase 9b: follows the window. A phone toolbar step (same width, the height within lib/steadyHeight's band) only
   * re-reads the page marks and keeps the built scene at its size in pixels; any other change builds it again.
   */
  fit(): void;
  /** How many times the scene was built (checks only: a phone toolbar step must not add one). */
  readonly builds: number;
  /** The Pipeline is built (not with the companion alone). */
  readonly on: boolean;
  /** The canvas paints the page's grounds (the loop, or the companion alone). */
  readonly painting: boolean;
  /** The companion fits on this screen (the canvas paints the grounds for it). */
  readonly companion: boolean;
  readonly page: PageMarks;
  /** The strongest colours the loop can show (for the contrast check). */
  readonly tones: Tones | null;
  /** Phase 9a: the Pipeline's scene and camera, for the stage's shader warm-up (null while it is not built). */
  readonly view: { scene: THREE.Scene; camera: THREE.Camera } | null;
  begin(dt: number, p: number, inp: LoopInputs): LoopFrame | null;
  draw(name: "light" | "dark", amt: number): void;
  ground(name: "light" | "dark"): Rgb;
  dispose(): void;
}

export const PAGE_IDS = ["hello", "about", "areas", "experience", "projects", "skills", "run", "contact"] as const;

/** The companion's room: the left margin (max(5vw, 24px)) must be this wide; 5% of 1280 px. */
export const COMPANION_MIN_PAD = 64;
/** The companion is shown: a mouse-sized screen with a wide enough margin, never with the Still tier. */
export function companionFits(W: number, tier: string, finePointer: boolean): boolean {
  return tier !== "still" && Math.max(W * 0.05, 24) >= COMPANION_MIN_PAD && finePointer;
}

/** A flat frame with n corners, like the gates of the run but thinner. */
function gateFrame(n: number, rOut: number, rIn: number, rot: number, depth: number): THREE.ExtrudeGeometry {
  const poly = (r: number) =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i / n) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    });
  const s = new THREE.Shape();
  poly(rOut).forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  s.closePath();
  const hole = new THREE.Path();
  poly(rIn)
    .reverse()
    .forEach((p, i) => (i ? hole.lineTo(p[0], p[1]) : hole.moveTo(p[0], p[1])));
  hole.closePath();
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 });
}

/** Several simple parts in one geometry (positions only); each part may carry one number (aK) for the shader. */
function joinParts(parts: [THREE.BufferGeometry, THREE.Matrix4 | null, number][]): THREE.BufferGeometry {
  let n = 0;
  const list = parts.map(([geo, m, k]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (m) g.applyMatrix4(m);
    n += g.attributes.position!.count;
    return [g, k] as const;
  });
  const pos = new Float32Array(n * 3),
    aK = new Float32Array(n);
  let o = 0;
  for (const [g, k] of list) {
    const c = g.attributes.position!.count;
    pos.set(g.attributes.position!.array, o * 3);
    aK.fill(k, o, o + c);
    o += c;
    g.dispose();
  }
  for (const [geo] of parts) geo.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
  return out;
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      (o.geometry as THREE.BufferGeometry).dispose();
      (o.material as THREE.Material).dispose();
    }
    if (o instanceof THREE.InstancedMesh) o.dispose(); // its instance matrix and colour buffers
  });
}

interface Built {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(f: { T: number; dt: number; speed: number; s: number }): void;
  paint(s: ToneSet, a: number): void;
}

export function createLoop(renderer: THREE.WebGLRenderer, finePointer: () => boolean, startTier: LoopInputs["tier"], theme?: Theme3D): Loop {
  const root = document.documentElement,
    CAMZ = 1 / Math.tan((20 * Math.PI) / 180);
  const tmp = new THREE.Vector3(),
    tmp2 = new THREE.Vector3(),
    mtx = new THREE.Matrix4(),
    quat = new THREE.Quaternion(),
    quat2 = new THREE.Quaternion(),
    eul = new THREE.Euler(),
    scl = new THREE.Vector3(),
    col = new THREE.Color();
  let built: Built | null = null,
    sets: Tones | null = null,
    W = 1,
    H = 1,
    builtW = 1, // phase 9b: the window the scene was built for (W, H follow toolbar steps)
    builtH = 1,
    builds = 0,
    seen = -1,
    tier = startTier;
  // the scroll's pace (stepPace); lastY is seeded by the first frame: a reload deep in the page is not a fling
  const pace: ScrollPace = { speed: 0, energy: 0, T: 0, lastY: NaN };
  const page: PageMarks = { run: 1e9, foot: 1e9, max: 1, sections: [["hello", 0]] };
  const unwatch = watchLayout();
  // checks only (dev and VITE_PROBE builds; the constant condition lets the real build drop it): `?loop=off` paints no
  // loop and no companion, so the Still tier's pictures show the scenes on their own grounds (design/shots/tools/stills-9b.mjs)
  const noLoop = (import.meta.env.DEV || !!import.meta.env.VITE_PROBE) && new URLSearchParams(location.search).get("loop") === "off";

  // ----- colours of the two grounds the loop is drawn on (Mint) -----
  function tones(): Tones {
    const C = LoopColor,
      v = (n: string) => C.parse(cssVar(n));
    const ground = v("--ground"),
      dark = v("--dark"),
      accent = v("--accent");
    const glows = [v("--bg-warm"), v("--bg-mint")].filter((g) => g.length > 3);
    const onLight = [v("--ink-soft"), v("--ink")],
      onDark = [v("--on-dark-soft"), v("--on-dark")];
    // DARK MODE (K5, demo loop.js): the two hues are tokens, --loop-line and --glow. In light they are the two colours
    // written here before (#2f7f73, #5cbeb0); in dark both are the mint glow, and the tone stops short of its limit
    // (DARK3D.loop), so the loop stays as quiet on the dark grounds as it is on the light one.
    const tok = (name: string, or: string) => (theme ? theme.tok(name, or) : or);
    const hueL = C.parse(tok("--loop-line", "#2f7f73")),
      hueD = C.parse(tok("--glow", "#5cbeb0"));
    const far = DARK3D.loop[theme?.dark() ? "dark" : "light"],
      held = (bg: Rgba, c: Rgb, k: number): Rgb => (k < 1 ? C.mix(bg, c, k) : c);
    const rgb = (c: Rgba): Rgb => [c[0]!, c[1]!, c[2]!];
    return {
      light: { ground: rgb(ground), tone: held(ground, C.safe(ground, hueL, onLight, glows), far.page), warm: held(ground, C.safe(ground, accent, onLight, glows), far.page) },
      dark: { ground: rgb(dark), tone: held(dark, C.safe(dark, hueD, onDark), far.dark), warm: held(dark, C.safe(dark, accent, onDark), far.dark) },
    };
  }
  // DARK MODE: the six colours as one row of numbers, so that on a flip each one can move to its new value in place
  const SET_PARTS = [
    ["light", "ground"],
    ["light", "tone"],
    ["light", "warm"],
    ["dark", "ground"],
    ["dark", "tone"],
    ["dark", "warm"],
  ] as const;
  const flatTones = (s: Tones) => SET_PARTS.flatMap(([a, b]) => s[a][b].slice(0, 3));
  const setCol = (target: THREE.Color, c: Rgba) => target.setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace);
  const fade = (set: ToneSet, k: number, to?: Rgba) => LoopColor.mix(set.ground, to || set.tone, k);

  // ----- where things are on the page (read again when the page changes size) -----
  function measure(y: number) {
    seen = layoutVersion();
    const pageTop = (n: Element) => n.getBoundingClientRect().top + y;
    const run = document.getElementById("run"),
      foot = document.getElementById("foot");
    page.run = run ? pageTop(run) : 1e9;
    page.foot = foot ? pageTop(foot) : 1e9;
    page.max = Math.max(1, root.scrollHeight - innerHeight);
    page.sections = PAGE_IDS.map((id) => {
      const n = document.getElementById(id);
      return n ? ([id, pageTop(n)] as [string, number]) : null;
    }).filter((x): x is [string, number] => x !== null);
  }

  // ===== Pipeline: the tiles ride a closed track that winds across the screen and back behind it =====
  function buildPipeline(): Built {
    const phone = W < 700,
      n = phone ? 10 : tier === "high" ? 26 : 18,
      soft = phone ? 0.62 : 1,
      ts = phone ? 0.54 : 0.66;
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 60);
    const hh = 10 / CAMZ,
      hw = hh * (W / H),
      P = (x: number, y: number, z: number) => new THREE.Vector3(x * hw, y * hh, z);
    const ctrl = [P(1.2, 0.5, 0), P(0.5, 0.74, 1.4), P(-0.22, 0.34, 2), P(0.24, -0.16, 2.2), P(-0.42, -0.62, 1.5), P(-1.2, -0.52, 0), P(-1.55, 0.05, -5), P(-0.6, 0.78, -9), P(0.6, 0.24, -10), P(1.6, 0.62, -5)];
    const curve = new THREE.CatmullRomCurve3(ctrl, true, "centripetal");
    const LUT = 400,
      pts = curve.getSpacedPoints(LUT);
    const at = (uu: number, out: THREE.Vector3) => {
      const f = (((uu % 1) + 1) % 1) * LUT,
        i = Math.floor(f);
      return out.copy(pts[i]!).lerp(pts[(i + 1) % LUT]!, f - i);
    };
    const uOf = (p: THREE.Vector3) => {
      let best = 0,
        d = 1e9;
      for (let i = 0; i < LUT; i++) {
        const k = pts[i]!.distanceToSquared(p);
        if (k < d) {
          d = k;
          best = i;
        }
      }
      return best / LUT;
    };
    const fog = new THREE.Fog(0xffffff, 10.5, 23);
    scene.fog = fog;
    const pipeMat = new THREE.MeshBasicMaterial({ toneMapped: false }),
      gateMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 260, phone ? 0.017 : 0.03, 5, true), pipeMat));
    // three gates on the near stretch; a tile gets its tick at the middle one
    const gateU = [uOf(ctrl[1]!), uOf(ctrl[3]!), uOf(ctrl[4]!)],
      tickU = gateU[1]!,
      endU = uOf(ctrl[7]!);
    const gates = new THREE.InstancedMesh(gateFrame(6, phone ? 0.72 : 0.86, phone ? 0.68 : 0.79, 0, 0.07), gateMat, gateU.length);
    gates.frustumCulled = false;
    scene.add(gates);
    gateU.forEach((gu, i) => {
      at(gu, tmp);
      at(gu + 0.004, tmp2);
      mtx.lookAt(tmp, tmp2, scl.set(0, 1, 0));
      quat.setFromRotationMatrix(mtx);
      mtx.compose(tmp, quat, scl.set(1, 1, 1));
      gates.setMatrixAt(i, mtx);
    });
    const tiles = makeTileSet(renderer, n);
    for (let i = 0; i < n; i++) tiles.setMark(i, i * 11 + 4);
    scene.add(tiles.mesh);
    // the tick: an amber disc with the tick cut out of it
    const tickGeo = joinParts([
      [new THREE.CircleGeometry(0.17, 22), null, 0],
      [new THREE.PlaneGeometry(0.05, 0.21), new THREE.Matrix4().makeRotationZ(-0.62).setPosition(0.035, 0.008, 0.004), 1],
      [new THREE.PlaneGeometry(0.05, 0.11), new THREE.Matrix4().makeRotationZ(0.75).setPosition(-0.064, -0.034, 0.004), 1],
    ]);
    const tickU8 = { uDisc: { value: new THREE.Vector3() }, uCut: { value: new THREE.Vector3() } };
    const tickMat = new THREE.ShaderMaterial({
      uniforms: tickU8,
      vertexShader: "attribute float aK; varying float vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform vec3 uDisc, uCut; varying float vK; void main() { gl_FragColor = vec4(mix(uDisc, uCut, step(0.5, vK)), 1.0); }",
    });
    const ticks = new THREE.InstancedMesh(tickGeo, tickMat, n);
    ticks.frustumCulled = false;
    ticks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(ticks);
    let phase = 0;
    return {
      scene,
      camera,
      update(f) {
        phase = (((phase + f.dt * (0.011 + f.speed * 0.000032)) % 1) + 1) % 1; // on its own: one lap in a minute and a half; the scroll gears it up, or back
        // the view sways a little on its own and swings a few degrees over the length of the page
        const ya = lerp(-0.2, 0.2, f.s) + 0.03 * Math.sin(f.T * 0.21),
          xa = lerp(0.1, -0.1, f.s) + 0.02 * Math.cos(f.T * 0.17);
        camera.position.set(10 * Math.sin(ya), 10 * Math.sin(xa), 10 * Math.cos(ya));
        camera.lookAt(0, 0, -1.5);
        for (let i = 0; i < n; i++) {
          const uu = (i / n + phase) % 1;
          at(uu, tmp);
          at(uu + 0.003, tmp2);
          tmp2.sub(tmp).normalize();
          eul.set(0.1 * Math.sin(f.T * 0.8 + i * 1.7), -0.45 * tmp2.z * Math.sign(tmp2.x || 1), 0.16 * tmp2.y * Math.sign(tmp2.x || 1));
          quat2.setFromEuler(eul);
          quat.copy(camera.quaternion).multiply(quat2);
          mtx.compose(tmp, quat, scl.set(ts, ts, ts));
          tiles.mesh.setMatrixAt(i, mtx);
          // ticked from the middle gate until the tile is far behind the page
          const on = uu > tickU && uu < endU ? smooth(tickU, tickU + 0.012, uu) * (1 - smooth(endU - 0.03, endU, uu)) : 0;
          const s = on * (1 + 0.5 * (1 - smooth(tickU, tickU + 0.03, uu))); // it lands a little large, then settles
          tmp2.set(0.41 * ts, 0.41 * ts, 0.1).applyQuaternion(quat).add(tmp);
          mtx.compose(tmp2, quat, scl.set(Math.max(s, 0.0001), Math.max(s, 0.0001), 1));
          ticks.setMatrixAt(i, mtx);
        }
        tiles.mesh.instanceMatrix.needsUpdate = true;
        ticks.instanceMatrix.needsUpdate = true;
      },
      paint(s, a) {
        a *= soft;
        // a gate warms up while a tile goes through it; coloured here, from the ground being drawn (light and dark
        // are drawn one after the other in the same frame)
        gateU.forEach((gu, i) => {
          const d = ((((gu - phase) * n) % 1) + 1) % 1,
            near = Math.min(d, 1 - d);
          setCol(col, fade(s, a, LoopColor.mix(s.tone, s.warm, smooth(0.2, 0.02, near))));
          gates.setColorAt(i, col);
        });
        if (gates.instanceColor) gates.instanceColor.needsUpdate = true;
        setCol(fog.color, s.ground);
        setCol(pipeMat.color, fade(s, a * 0.8));
        tiles.tintAll(fade(s, a));
        setVec(tiles.mat.uniforms.uInk, s.ground);
        setVec(tiles.mat.uniforms.uFogCol, s.ground);
        tiles.mat.uniforms.uFog.value.set(fog.near, fog.far);
        setVec(tickU8.uDisc, fade(s, a, s.warm));
        setVec(tickU8.uCut, s.ground);
      },
    };
  }

  let painting = false,
    withCompanion = false,
    frameInfo = { T: 0, dt: 0, speed: 0, s: 0 };
  function rebuild() {
    if (built) {
      disposeScene(built.scene);
      built = null;
    }
    builds++;
    W = builtW = innerWidth;
    H = builtH = innerHeight;
    const on = tier !== "still" && !noLoop;
    // the canvas paints the page's grounds while the loop is on, and also for the companion alone (it stands on the ground)
    withCompanion = !noLoop && companionFits(W, tier, finePointer());
    painting = on || withCompanion;
    // html.loop-on and html.companion-on are set by the mount (three/mount.client.ts) in the frame the canvas first
    // paints the grounds, so the page never shows a frame with neither its own grounds nor the painted ones
    theme?.clear("loop"); // DARK MODE
    if (!painting) return;
    const made = tones();
    sets = made;
    seen = -1;
    // DARK MODE: on a flip the tones are worked out again (same rule, the new tokens) and written into the same sets,
    // which the loop reads each frame. Nothing is built.
    theme?.follow(
      "loop",
      () => flatTones(tones()),
      (v) =>
        SET_PARTS.forEach(([a, b], i) => {
          for (let j = 0; j < 3; j++) made[a][b][j] = v[i * 3 + j]!;
        }),
      flatTones(made),
    );
    if (on) built = buildPipeline();
  }

  function fit() {
    const w = innerWidth,
      h = innerHeight;
    if (w === W && h === H) return;
    if (toolbarStep(builtW, builtH, w, h, touchNow())) {
      H = h;
      seen = -1; // page.max follows the window
      return;
    }
    rebuild();
  }

  return {
    rebuild,
    fit,
    get builds() {
      return builds;
    },
    get on() {
      return !!built;
    },
    get painting() {
      return painting;
    },
    get companion() {
      return withCompanion;
    },
    get page() {
      return page;
    },
    get tones() {
      return sets;
    },
    get view() {
      return built ? { scene: built.scene, camera: built.camera } : null;
    },
    // once a frame, before anything is drawn
    begin(dt, p, inp) {
      if (inp.tier !== tier) {
        tier = inp.tier;
        rebuild(); // the counts depend on the tier
      }
      fit(); // the track and the counts depend on the window (a toolbar step only moves the page marks)
      if (!painting) return null;
      const y = inp.y,
        rm = inp.rm;
      if (seen !== layoutVersion()) measure(y);
      if (rm) dt = 0; // reduced motion: one still frame
      stepPace(pace, y, dt, !!inp.redraw);
      frameInfo = { T: pace.T, dt, speed: pace.speed, s: rm ? 0.3 : clamp01(y / page.max) };
      if (built) built.update(frameInfo);
      const runTop = page.run - y,
        gx = inp.glass ? GLASS.extra : 0; // with the glass break on, the avatar lands later
      const foot = Math.max(0, Math.min(H, page.foot - y)),
        stage = Math.max(0, Math.min(H, runTop));
      // before the run the loop steps back: it is gone by the time the laptop's page comes up, and returns as the avatar lands
      return rm
        ? { companion: withCompanion, light: 1, dark: p >= 0.99 ? 1 : 0, split: stage, stage, foot }
        : { companion: withCompanion, light: smooth(H * 1.02, H * 1.55, runTop), dark: smooth(0.9 + gx, 0.99 + gx, p), split: p >= 0.1 ? 0 : H, stage, foot };
    },
    // draws it over the whole window; the caller has cleared the ground and set the rows to draw into
    draw(name, amt) {
      if (!built || !sets) return;
      built.paint(sets[name], amt);
      renderer.setViewport(0, 0, W, H);
      built.camera.fov = keepScaleFov(40, H, builtH); // 40: the camera's own (buildPipeline)
      built.camera.aspect = W / H;
      built.camera.updateProjectionMatrix();
      renderer.render(built.scene, built.camera);
    },
    ground(name) {
      return sets ? sets[name].ground : [0, 0, 0];
    },
    dispose() {
      if (built) disposeScene(built.scene);
      built = null;
      unwatch();
    },
  };
}
