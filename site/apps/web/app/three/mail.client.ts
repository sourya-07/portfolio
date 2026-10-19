import * as THREE from "three";
import { covers, curveOf, driftClear, landingSpot, planFlight, planPath, pointOn, restSpot, type Box, type PathPlan, type Pt, type Scene2D } from "../lib/contact/mailPath";
import type { MailState } from "../lib/store";
import type { Rect } from "./hero.client";
import { lerp } from "./math.client";
import type { Theme3D } from "./theme3d.client";
import { buildToken, wobble, type Palette } from "./tokens.client";

// The sent message as a 3D token (brief 8 item 5; PLAN 2.2, 2.3 row 7). Our version: the demo has no such
// token. Drawn only while the 3D stage runs (never Still, never under reduced motion).
//
// The canvas is behind the page, so wherever the token would pass behind the card, the links, the heading or
// the header it would vanish (a glitch). It only ever shows, moves or settles where it is clear
// (lib/contact/mailPath.ts), and otherwise does less; the DOM tracker always tells the whole story:
// - On the 202 the mail token (the existing envelope kind and its materials) grows from scale 0 with the
//   hero hand-off's easeOutBack over 0.5 s, in open space beside the form card. Rule (a): only if that rest
//   spot is on screen and clear; else no token for this send. The spot is worked out again every frame
//   while it rests (scroll, resize, the card's height animation); when none is left it is hidden at once
//   (as when the page moves over it while it lingers at the landing spot).
// - received: hovers with a slow bob. sending: rule (b), decided when Sending starts: if the landing spot
//   beside the avatar is clear and on screen and a clear path leads there, it travels that curve while
//   turning one full turn (88 % in 700 ms, the shortest Sending, then creeping on while Sending lasts);
//   else it stays at rest and turns there.
// - sent: it lands beside the avatar (0.35 s) and glows briefly in the accent. Rule (c): it joins the
//   drifting contact tokens only if that spot is clear by the drift's swing too (then it is scenery like
//   them, the cheer's fast wobble included, until the visitor leaves the page or presses "Send another");
//   else it shrinks away 0.3 s after the glow. Grounded at rest (no flight), it glows there and shrinks away.
// - delayed / saved / lost: it settles back beside the card (700 ms, along a clear path, else it is hidden
//   at once) and dims slightly; no cheer. Sending and sent undo the dim.
// - "Send another": it shrinks away in 0.3 s.
/** The token's plane while it is beside the card or flying (in front of the avatar at z 0). */
const Z_FLY = 0.3;
/** Its depth once it drifts with the others (inside their -3.4..-1.2 band). */
const Z_DRIFT = -1.6;
/** The drifting tokens' middle: scale 0.8 + 0.5 * 0.5 at z lerp(-3.4, -1.2, 0.5). */
const DRIFT_SCALE = 1.05,
  DRIFT_Z = -2.3;
/** The envelope's extent with its wobble (world units at scale 1): its box on screen. */
const TOKEN_EXTENT = 0.62;
const GROW_S = 0.5,
  MOVE_S = 0.7,
  LAND_S = 0.35,
  JOIN_DELAY_S = 0.5,
  JOIN_S = 1.2,
  LEAVE_S = 0.3,
  DIM_S = 0.5,
  DIM_TO = 0.62,
  GLOW_S = 0.9;
const T20 = Math.tan((20 * Math.PI) / 180);

/** easeOutBack, as the hero hand-off (three/hero.client.ts). */
const easeOutBack = (k: number) => {
  const c1 = 1.70158,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
};

/** A CSS cubic-bezier timing function (x1, y1, x2, y2), solved for x by bisection. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const bx = (t: number) => 3 * x1 * t * (1 - t) * (1 - t) + 3 * x2 * t * t * (1 - t) + t * t * t;
  const by = (t: number) => 3 * y1 * t * (1 - t) * (1 - t) + 3 * y2 * t * t * (1 - t) + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0,
      hi = 1,
      t = x;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      if (bx(t) < x) lo = t;
      else hi = t;
    }
    return by(t);
  };
}
/** --ease-a: cubic-bezier(0.4, 0, 0.1, 1). */
export const easeA = cubicBezier(0.4, 0, 0.1, 1);
/** --ease-b: cubic-bezier(0.35, 0, 0, 1). */
export const easeB = cubicBezier(0.35, 0, 0, 1);
const k01 = (v: number) => Math.min(1, Math.max(0, v));

