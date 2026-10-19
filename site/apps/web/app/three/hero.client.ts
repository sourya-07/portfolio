import * as THREE from "three";
import { buildAvatar, type Avatar } from "./avatar.client";
import { lights } from "./lights.client";
import { lerp, rnd } from "./math.client";
import type { Theme3D } from "./theme3d.client";
import { buildToken, tokenKind, wobble, type Palette } from "./tokens.client";

// The hero scene: buildHero() from design/demo/src/scene.js with its small token solver
// (soft push apart, pointer force, keep-out around the avatar). Keep the behaviour and the numbers.
// One addition (PLAN 1.1 row M1, our version; the demo has no loader hand-off): handoff() makes the
// first token grow from scale 0 at the window's centre-left and spring to its home over INTRO_S.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SceneInputs {
  pointer: { x: number; y: number };
  frozen: boolean;
}

export interface HeroOptions {
  tier: "high" | "medium";
  /** Seed for the token layout; the demo uses 7. */
  seed: number;
  /** Read once per frame (pointer and frozen). */
  read: () => SceneInputs;
  /** DARK MODE (K5): the stage's Theme3D; the lights and the avatar's and tokens' colours then follow the theme in place. */
  theme?: Theme3D;
}

export interface HeroScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(t: number, dt: number, rect: Rect): void;
  /**
   * The loader's wipe began `ageS` seconds ago: the first token waits until INTRO_DELAY_S after the wipe
   * began (so the loader no longer covers its start), then grows and springs home over INTRO_S.
   */
  handoff(ageS?: number): void;
  /** The avatar and the token groups: the companion (phase 6h) draws this avatar a second time, without the tokens. */
  av: Avatar;
  tokens: readonly THREE.Group[];
}

/** Length of the loader hand-off (M1), in seconds. */
export const INTRO_S = 0.6;
/** The hand-off starts this long after the wipe begins (the wipe uncovers the window from the left). */
export const INTRO_DELAY_S = 0.1;
const TOKEN_SCALE = 1.18;
/** easeOutBack: overshoots a little and settles, so the token reads as springing into place. */
const easeOutBack = (k: number) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};

interface Token {
  g: THREE.Group;
  home: THREE.Vector3;
  p: THREE.Vector3;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  r: number;
  a: number;
  b: number;
  c: number;
  side: number;
}

