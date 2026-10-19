import * as THREE from "three";
import type { HeroScene, Rect } from "./hero.client";
import { lerp, smooth } from "./math.client";
import type { PageMarks } from "./pipeline.client";
import { DARK3D, type Theme3D } from "./theme3d.client";
import { LoopColor, makeTileSet, type TileSet } from "./tiles.client";
import type { Palette } from "./tokens.client";

// The companion (phase 6h): createCompanion() from the demo's companion.js (final picks). Keep the behaviour and the
// numbers. After the hero the avatar stays with the visitor, small, in the left margin. It is the hero window's own
// avatar, drawn a second time into the strip left of the text (no second model, no second scene): it waves at About,
// juggles three tiles at What I do, walks at Experience, points at the cards at Projects and types at Skills. Which act
// it plays comes from the scroll alone, and one act eases into the next. A few seconds after the scrolling stops it
// settles into standing, breathing and blinking, so nothing waves beside text that is being read. It leaves before the
// run: the run and the contact scene have the avatar themselves. Reduced motion: it holds each act's pose (no walking).
// Shown only where it fits (pipeline.client.ts companionFits: a mouse, a margin of 64 px or more, never Still).

export const COMPANION = {
  acts: { about: "wave", areas: "juggle", experience: "walk", projects: "point", skills: "desk" } as Record<string, string>,
  /** Seconds after the last scroll before it settles. */
  rest: 3.5,
} as const;

/** "Draw this scene into this rectangle, on top of what is there." */
export type DrawOver = (rect: Rect, scene: THREE.Scene, camera: THREE.Camera) => void;

export interface CompanionInput {
  hero: HeroScene;
  pal: Palette;
  page: PageMarks;
  /** Page scroll (CSS px), from the frame loop. */
  y: number;
  t: number;
  dt: number;
  W: number;
  H: number;
  rm: boolean;
  draw: DrawOver;
}

export interface Companion {
  draw(i: CompanionInput): void;
  /** How far it is in, 0..1, after the last draw (checks). */
  readonly here: number;
}