export interface MailInput {
  state: MailState | null;
  /** The form card's box in CSS px, or null when it is not on the page. */
  card: Box | null;
  /** Page boxes the token must not cover (heading lines, sub lines, links, header controls). */
  avoid: readonly Box[];
  /** Window size in CSS px. */
  W: number;
  H: number;
}

export interface MailFrame {
  /** The stage clock (s). */
  t: number;
  camZ: number;
  lookY: number;
  /** View width / height. */
  aspect: number;
  /** The dark view's rect in CSS px. */
  rect: Rect;
  avatar: THREE.Object3D;
  /** The avatar's box in its own space (rest pose, scale 1). */
  avatarBox: THREE.Box3;
  /** How far the contact scene is shown (the drift tokens' `on`). */
  on: number;
  /** The drift tokens' narrow-screen factor. */
  narrowF: number;
  cheering: boolean;
  /** Nothing moves (reduced motion): the token is not drawn. */
  frozen: boolean;
}

export interface MailProbe {
  phase: Phase;
  /** The token's box on screen (CSS px), or null when it is not drawn. */
  box: Box | null;
  plan: PathPlan | null;
  rest: Pt | null;
  land: Pt | null;
  /** Why the token does less for this send: "rest" (rule a: no token), "flight" (rule b: stayed at rest), "drift" (rule c: did not join), "gone" (its spot or its way back was covered: hidden at once), or null. */
  skip: "rest" | "flight" | "drift" | "gone" | null;
}

/**
 * none: not drawn. rest: beside the card. spin: at rest, turning (Sending without a flight). travel / land:
 * along the path. join / drift: with the drifting tokens. linger: glowing in place before it shrinks away.
 * back: settling back to rest. leave: shrinking away.
 */
type Phase = "none" | "rest" | "spin" | "travel" | "land" | "join" | "drift" | "linger" | "back" | "leave";

/** The phases that work out spots from the page boxes (the stage reads the boxes only then). */
const BOX_PHASES: ReadonlySet<Phase> = new Set<Phase>(["rest", "spin", "travel", "land", "back", "linger"]);

export interface MailToken {
  setInput(i: MailInput): void;
  /** True when the next update needs this frame's page boxes (a new send, or a phase that places the token). */
  wantsBoxes(state: MailState | null): boolean;
  update(f: MailFrame): void;
  probe(): MailProbe;
}

