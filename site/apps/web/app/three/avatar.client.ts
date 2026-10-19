import * as THREE from "three";
import { matFactory } from "./materials.client";

// The hand-built avatar: buildAvatar() from design/demo/src/scene.js, ported line for line
// (soft clay finish, so seg = 28 and cap = 8). Keep the behaviour and the numbers.

export type PoseName = "idle" | "desk" | "float" | "wave" | "cheer" | "walk" | "point" | "juggle";
/** Pose weights; `fall` is shown as float (the stand-in has no falling movement). */
export type PoseWeights = Partial<Record<PoseName | "fall", number>>;

export interface Avatar {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  /** w: pose weights; t: seconds; lx, ly: where to look, -1..1 on both axes; ex: the companion's stride and blink. */
  pose(w: PoseWeights, t: number, lx?: number, ly?: number, ex?: PoseExtra | null): void;
}

/** Phase 6h (the companion): where the walk is in its stride (it only moves on when the page is scrolled), and a blink 0..1. */
export interface PoseExtra {
  step?: number;
  blink?: number;
}

type Joint = "aR" | "eR" | "aL" | "eL" | "lR" | "lL";
type Rot = readonly [number, number, number];

export const C = {
  blazer: 0xb6cbca,
  lapel: 0x9db5b3,
  shirt: 0xf6f6f1,
  skin: 0xc8916f,
  hair: 0x1b1412,
  trouser: 0x222a2a,
  shoe: 0x101212,
  metal: 0xc9ccd1,
  lip: 0x8c4b3d,
  eye: 0x1a1210,
} as const;

export const POSES: Record<PoseName, Record<Joint, Rot>> = {
  idle: { aR: [0, 0, -0.1], eR: [0, 0, -0.08], aL: [0, 0, 0.1], eL: [0, 0, 0.08], lR: [0, 0, 0], lL: [0, 0, 0] },
  desk: { aR: [-0.95, 0, -0.12], eR: [-0.75, 0, 0.28], aL: [-0.95, 0, 0.12], eL: [-0.75, 0, -0.28], lR: [0, 0, 0], lL: [0, 0, 0] },
  float: { aR: [0, 0, -1.2], eR: [0, 0, -0.32], aL: [0, 0, 1.2], eL: [0, 0, 0.32], lR: [0.16, 0, -0.15], lL: [-0.22, 0, 0.15] },
  wave: { aR: [0, 0, -2.5], eR: [0, 0, -0.6], aL: [0, 0, 0.1], eL: [0, 0, 0.08], lR: [0, 0, 0], lL: [0, 0, 0] },
  cheer: { aR: [0, 0, -2.75], eR: [0, 0, -0.15], aL: [0, 0, 2.75], eL: [0, 0, 0.15], lR: [0, 0, -0.05], lL: [0, 0, 0.05] },
  // phase 6h, the companion (demo, final picks): three more, used only by the small avatar in the margin
  walk: { aR: [0, 0, -0.12], eR: [-0.4, 0, -0.05], aL: [0, 0, 0.12], eL: [-0.4, 0, 0.05], lR: [0, 0, 0], lL: [0, 0, 0] },
  point: { aR: [0, 0, -0.1], eR: [0, 0, -0.08], aL: [0, 0, 1.42], eL: [0, 0, 0.14], lR: [0, 0, 0], lL: [0, 0, 0] },
  juggle: { aR: [-1.3, 0, -0.08], eR: [-1.2, 0, 0], aL: [-1.3, 0, 0.08], eL: [-1.2, 0, 0], lR: [0, 0, -0.04], lL: [0, 0, 0.04] },
};