export function createCompanion(renderer: THREE.WebGLRenderer, theme?: Theme3D): Companion {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  cam.position.set(0, 0, 9);
  const mtx = new THREE.Matrix4(),
    quat = new THREE.Quaternion(),
    eul = new THREE.Euler(),
    pos = new THREE.Vector3(),
    scl = new THREE.Vector3();
  const rect: Rect = { x: 0, y: 0, w: 1, h: 1 },
    TAU = Math.PI * 2,
    UP = new THREE.Vector3(0, 1, 0),
    TURN = 0.32,
    turnQ = new THREE.Quaternion().setFromAxisAngle(UP, TURN);
  let tiles: TileSet | null = null,
    home: THREE.Scene | null = null,
    busy = 1,
    lastMove = -99,
    step = 0,
    lastY = NaN,
    here = 0;
  // three small tiles: juggled at What I do, and one lies under the hands as the keyboard at Skills
  function props(hero: HeroScene, pal: Palette): TileSet {
    if (home === hero.scene && tiles) return tiles;
    home = hero.scene;
    const set = makeTileSet(renderer, 3);
    for (let i = 0; i < 3; i++) set.setMark(i, [0, 3, 6][i]!); // Python, React, FastAPI
    const C = LoopColor,
      field = C.parse(pal.field),
      ink = C.parse(pal.ink);
    set.tintAll(field);
    const k = C.mix(field, ink, 0.8);
    set.mat.uniforms.uInk.value.set(k[0], k[1], k[2]);
    // DARK MODE (K5, demo companion.js): the tiles' tone and the ink of their marks follow the palette in place. The
    // tiles are not lit by the scene's lamps, so in dark they are turned down a little to sit with the avatar (DARK3D.tile).
    if (theme) {
      theme.clear("companion");
      theme.follow(
        "companion",
        () => {
          const p = theme.pal,
            g = DARK3D.tile[theme.dark() ? "dark" : "light"],
            f = C.parse(p.field).slice(0, 3),
            m = C.mix(f, C.parse(p.ink), 0.8);
          return g < 1 ? f.concat(m).map((x) => x * g) : f.concat(m);
        },
        (v) => {
          set.tintAll(v);
          set.mat.uniforms.uInk.value.set(v[3]!, v[4]!, v[5]);
        },
        field.slice(0, 3).concat(k),
      );
    }
    set.mesh.visible = false;
    hero.scene.add(set.mesh);
    return (tiles = set);
  }
  return {
    get here() {
      return here;
    },
    draw({ hero, pal, page, y, t, dt, W, H, rm, draw }) {
      const pad = Math.max(W * 0.05, 24),
        ss = page.sections;
      // it comes in from the left edge as the hero leaves, and goes the same way before the run's page comes up
      here = smooth(0.42 * H, 0.9 * H, y) * (1 - smooth(page.run - 1.6 * H, page.run - 1.1 * H, y));
      if (Number.isNaN(lastY)) lastY = y;
      if (y !== lastY) {
        if (!rm) step += (y - lastY) / 34;
        lastMove = t;
        lastY = y;
      }
      if (here < 0.004) return;
      const tl = props(hero, pal);
      // settles a few seconds after the last scroll (with reduced motion it simply holds each act's pose)
      const want = rm || t - lastMove < COMPANION.rest ? 1 : 0;
      busy = rm ? 1 : busy + (want - busy) * Math.min(1, dt * (want ? 6 : 1.6));
      // how much of each act, from where the page is: an act fades in as its section's top passes the middle of the
      // screen and fades out as the next section's does
      const w: Record<string, number> = { idle: 0.0001 };
      let acting = 0;
      for (let i = 0; i < ss.length; i++) {
        let a = COMPANION.acts[ss[i]![0]];
        if (!a) continue;
        if (a === "walk" && rm) a = "idle"; // reduced motion: no walking
        const next = ss[i + 1];
        const k = smooth(ss[i]![1] - 0.62 * H, ss[i]![1] - 0.22 * H, y) * (next ? 1 - smooth(next[1] - 0.62 * H, next[1] - 0.22 * H, y) : 1) * busy;
        if (k > 0.001) {
          w[a] = (w[a] || 0) + k;
          acting += k;
        }
      }
      w.idle! += Math.max(0, 1 - acting);
      const jug = w.juggle || 0,
        desk = w.desk || 0,
        point = w.point || 0;
      // the rectangle: the left margin, standing on the bottom edge. The avatar is 2.27 units tall; the strip also
      // holds the tiles above its head and the hand that points.
      const px = Math.min(170, pad * 1.4) / 2.27,
        top = 1.8,
        bottom = -1.03,
        left = -0.62;
      rect.w = pad;
      rect.h = Math.round((top - bottom) * px);
      rect.x = 0;
      rect.y = H - 14 - rect.h;
      cam.left = left;
      cam.right = left + pad / px;
      cam.top = top;
      cam.bottom = bottom;
      cam.updateProjectionMatrix();
      // pose it: it looks toward the page, and at the cards while it points
      const av = hero.av,
        blink = rm ? 0 : t % 3.7 < 0.15 ? Math.sin((Math.PI * (t % 3.7)) / 0.15) : 0;
      av.pose(w, t, lerp(0.5, 1, point), 0.12 * jug * Math.sin(t * 2.8) + 0.1 * jug, { step, blink });
      // turned a little toward the page; while it waves it stands a step to the right, so the raised arm stays on the screen
      av.root.position.set((1 - here) * -1.9 + 0.38 * (w.wave || 0), 0, 0);
      av.root.rotation.set(0, TURN, 0);
      // the tiles
      for (let i = 0; i < 3; i++) {
        const s = (t * 0.8 + i / 3) % 1,
          sj = smooth(0.25, 0.8, jug),
          sd = i === 0 ? smooth(0.25, 0.8, desk) : 0;
        if (sj > sd) {
          pos.set(0.36 * Math.cos(TAU * s), 0.86 + 0.72 * Math.abs(Math.sin(TAU * s)), 0.5);
          eul.set(0.3, t * 2 + i * 2, t * 1.7 + i);
          scl.setScalar(0.3 * sj);
        } else {
          pos.set(0, 0.33, 0.56);
          eul.set(-1.2, 0, 0);
          scl.set(0.86 * sd, 0.4 * sd, 0.4 * sd);
        }
        if (scl.x < 0.001) scl.setScalar(0.0001);
        // the tiles are placed in the avatar's own space, so they turn and slide with it
        pos.applyAxisAngle(UP, TURN);
        pos.x += av.root.position.x;
        quat.setFromEuler(eul).premultiply(turnQ);
        mtx.compose(pos, quat, scl);
        tl.mesh.setMatrixAt(i, mtx);
      }
      tl.mesh.instanceMatrix.needsUpdate = true;
      // draw: only the avatar and its tiles, none of the hero's tokens
      for (const g of hero.tokens) g.visible = false;
      tl.mesh.visible = true;
      draw(rect, hero.scene, cam);
      tl.mesh.visible = false;
      for (const g of hero.tokens) g.visible = true;
      av.root.position.set(0, 0, 0);
      av.root.rotation.set(0, 0, 0);
    },
  };
}