export function buildHero(pal: Palette, opts: HeroOptions): HeroScene {
  const tmp = new THREE.Vector3();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 2, 0.1, 60);
  lights(scene, pal, pal.rim ?? pal.accent, "hero", opts.theme); // DARK MODE: pal.rim is the accent in light
  const av = buildAvatar();
  scene.add(av.root);
  // 10 on every tier: on phones the demo showed 10, and the owner's no-downgrade rule wins over PLAN 2.7's "fewer tokens"; Medium saves on pixel ratio and the tunnel instead.
  const n = 10;
  const tokens: Token[] = [];
  const R = rnd(opts.seed);
  for (let i = 0; i < n; i++) {
    const g = buildToken(tokenKind(i), pal);
    scene.add(g);
    tokens.push({
      g,
      home: new THREE.Vector3(),
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      spin: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.9),
      r: 0.46,
      a: R(),
      b: R(),
      c: R(),
      side: i % 2 ? 1 : -1,
    });
    g.scale.setScalar(TOKEN_SCALE);
  }
  let lastAspect = 0,
    halfW = 1;
  // loader hand-off state: pending until the next update, then running from introT0 (stage time)
  let introPending = false,
    introAge = 0,
    introOn = false,
    introT0 = 0;
  const introFrom = new THREE.Vector3();
  function layout(aspect: number) {
    if (Math.abs(aspect - lastAspect) < 0.02) return;
    lastAspect = aspect;
    const narrow = aspect < 1.15;
    const visH = narrow ? 4.3 : 3.15;
    const dist = visH / 2 / Math.tan((32 * Math.PI) / 180 / 2);
    camera.position.set(0, 0.2, dist);
    camera.lookAt(0, 0.2, 0);
    halfW = (visH * aspect) / 2;
    for (const t of tokens) {
      if (narrow) t.home.set(t.side * lerp(0.55, Math.max(0.7, halfW - 0.3), t.a), lerp(-1.75, 1.95, t.b), lerp(-0.8, 0.5, t.c));
      else t.home.set(t.side * lerp(1.0, Math.max(1.3, halfW - 0.45), t.a), lerp(-1.05, 1.25, t.b), lerp(-0.9, 0.6, t.c));
      if (t.p.lengthSq() === 0) t.p.copy(t.home);
    }
  }
  const ptr = new THREE.Vector3(),
    ray = new THREE.Raycaster(),
    ndc = new THREE.Vector2();
  function update(t: number, dt: number, rect: Rect) {
    layout(rect.w / rect.h);
    const { pointer, frozen } = opts.read();
    const px = pointer.x,
      py = pointer.y;
    const inside = px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h && !frozen;
    ndc.set(((px - rect.x) / rect.w) * 2 - 1, -(((py - rect.y) / rect.h) * 2 - 1));
    if (inside) {
      ray.setFromCamera(ndc, camera);
      const k = -ray.ray.origin.z / ray.ray.direction.z;
      ptr.copy(ray.ray.origin).addScaledVector(ray.ray.direction, k);
    }
    av.pose({ idle: 1 }, t, inside ? ndc.x : Math.sin(t * 0.4) * 0.25, inside ? ndc.y : 0);
    const step = Math.min(dt, 0.033);
    if (introPending) {
      introPending = false;
      introT0 = t + INTRO_DELAY_S - introAge;
      introOn = true;
      // the window's centre-left, on the tokens' plane (the camera looks at y 0.2)
      introFrom.set(-halfW * 0.5, 0.2, 0);
    }
    for (let i = 0; i < tokens.length; i++) {
      const a = tokens[i]!;
      if (i === 0 && introOn) {
        const k = (t - introT0) / INTRO_S;
        if (k < 1) {
          const e = easeOutBack(Math.max(0, k));
          a.p.lerpVectors(introFrom, a.home, e);
          a.v.set(0, 0, 0);
          a.g.position.copy(a.p);
          a.g.scale.setScalar(Math.max(1e-4, TOKEN_SCALE * e));
          wobble(a.g, t, i, 0);
          continue;
        }
        introOn = false;
        a.g.scale.setScalar(TOKEN_SCALE);
      }
      tmp.copy(a.home).sub(a.p).multiplyScalar(1.5);
      tmp.y += Math.sin(t * 0.7 + i * 1.7) * 0.12;
      tmp.x += Math.cos(t * 0.5 + i) * 0.08;
      if (inside) {
        const dx = a.p.x - ptr.x,
          dy = a.p.y - ptr.y,
          d = Math.hypot(dx, dy) || 0.001;
        if (d < 1.25) {
          const f = (1.25 - d) * 11;
          tmp.x += (dx / d) * f;
          tmp.y += (dy / d) * f;
        } else {
          tmp.x -= dx * 0.16;
          tmp.y -= dy * 0.16;
        }
      }
      for (let j = 0; j < tokens.length; j++) {
        if (j === i) continue;
        const b = tokens[j]!;
        const dx = a.p.x - b.p.x,
          dy = a.p.y - b.p.y,
          dz = a.p.z - b.p.z,
          d = Math.hypot(dx, dy, dz) || 0.001,
          min = a.r + b.r + 0.06;
        if (d < min) {
          const f = (min - d) * 16;
          tmp.x += (dx / d) * f;
          tmp.y += (dy / d) * f;
          tmp.z += (dz / d) * f;
        }
      }
      if (Math.abs(a.p.x) < 0.72 && a.p.y < 1.6) tmp.x += Math.sign(a.p.x || a.side) * (0.72 - Math.abs(a.p.x)) * 12;
      a.v.addScaledVector(tmp, step);
      a.v.multiplyScalar(Math.pow(0.05, step));
      a.p.addScaledVector(a.v, step);
      a.g.position.copy(a.p);
      wobble(a.g, t, i, a.v.length() * 0.35);
    }
  }
  opts.theme?.adopt("hero", scene); // DARK MODE: the avatar's and the tokens' colours follow the theme in place
  return {
    scene,
    camera,
    update,
    av,
    tokens: tokens.map((tk) => tk.g),
    handoff(ageS = 0) {
      introPending = true;
      introAge = ageS;
    },
  };
}
