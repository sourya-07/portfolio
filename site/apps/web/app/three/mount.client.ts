import { cheer } from "../lib/cheer";
import { mailBoxes } from "../lib/contact/mailBoxes.client";
import { initEnv, reducedMotionNow } from "../lib/env.client";
import { dropGlass } from "../lib/glass";
import { registerTick, type Frame } from "../lib/loop.client";
import { showStillPictures } from "../lib/stillPictures";
import { stageStore, type StageStore } from "../lib/store";
import { createStage, type Stage } from "./stage.client";
import { createFrameMonitor, decideTier, LEVELS, levelOf, readTierInputs, STILL_LEVEL, type Level } from "./tier.client";
import { darkView, sameRect, viewRect, type DarkView, type Rect } from "./views.client";

// Mounts the 3D stage after hydration (imported dynamically by components/Stage.tsx).
// Creates <canvas id="gl"> as the first child of <body> and registers one "draw" tick on the frame
// loop (lib/loop.client.ts), which runs after every page ("dom") tick. Returns unmount().
// Like the demo's tick(), every frame decides what to draw from the rects measured in that frame:
// no observer gating, so a box coming back on screen is drawn in the frame it appears.
// Any error (creation, frame, resize, tier step) drops to Still: the stage is disposed, the canvas
// removed and `body.no3d` added; the page stays readable.

/**
 * Lowest quality reached during this visit (a LEVELS index; higher = lower quality). The level never
 * steps back up, even after a route change brings the visitor back to "/". Includes the level chosen at load.
 */
let visitFloor: Level = 0;
/** The first mount of this visit (phase 6h: the glass flag from the head script is corrected only then). */
let firstMount = true;

const FADE_MS = 300;
/** The cheer's length (the demo's cheerUntil = time + 4). */
const CHEER_MS = 4000;
/** A loader wipe at most this old (ms) when the stage is created still starts the hero hand-off. */
const HANDOFF_LATE_MS = 200;
/**
 * Phase 9a: the first frame waits at most this long (ms) after creation for its shader programs (Stage.ready); then it
 * draws anyway and compiles what is left itself, as every frame did before.
 */
const WARM_MAX_MS = 1000;

function sameDark(a: DarkView | null, b: DarkView | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return sameRect(a.rect, b.rect) && a.p === b.p && a.c === b.c && a.fx === b.fx && a.fy === b.fy;
}