export function createMailToken(scene: THREE.Scene, pal: Palette, theme?: Theme3D): MailToken {
  const g = buildToken("mail", pal);
  g.visible = false;
  scene.add(g);
  const mats: { m: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) {
      o.material.emissive.set(pal.accent);
      o.material.emissiveIntensity = 0;
      mats.push({ m: o.material, base: o.material.color.clone() });
    }
  });
  // DARK MODE (K5): each frame copies its colours from `base`, so that is what follows the theme (paper, mint, amber)
  if (theme) for (const x of mats) theme.adoptColor("run", x.base);

  let input: MailInput = { state: null, card: null, avoid: [], W: 1, H: 1 };
  let seq = -1,
    stage: MailState["stage"] | null = null,
    phase: Phase = "none",
    fresh = false, // a new send whose rest spot is not decided yet (rule a, on its first frame with boxes)
    lingerAtRest = false, // lingering at the rest spot (grounded) rather than at the landing spot
    skip: MailProbe["skip"] = null,
    t0 = 0, // start of the current phase
    tGrow = 0,
    tGlow = -99,
    dimFrom = 1,
    dimTo = 1,
    tDim = 0,
    u = 0, // progress along the path
    uFrom = 0,
    from: Pt = { x: 0, y: 0 },
    cur: Pt | null = null,
    plan: PathPlan | null = null,
    backPlan: PathPlan | null = null, // the way back to rest (delayed / saved / lost), chosen on the first back frame
    rest: Pt | null = null,
    land: Pt | null = null,
    lastBox: Box | null = null;
  const landLocal = new THREE.Vector3(),
    homeLocal = new THREE.Vector3(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3();

  function dim(target: number, t: number) {
    const now = dimNow(t);
    dimFrom = now;
    dimTo = target;
    tDim = t;
  }
  function dimNow(t: number) {
    return lerp(dimFrom, dimTo, easeA(k01((t - tDim) / DIM_S)));
  }

  function start(p: Phase, t: number) {
    phase = p;
    t0 = t;
    if (p === "travel") {
      plan = null; // rule (b) is decided on the first travel frame, from the boxes of that frame
      u = 0;
    }
    if (p === "back") backPlan = null;
  }

  /** Gone at once (no shrink): its spot is covered by the page, so it must not be seen there for a moment more. */
  function vanish(why: MailProbe["skip"]) {
    skip = why;
    phase = "none";
    g.visible = false;
    lastBox = null;
    for (const x of mats) {
      x.m.color.copy(x.base);
      x.m.emissiveIntensity = 0;
    }
  }

  /** Shrinks away from where it is (0.3 s); nothing more for this send. */
  function leave(t: number, why: MailProbe["skip"] = null) {
    if (why) skip = why;
    if (phase === "none" || phase === "leave") return;
    start("leave", t);
  }

  /** Reacts to a new send or a new shown stage. */
  function follow(t: number) {
    const s = input.state;
    if (!s) {
      leave(t);
      fresh = false;
      seq = -1;
      stage = null;
      return;
    }
    if (s.seq !== seq) {
      // a new message: it grows in beside the card once its rest spot is decided (rule a)
      seq = s.seq;
      stage = s.stage;
      skip = null;
      tGlow = -99;
      dimFrom = dimTo = 1;
      u = 0;
      plan = null;
      cur = null;
      rest = land = null;
      landLocal.set(0, 0, 0);
      // a scene rebuilt mid-send that first sees Sent (or later) shows nothing: the tracker has it all
      if (s.stage === "sent") {
        phase = "none";
        fresh = false;
        return;
      }
      phase = "none";
      fresh = true;
      return;
    }
    if (s.stage === stage) return;
    stage = s.stage;
    if (phase === "none" || phase === "leave") return;
    if (s.stage === "sending") {
      dim(1, t);
      if (phase === "rest" || phase === "back") start("travel", t);
    } else if (s.stage === "sent") {
      dim(1, t);
      if ((phase === "travel" && plan) || phase === "back") {
        uFrom = u;
        start("land", t);
      } else if (phase === "rest" || phase === "spin" || phase === "travel") {
        // grounded (no flight): it glows where it is, then shrinks away
        tGlow = t;
        lingerAtRest = true;
        start("linger", t);
      }
    } else if (s.stage === "delayed" || s.stage === "saved" || s.stage === "lost") {
      if (phase === "travel" || phase === "land") {
        from = cur ?? from;
        start("back", t);
      } else if (phase === "spin") start("rest", t);
      dim(DIM_TO, t);
    }
  }

  return {
    setInput(i) {
      input = i;
    },
    wantsBoxes(state) {
      return (state !== null && state.seq !== seq) || fresh || BOX_PHASES.has(phase);
    },
    probe() {
      return { phase, box: g.visible ? lastBox : null, plan, rest, land, skip };
    },
    update(f) {
      const { t, camZ, lookY, aspect, rect } = f;
      follow(t);
      if (f.frozen || f.on <= 0.01) {
        g.visible = false;
        lastBox = null;
        if (phase === "leave") phase = "none";
        return;
      }
      // screen <-> world on a plane z (the camera looks straight down -z from (0, lookY, camZ), fov 40)
      const toWorld = (p: Pt, z: number, out: THREE.Vector3) => {
        const nx = ((p.x - rect.x) / rect.w) * 2 - 1,
          ny = 1 - ((p.y - rect.y) / rect.h) * 2,
          d = camZ - z;
        return out.set(nx * d * T20 * aspect, lookY + ny * d * T20, z);
      };
      const toScreen = (x: number, y: number, z: number): Pt => {
        const d = camZ - z;
        return { x: rect.x + ((x / (d * T20 * aspect) + 1) / 2) * rect.w, y: rect.y + ((1 - (y - lookY) / (d * T20)) / 2) * rect.h };
      };
      // the drift tokens' middle size on screen, at any depth
      const sizeAt = (z: number) => (DRIFT_SCALE * f.narrowF * (camZ - z)) / (camZ - DRIFT_Z);
      const pxPerUnit = rect.h / (2 * (camZ - Z_DRIFT) * T20); // at the drift's depth
      const tokPx = ((TOKEN_EXTENT * DRIFT_SCALE * f.narrowF) / (2 * (camZ - DRIFT_Z) * T20)) * rect.h;
      const ap = f.avatar.position,
        as = f.avatar.scale.x;

      // the page boxes are read only while a phase places the token
      let s2: Scene2D | null = null;
      if (fresh || BOX_PHASES.has(phase)) {
        // the avatar's box on screen, from its rest-pose box (stable while the arm waves)
        const bb = f.avatarBox;
        let avBox: Box | null = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
        for (let i = 0; i < 8; i++) {
          const q = toScreen(ap.x + (i & 1 ? bb.max.x : bb.min.x) * as, ap.y + (i & 2 ? bb.max.y : bb.min.y) * as, ap.z + (i & 4 ? bb.max.z : bb.min.z) * as);
          avBox.left = Math.min(avBox.left, q.x);
          avBox.right = Math.max(avBox.right, q.x);
          avBox.top = Math.min(avBox.top, q.y);
          avBox.bottom = Math.max(avBox.bottom, q.y);
        }
        if (!Number.isFinite(avBox.left)) avBox = null;
        if (input.card) s2 = { W: input.W, H: input.H, card: input.card, avatar: avBox, avoid: input.avoid, tok: tokPx };
      }

      if (fresh) {
        if (!s2) {
          g.visible = false;
          lastBox = null;
          return; // no boxes yet: decide on a later frame
        }
        fresh = false;
        rest = restSpot(s2);
        if (stage === "sent") {
          phase = "none"; // Sent came before the first frame with boxes: no token now (the tracker has it all)
        } else if (!rest) {
          skip = "rest"; // rule (a): no clear spot on screen, no token for this send
          phase = "none";
        } else {
          tGrow = t;
          start(stage === "sending" ? "travel" : "rest", t);
          if (stage === "delayed" || stage === "saved" || stage === "lost") dim(DIM_TO, t - DIM_S);
        }
      }
      if (phase === "none") {
        g.visible = false;
        lastBox = null;
        return;
      }

      // the rest spot follows the page while the token is beside the card; with no clear spot left it goes
      if (s2 && (phase === "rest" || phase === "spin" || phase === "back" || (phase === "linger" && lingerAtRest))) {
        const r = restSpot(s2);
        if (r) {
          rest = r;
          if (phase === "linger") cur = r;
        } else vanish("gone");
      }
      // lingering at the landing spot: if the page moved under it, it goes at once (hidden, not shrinking behind the page)
      if (s2 && phase === "linger" && !lingerAtRest && cur && covers(cur, s2)) vanish("gone");
      // the way back to rest must be clear too (rule b's test, the other way); else it goes at once
      if (s2 && phase === "back" && !backPlan && rest) {
        backPlan = planPath(from, rest, s2);
        if (!backPlan) vanish("gone");
      }
      if ((phase as Phase) === "none") return; // vanish() above
      if (phase === "travel" && !plan && s2 && rest) {
        // rule (b): fly only to a clear, on-screen landing spot along a clear path; else turn at rest
        const fl = planFlight(rest, s2);
        if (fl) {
          plan = fl.plan;
          land = fl.land;
        } else {
          skip = "flight";
          start("spin", t);
        }
      }
      if ((phase === "travel" || phase === "land") && s2 && plan) {
        // the landing spot follows the avatar on screen; it keeps the last clear one if it is covered for a moment
        const l = landingSpot(s2);
        if (l) land = l;
      }

      let screen: Pt | null = null; // the token's spot on screen this frame (screen-space phases)
      const worldZ = Z_FLY;
      let spin = 0;
      const e = t - t0;
      let scaleK = 1;

      if ((phase === "travel" || phase === "land") && rest && land && plan) {
        if (phase === "travel") u = 0.88 * easeA(k01(e / MOVE_S)) + 0.08 * (1 - Math.exp(-Math.max(0, e - MOVE_S) / 1.5));
        else {
          const k = k01(e / LAND_S);
          u = lerp(uFrom, 1, easeB(k));
          if (k >= 1) {
            tGlow = t;
            // rule (c): join the drift only if the drift home is clear by the drift's swing too
            const swing = { x: 0.25 * pxPerUnit, y: 0.22 * pxPerUnit }; // the drift's sin amplitudes below
            if (s2 && driftClear(land, s2, swing)) {
              // fix the landing spot and the drift home relative to the avatar, then join the drift
              toWorld(land, Z_FLY, v);
              landLocal.copy(v).sub(ap).divideScalar(as || 1);
              toWorld(land, Z_DRIFT, w);
              homeLocal.copy(w).sub(ap).divideScalar(as || 1);
              start("join", t);
            } else {
              skip = "drift";
              cur = land;
              lingerAtRest = false;
              start("linger", t);
            }
          }
        }
        if (phase === "travel" || phase === "land") {
          screen = pointOn(curveOf(plan.kind, rest, land, s2 ?? { W: input.W, tok: tokPx }), u);
          spin = u * Math.PI * 2;
        }
      } else if (phase === "travel" || phase === "land") {
        screen = cur ?? rest; // no plan yet (no boxes this frame)
      }
      if (phase === "rest") {
        screen = rest;
      } else if (phase === "spin") {
        // Sending without a flight: one full turn in 700 ms, then slowly on, in place
        screen = rest;
        spin = easeA(k01(e / MOVE_S)) * Math.PI * 2 + Math.max(0, e - MOVE_S) * Math.PI * 0.6;
      } else if (phase === "linger") {
        screen = cur ?? rest;
        if (t - tGlow >= GLOW_S) start("leave", t);
      } else if (phase === "back") {
        if (rest && backPlan) {
          const k = easeA(k01(e / MOVE_S));
          screen = pointOn(curveOf(backPlan.kind, from, rest, { W: input.W, tok: tokPx }), k);
          spin = (1 - k) * u * Math.PI * 2;
          if (k >= 1) start("rest", t);
        }
      }
      if (phase === "leave") {
        screen = cur;
        scaleK = 1 - easeA(k01((t - t0) / LEAVE_S));
        if (t - t0 >= LEAVE_S) {
          phase = "none";
          g.visible = false;
          lastBox = null;
          for (const x of mats) {
            x.m.color.copy(x.base);
            x.m.emissiveIntensity = 0;
          }
          return;
        }
      }

      if (phase === "join" || phase === "drift") {
        const k = phase === "join" ? easeA(k01((e - JOIN_DELAY_S) / JOIN_S)) : 1;
        if (phase === "join" && e >= JOIN_DELAY_S + JOIN_S) start("drift", t);
        const i = 8; // the ninth drift token, moving like the others (dark.client.ts)
        v.copy(landLocal).lerp(homeLocal, k).multiplyScalar(as).add(ap);
        v.x += Math.sin(t * 0.3 + i * 2) * 0.25 * k;
        v.y += Math.cos(t * 0.4 + i) * 0.22 * k + (1 - f.on) * 3;
        g.position.copy(v);
        g.scale.setScalar(Math.max(1e-4, sizeAt(v.z) * f.on));
        wobble(g, t * (f.cheering ? 4 : 1), i + 3, f.cheering ? 0.8 : 0);
        const c = toScreen(v.x, v.y, v.z);
        cur = c;
        lastBox = { left: c.x - tokPx / 2, top: c.y - tokPx / 2, right: c.x + tokPx / 2, bottom: c.y + tokPx / 2 };
      } else {
        if (!screen) {
          g.visible = false;
          lastBox = null;
          return;
        }
        cur = screen;
        toWorld(screen, worldZ, v);
        // received / settled: a slow bob
        if (phase === "rest") v.y += Math.sin(t * 1.6) * 0.035;
        g.position.copy(v);
        const grow = easeOutBack(k01((t - tGrow) / GROW_S));
        g.scale.setScalar(Math.max(1e-4, sizeAt(worldZ) * f.on * grow * scaleK));
        wobble(g, t, 11, 0);
        g.rotation.y += spin;
        const c = toScreen(v.x, v.y, v.z);
        lastBox = { left: c.x - tokPx / 2, top: c.y - tokPx / 2, right: c.x + tokPx / 2, bottom: c.y + tokPx / 2 };
      }
      g.visible = true;

      // brief accent glow on landing (or in place, grounded); slight dim when it settles back
      const glow = t >= tGlow ? Math.exp(-(t - tGlow) / (GLOW_S / 3)) * k01((t - tGlow) / 0.08) : 0;
      const d = dimNow(t);
      for (const x of mats) {
        x.m.color.copy(x.base).multiplyScalar(d);
        x.m.emissiveIntensity = glow * 0.9;
      }
    },
  };
}