export function buildAvatar(): Avatar {
  const seg = 28,
    cap = 8;
  const M = matFactory();
  const m = {
    blazer: M(C.blazer),
    lapel: M(C.lapel),
    shirt: M(C.shirt, { rough: 0.9 }),
    skin: M(C.skin, { rough: 0.7 }),
    hair: M(C.hair, { rough: 0.55 }),
    trouser: M(C.trouser),
    shoe: M(C.shoe, { rough: 0.5 }),
    metal: M(C.metal, { rough: 0.3, metal: 0.7 }),
    eye: M(C.eye, { rough: 0.4 }),
    lip: M(C.lip),
    lens: M(0xffffff, { rough: 0.1, opacity: 0.16 }),
  };
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    return o;
  };
  const grp = (x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    return g;
  };

  const root = new THREE.Group();
  const body = grp();
  root.add(body);

  // torso: blazer, shirt, lapels, pin
  const torso = grp();
  body.add(torso);
  const chest = mk(new THREE.CapsuleGeometry(0.235, 0.44, cap, seg), m.blazer, 0, 0.2, 0);
  chest.scale.set(1.2, 1, 0.74);
  torso.add(chest);
  const v = new THREE.Shape();
  v.moveTo(-0.135, 0.2);
  v.lineTo(0.135, 0.2);
  v.lineTo(0, -0.2);
  v.closePath();
  const shirt = mk(new THREE.ShapeGeometry(v), m.shirt, 0, 0.42, 0.186);
  shirt.rotation.x = -0.2;
  torso.add(shirt);
  for (const s of [-1, 1]) {
    const lap = mk(new THREE.BoxGeometry(0.07, 0.46, 0.014), m.lapel, s * 0.105, 0.42, 0.19);
    lap.rotation.set(-0.2, 0, -s * 0.33);
    torso.add(lap);
  }
  torso.add(mk(new THREE.SphereGeometry(0.02, 10, 8), m.metal, 0.17, 0.5, 0.16));
  torso.add(mk(new THREE.SphereGeometry(0.017, 10, 8), m.trouser, 0, 0.1, 0.176));
  torso.add(mk(new THREE.CylinderGeometry(0.105, 0.125, 0.17, seg), m.shirt, 0, 0.67, 0));
  const collar = mk(new THREE.TorusGeometry(0.108, 0.034, 10, seg), m.shirt, 0, 0.725, 0);
  collar.rotation.x = Math.PI / 2;
  torso.add(collar);

  // head
  const head = grp(0, 0.76, 0);
  body.add(head);
  const skull = mk(new THREE.SphereGeometry(0.25, seg, Math.max(6, seg / 2)), m.skin, 0, 0.25, 0);
  skull.scale.set(0.94, 1.06, 0.97);
  head.add(skull);
  for (const s of [-1, 1]) head.add(mk(new THREE.SphereGeometry(0.05, 12, 8), m.skin, s * 0.232, 0.22, 0));
  const capHair = mk(new THREE.SphereGeometry(0.262, seg, Math.max(6, seg / 2), 0, Math.PI * 2, 0, Math.PI * 0.5), m.hair, 0, 0.262, -0.02);
  capHair.rotation.x = -0.52;
  capHair.scale.set(0.97, 1.04, 1.03);
  head.add(capHair);
  // swept-up front: one wide roll along the hairline, a volume on top, short sides
  const tufts: readonly (readonly [number, number, number, number, number, number, number])[] = [
    [0, 0.482, 0.135, 2.0, 0.82, 0.95, -0.5],
    [0, 0.505, 0.0, 2.05, 0.72, 2.1, -0.12],
  ];
  for (const t of tufts) {
    const q = mk(new THREE.SphereGeometry(0.1, seg, Math.max(6, seg / 2)), m.hair, t[0], t[1], t[2]);
    q.scale.set(t[3], t[4], t[5]);
    q.rotation.x = t[6];
    head.add(q);
  }
  for (const s of [-1, 1]) {
    const side = mk(new THREE.SphereGeometry(0.1, seg, Math.max(6, seg / 2)), m.hair, s * 0.205, 0.38, -0.04);
    side.scale.set(0.42, 0.95, 1.45);
    head.add(side);
  }
  const eyes: THREE.Mesh[] = []; // kept so the companion can blink
  for (const s of [-1, 1]) {
    const eye = mk(new THREE.SphereGeometry(0.021, 12, 8), m.eye, s * 0.088, 0.252, 0.226);
    eyes.push(eye);
    head.add(eye);
    const brow = mk(new THREE.BoxGeometry(0.075, 0.016, 0.012), m.hair, s * 0.09, 0.318, 0.228);
    brow.rotation.z = -s * 0.1;
    head.add(brow);
  }
  head.add(mk(new THREE.SphereGeometry(0.03, 12, 8), m.skin, 0, 0.19, 0.245));
  const smile = mk(new THREE.TorusGeometry(0.05, 0.008, 6, 14, Math.PI), m.lip, 0, 0.128, 0.222);
  smile.rotation.z = Math.PI;
  head.add(smile);
  // glasses: built separately from the body
  const glasses = grp(0, 0.25, 0.248);
  head.add(glasses);
  for (const s of [-1, 1]) {
    const rim = mk(new THREE.TorusGeometry(0.07, 0.0075, 8, 30), m.metal, s * 0.092, 0, 0);
    rim.scale.set(1, 0.86, 1);
    glasses.add(rim);
    const lens = mk(new THREE.CircleGeometry(0.066, 26), m.lens, s * 0.092, 0, 0.001);
    lens.scale.set(1, 0.86, 1);
    glasses.add(lens);
    glasses.add(mk(new THREE.BoxGeometry(0.008, 0.008, 0.22), m.metal, s * 0.166, 0.012, -0.11));
  }
  glasses.add(mk(new THREE.BoxGeometry(0.05, 0.008, 0.008), m.metal, 0, 0.022, 0));

  // arms
  const arm = (s: number): [THREE.Group, THREE.Group] => {
    const sh = grp(s * 0.325, 0.55, 0);
    torso.add(sh);
    sh.add(mk(new THREE.CapsuleGeometry(0.08, 0.25, cap, seg), m.blazer, 0, -0.16, 0));
    const el = grp(0, -0.34, 0);
    sh.add(el);
    el.add(mk(new THREE.CapsuleGeometry(0.072, 0.23, cap, seg), m.blazer, 0, -0.14, 0));
    el.add(mk(new THREE.SphereGeometry(0.076, seg, Math.max(6, seg / 2)), m.skin, 0, -0.33, 0));
    return [sh, el];
  };
  const [aR, eR] = arm(-1),
    [aL, eL] = arm(1);
  // legs
  const leg = (s: number) => {
    const hip = grp(s * 0.125, -0.18, 0);
    body.add(hip);
    hip.add(mk(new THREE.CapsuleGeometry(0.1, 0.5, cap, seg), m.trouser, 0, -0.34, 0));
    const shoe = mk(new THREE.SphereGeometry(0.11, seg, Math.max(6, seg / 2)), m.shoe, 0, -0.72, 0.06);
    shoe.scale.set(1, 0.6, 1.7);
    hip.add(shoe);
    return hip;
  };
  const lR = leg(-1),
    lL = leg(1);

  const joints: Record<Joint, THREE.Group> = { aR, eR, aL, eL, lR, lL };
  const jointNames = Object.keys(joints) as Joint[];
  const look = { x: 0, y: 0 };

  return {
    root,
    body,
    head,
    pose(input, t, lx = 0, ly = 0, ex = null) {
      // the stand-in has no falling movement: fall is added to float
      const w: Partial<Record<PoseName, number>> = { ...input };
      if (input.fall) w.float = (w.float || 0) + input.fall;
      delete (w as PoseWeights).fall;
      const keys = Object.keys(w) as PoseName[];
      let sum = 0;
      for (const k of keys) sum += w[k] ?? 0;
      for (const j of jointNames) {
        let x = 0,
          y = 0,
          z = 0;
        for (const k of keys) {
          const wk = w[k];
          if (!wk) continue;
          const a = POSES[k][j];
          x += a[0] * wk;
          y += a[1] * wk;
          z += a[2] * wk;
        }
        if (sum > 0) {
          x /= sum;
          y /= sum;
          z /= sum;
        }
        joints[j].rotation.set(x, y, z);
      }
      const wv = (w.wave || 0) / (sum || 1),
        fl = (w.float || 0) / (sum || 1),
        dk = (w.desk || 0) / (sum || 1),
        ch = (w.cheer || 0) / (sum || 1);
      eR.rotation.z += wv * 0.45 * Math.sin(t * 7);
      aR.rotation.z += fl * 0.1 * Math.sin(t * 1.3);
      aL.rotation.z -= fl * 0.1 * Math.sin(t * 1.3 + 0.6);
      lR.rotation.x += fl * 0.12 * Math.sin(t * 1.1);
      lL.rotation.x -= fl * 0.12 * Math.sin(t * 1.1);
      eR.rotation.x += dk * 0.09 * Math.sin(t * 9);
      eL.rotation.x += dk * 0.09 * Math.sin(t * 9 + 1.7);
      aR.rotation.z += ch * 0.12 * Math.sin(t * 9);
      aL.rotation.z -= ch * 0.12 * Math.sin(t * 9);
      // the companion: the walk swings arms and legs by its stride (it only moves on when the page is scrolled), the
      // juggle tosses with one forearm after the other, and the eyes can blink
      const wk = (w.walk || 0) / (sum || 1),
        jg = (w.juggle || 0) / (sum || 1);
      const ph = ex && ex.step != null ? ex.step : t * 6;
      if (wk) {
        const sw = Math.sin(ph);
        aR.rotation.x += wk * 0.6 * sw;
        aL.rotation.x -= wk * 0.6 * sw;
        lR.rotation.x -= wk * 0.55 * sw;
        lL.rotation.x += wk * 0.55 * sw;
      }
      body.position.y = wk ? wk * 0.035 * Math.abs(Math.cos(ph)) : 0;
      if (jg) {
        const sw = Math.sin(t * 5);
        eR.rotation.x += jg * 0.3 * sw;
        eL.rotation.x -= jg * 0.3 * sw;
      }
      const shut = ex && ex.blink ? ex.blink : 0;
      for (const e of eyes) e.scale.y = 1 - 0.88 * shut;
      torso.scale.y = 1 + 0.012 * Math.sin(t * 1.6);
      head.position.y = 0.76 + 0.006 * Math.sin(t * 1.6);
      look.x += (lx - look.x) * 0.09;
      look.y += (ly - look.y) * 0.09;
      head.rotation.set(-look.y * 0.3 + dk * 0.22, look.x * 0.55, 0);
      torso.rotation.y = look.x * 0.12;
    },
  };
}