export function mount(store: StageStore = stageStore): () => void {
  const env = initEnv();
  const qs = new URLSearchParams(location.search);
  const debug = qs.get("debug") === "1";
  // test hook: only in dev and test builds, never in the production build
  const forceThrow = import.meta.env.DEV && qs.get("debug") === "throw";
  const html = document.documentElement;
  const log = (msg: string) => {
    if (debug) console.info(`[stage] ${msg}`);
  };

  /** Puts a level's tier and pixel ratio in the store. */
  const apply = (l: Level) => {
    const { tier, pixelRatio } = LEVELS[l];
    store.setState({ tier, pixelRatio, frozen: reducedMotionNow() || tier === "still" });
  };

  let level = Math.max(levelOf(decideTier(readTierInputs(env.tier))), visitFloor) as Level;
  visitFloor = level;
  store.setState({ layout: env.layout, reducedMotion: env.reducedMotion });
  apply(level);
  log(`level ${level} (${LEVELS[level].tier} @ ${LEVELS[level].pixelRatio})`);
  const first = firstMount;
  firstMount = false;
  if (level === STILL_LEVEL) {
    // Phase 6h: the head script (root.tsx) guessed a 3D tier and made the run longer for the glass break; the page
    // as approved for the Still tier has the plain run. Only at the first mount: later the height never changes.
    if (first) dropGlass();
    showStillPictures();
    return () => {};
  }

  const heroEl = document.getElementById("heroWindow");
  let canvas: HTMLCanvasElement | null = null;
  let stage: Stage | null = null;
  let offTick: (() => void) | null = null;
  let lastHero: Rect | null = null,
    lastDark: DarkView | null = null,
    lastY = NaN,
    painted = false,
    withCompanion = false,
    dirty = true,
    drewLast = false,
    shown = false,
    failed = false,
    stopped = false,
    everShown = false,
    warmUntil = 0,
    lastFrame: Frame | null = null, // the last frame of the loop (a theme flip draws once more with its sizes)
    redrawing = false; // that extra draw is running
  const monitor = createFrameMonitor();

  const show = (on: boolean) => {
    if (!canvas || shown === on) return;
    shown = on;
    // hidden while no 3D box is on screen, so the page's own dark ground shows instead of a stale frame
    canvas.style.visibility = on ? "" : "hidden";
    if (on) everShown = true;
    // html.scene: the canvas is mounted and drawing (removed again in teardown)
    if (on) html.classList.add("scene");
  };
  // Phase 6h: html.loop-on (the page's grounds step aside, the canvas paints them) and html.companion-on, set in the
  // frame the canvas first paints them, so no frame shows neither; removed when it stops (teardown).
  const paintClasses = (painting: boolean, companion: boolean) => {
    if (painting === painted && companion === withCompanion) return;
    painted = painting;
    withCompanion = companion;
    html.classList.toggle("loop-on", painting);
    html.classList.toggle("companion-on", companion);
    if (painting) html.dataset.loop = "pipeline";
    else delete html.dataset.loop;
  };

  const onPointerMove = (e: PointerEvent) => store.setState({ pointer: { x: e.clientX, y: e.clientY } });
  const onPointerLeave = () => store.setState((s) => ({ pointer: { x: -9999, y: s.pointer.y } }));
  // Touch: a tap-and-drag moves the tokens like a mouse. Pointer events stop at pointercancel once the
  // browser starts scrolling, so passive touch listeners (which keep firing while the page scrolls)
  // follow the finger; nothing calls preventDefault, so page scrolling is never blocked. When the last
  // finger lifts, the pointer leaves (a touch has no hover) and the tokens spring home.
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) store.setState({ pointer: { x: t.clientX, y: t.clientY } });
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length === 0) onPointerLeave();
  };
  // DARK MODE (phase 6k, K5): lib/theme.client.ts flipped the theme (inside the view transition's update, so the new
  // picture already has the new 3D colours). Nothing is built: the stage sets its colours, fog and lights in place, and a
  // frozen page (reduced motion) draws its one still frame again. The stage also catches a flip it was not told about.
  // The event comes inside the view transition's update callback, so the frame is drawn here and now (not on the next
  // tick): the transition's "new" picture is then taken with the 3D already in its new colours.
  const onTheme = () => {
    if (stopped || !stage) return;
    try {
      stage.applyPalette();
      dirty = true;
      if (lastFrame && everShown) {
        drewLast = false; // this extra draw is not a frame of the loop: the frame monitor does not judge it
        redrawing = true; // nor does the Pipeline loop: its scroll pace is kept (pipeline.client.ts stepPace)
        try {
          draw({ ...lastFrame, ms: 0, dt: 0, fresh: false, resized: false });
        } finally {
          redrawing = false;
        }
      }
    } catch (err) {
      fail(err);
    }
  };
  // M1 hand-off: when the loader's wipe starts while the hero window is on screen (and the scene is
  // not frozen), its first token grows in and springs home. On a first visit the 3D code often arrives
  // just after the wipe began, so a wipe up to HANDOFF_LATE_MS old still plays (see below); anything
  // older is skipped. Nothing ever waits for it.
  const tryHandoff = (wipeAt: number) => {
    const age = performance.now() - wipeAt;
    if (!wipeAt || age > HANDOFF_LATE_MS || !stage || store.getState().frozen || !viewRect(heroEl)) return;
    stage.handoff(Math.max(0, age) / 1000);
  };
  const offWipe = store.subscribe((s, prev) => {
    if (s.loaderWipe && s.loaderWipe !== prev.loaderWipe) tryHandoff(s.loaderWipe);
    if (s.cheerAt && s.cheerAt !== prev.cheerAt && stage) playCheer(s.frozen);
  });
  // cheer (lib/cheer.ts), as the demo: played on the stage's own clock. Frozen (reduced motion), the clock does
  // not run, so the pose is held as one still frame and ended after 4 s by a timer: two still redraws, no motion.
  let cheerTimer: ReturnType<typeof setTimeout> | undefined;
  function playCheer(frozen: boolean) {
    stage?.cheer();
    clearTimeout(cheerTimer);
    cheerTimer = undefined;
    if (!frozen) return;
    dirty = true;
    cheerTimer = setTimeout(() => {
      cheerTimer = undefined;
      stage?.endCheer();
      dirty = true;
    }, CHEER_MS);
  }

  /** Stops drawing and frees everything. The canvas is removed now, or after a fade. */
  function teardown(fade: boolean) {
    stopped = true;
    offTick?.();
    offTick = null;
    window.removeEventListener("pointermove", onPointerMove);
    html.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("touchstart", onTouch);
    window.removeEventListener("touchmove", onTouch);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    document.removeEventListener("themechange", onTheme);
    offWipe();
    clearTimeout(cheerTimer);
    if ((import.meta.env.DEV || import.meta.env.VITE_PROBE) && debug) delete (window as Window & { __stage?: unknown }).__stage;
    html.classList.remove("scene");
    paintClasses(false, false);
    const s = stage,
      c = canvas;
    stage = null;
    canvas = null;
    c?.removeEventListener("webglcontextlost", onContextLost);
    const free = () => {
      try {
        s?.dispose();
      } catch {
        // already lost; nothing more to free
      }
      c?.remove();
    };
    if (fade && c && shown && !reducedMotionNow()) {
      c.style.transition = `opacity ${FADE_MS}ms ease`;
      c.style.opacity = "0";
      setTimeout(free, FADE_MS);
    } else free();
  }

  function toStill() {
    level = STILL_LEVEL;
    visitFloor = STILL_LEVEL;
    apply(STILL_LEVEL);
    showStillPictures();
  }

  function fail(err: unknown) {
    if (failed) return;
    failed = true;
    console.warn("3D is not available here, showing the page without it.", err);
    teardown(false);
    document.body.classList.add("no3d");
    toStill();
    // phase 6h: no 3D at all on this visit (nothing was ever drawn): the approved page without 3D has the plain run.
    // Once something was drawn the run keeps its height (no jump under the reader).
    if (first && !everShown) dropGlass();
  }
  // A lost WebGL context (GPU reset, driver, too many contexts) leaves a blank canvas under the page, whose grounds
  // stepped aside for it (html.loop-on): drop to Still like any other error, so the page's own grounds come back.
  // (no preventDefault: the context is not asked back; the visit stays in the Still tier, as after any error)
  const onContextLost = () => fail(new Error("WebGL context lost"));

  /** One level down. Rebuilds only what differs: the pixel ratio always, the dark scene when the tier changes. */
  function stepTo(next: Level) {
    const from = LEVELS[level];
    log(`frame monitor: level ${level} -> ${next}`);
    if (next === STILL_LEVEL) {
      teardown(false);
      toStill();
      return;
    }
    level = next;
    visitFloor = Math.max(visitFloor, next) as Level;
    apply(next);
    // the hero is the same on every tier, so it is never rebuilt here: its tokens keep their places
    if (LEVELS[next].tier !== from.tier) stage?.rebuildDark();
    stage?.resize();
    dirty = true;
  }

  function draw(f: Frame) {
    if (stopped || !stage) return;
    if (!redrawing) lastFrame = f;
    try {
      if (f.resized) {
        stage.resize();
        dirty = true;
      }
      if (f.fresh) monitor.reset();
      // phase 9a: the first frame waits (canvas still hidden, the page's own grounds showing, as before the 3D code
      // arrived) until its programs are compiled in the background, or WARM_MAX_MS. Only before the first frame:
      // once anything is drawn this never holds a frame again (nor after a rebuild or a tier step).
      if (!everShown && !stage.ready && performance.now() < warmUntil) return;
      // The frame monitor judges the previous drawn frame (f.ms is the time it took). A step is applied
      // here, before this frame's draw, because its resize clears the canvas: no blank frame in between.
      if (drewLast && !f.fresh && !store.getState().frozen) {
        const next = monitor.sample(f.ms, level);
        if (next !== null) {
          stepTo(next);
          if (stopped || !stage) return;
        }
      }
      drewLast = false;
      const hero = viewRect(heroEl, f.H);
      const dark = darkView();
      // phase 6h: while the canvas paints the page's grounds (the Pipeline loop) it draws every frame, 3D box or not
      const painting = stage.painting;
      if (!hero && !dark && !painting) {
        // nothing 3D on screen: skip the draw call, keep the loop
        show(false);
        monitor.reset();
        lastHero = lastDark = null;
        return;
      }
      const s = store.getState();
      // frozen (reduced motion): nothing moves, so draw again only when a box moved, the page scrolled under the
      // painted grounds, or the stage changed (or the glass's reduced-motion dip is still running)
      if (s.frozen && !dirty && shown && !stage.fading && sameRect(hero, lastHero) && sameDark(dark, lastDark) && (!painting || s.scroll.y === lastY)) return;
      // the sent message's token (phase 8) works from the page boxes of this frame, only while it is placed
      // (a new send, resting, flying, settling back); once it drifts or is gone the page is not measured
      if (s.mail && dark && !s.frozen && stage.mailWantsBoxes()) {
        const b = mailBoxes();
        stage.mailInput(b.card, b.avoid, f.W, f.H);
      }
      // the run's progress also when its box is not on screen: the loop steps back and returns with it
      stage.frame(s.frozen ? 0 : f.dt, hero, dark?.rect ?? null, dark?.p ?? s.scroll.run, dark?.c ?? 0, dark?.fx ?? 1, dark?.fy ?? 1, redrawing);
      paintClasses(stage.painting, stage.companion);
      lastY = s.scroll.y;
      lastHero = hero;
      lastDark = dark;
      dirty = false;
      drewLast = true;
      show(true);
    } catch (err) {
      fail(err);
    }
  }

  try {
    canvas = document.createElement("canvas");
    canvas.id = "gl";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.visibility = "hidden";
    canvas.addEventListener("webglcontextlost", onContextLost);
    document.body.prepend(canvas);
    if (forceThrow) throw new Error("debug=throw: forced error in stage creation");
    stage = createStage(canvas, store, { seed: env.seed ?? 7 });
    warmUntil = performance.now() + WARM_MAX_MS;
  } catch (err) {
    fail(err);
    return () => {};
  }
  // the wipe may have begun while the 3D code was still loading
  tryHandoff(store.getState().loaderWipe);

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  // pointerleave does not bubble and window is never its target, so the demo's window listener never
  // fired; on the root element it fires when the pointer leaves the page
  html.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("touchstart", onTouch, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  document.addEventListener("themechange", onTheme);
  offTick = registerTick(draw, "draw");
  // checks only (`?debug=1` in dev builds and builds made with VITE_PROBE=1; the real build drops this code):
  // the capture scripts read the frame counter and the avatar's box, and call cheer()
  if ((import.meta.env.DEV || import.meta.env.VITE_PROBE) && debug) {
    (window as Window & { __stage?: unknown }).__stage = { cheer: () => cheer(store), probe: () => stage?.probe?.() ?? null };
  }

  return () => {
    if (!stopped) teardown(true);
  };
}
