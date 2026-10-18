import * as THREE from "three";
import { matFactory } from "./materials.client";

// Job tokens (small objects from the work), wobble and disposeTree: ported unchanged from
// design/demo/src/scene.js. Keep the behaviour and the numbers.

export interface Palette {
  ground: string;
  ink: string;
  field: string;
  accent: string;
  dark: string;
  window: string;
  onDark: string;
  paper: string;
  /** DARK MODE (K5): the rim light's colour (--light-rim: the accent in light, the mint glow in dark). Absent: the accent. */
  rim?: string;
}

export type TokenKind = "graph" | "db" | "key" | "sheet" | "mail" | "tick" | "ticket";
export const TOKEN_KINDS: readonly TokenKind[] = ["graph", "db", "key", "sheet", "mail", "tick", "ticket"];

/** Token kind for index i, cycling through TOKEN_KINDS. */
export const tokenKind = (i: number): TokenKind => TOKEN_KINDS[i % TOKEN_KINDS.length] as TokenKind;

export function buildToken(kind: TokenKind, pal: Palette): THREE.Group {
  const M = matFactory();
  const g = new THREE.Group();
  const mk = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  if (kind === "mail") {
    mk(new THREE.BoxGeometry(0.58, 0.4, 0.07), M(pal.paper));
    const f = new THREE.Shape();
    f.moveTo(-0.29, 0.2);
    f.lineTo(0.29, 0.2);
    f.lineTo(0, -0.03);
    f.closePath();
    mk(new THREE.ShapeGeometry(f), M(pal.field), 0, 0, 0.037);
    mk(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), M(pal.accent), 0, -0.02, 0.045).rotation.x = Math.PI / 2;
  } else if (kind === "key") {
    const k = M(pal.accent, { rough: 0.35, metal: 0.5 });
    mk(new THREE.TorusGeometry(0.13, 0.045, 10, 22), k, -0.2, 0, 0);
    mk(new THREE.BoxGeometry(0.42, 0.07, 0.07), k, 0.12, 0, 0);
    mk(new THREE.BoxGeometry(0.06, 0.12, 0.07), k, 0.22, -0.08, 0);
    mk(new THREE.BoxGeometry(0.06, 0.09, 0.07), k, 0.31, -0.065, 0);
  } else if (kind === "sheet") {
    mk(new THREE.BoxGeometry(0.44, 0.56, 0.05), M(pal.paper));
    const ink = M(pal.ink),
      fld = M(pal.field),
      ac = M(pal.accent);
    mk(new THREE.BoxGeometry(0.2, 0.04, 0.01), ink, -0.08, 0.2, 0.03);
    const widths = [0.32, 0.28, 0.32],
      xs = [0, -0.02, 0];
    [0.1, 0.02, -0.06].forEach((y, i) => mk(new THREE.BoxGeometry(widths[i] ?? 0, 0.028, 0.01), fld, xs[i] ?? 0, y, 0.03));
    mk(new THREE.BoxGeometry(0.14, 0.06, 0.012), ac, 0.09, -0.19, 0.03);
  } else if (kind === "ticket") {
    mk(new THREE.BoxGeometry(0.62, 0.3, 0.06), M(pal.field));
    mk(new THREE.BoxGeometry(0.03, 0.3, 0.064), M(pal.ink), 0.14, 0, 0);
    mk(new THREE.CylinderGeometry(0.06, 0.06, 0.066, 16), M(pal.accent), -0.14, 0, 0).rotation.x = Math.PI / 2;
  } else if (kind === "db") {
    const d = M(pal.field),
      band = M(pal.accent);
    [-0.17, 0, 0.17].forEach((y, i) => mk(new THREE.CylinderGeometry(0.22, 0.22, 0.13, 28), i === 1 ? band : d, 0, y, 0));
  } else if (kind === "graph") {
    const nd = M(pal.accent),
      ln = M(pal.paper);
    const pts: readonly (readonly [number, number])[] = [
      [-0.24, -0.14],
      [0.02, 0.2],
      [0.26, -0.1],
      [0.0, -0.22],
    ];
    pts.forEach((p, i) => mk(new THREE.SphereGeometry(i === 1 ? 0.1 : 0.075, 18, 12), nd, p[0], p[1], 0));
    const edges: readonly (readonly [number, number])[] = [
      [0, 1],
      [1, 2],
      [0, 3],
      [3, 2],
    ];
    edges.forEach(([i, j]) => {
      const a = pts[i]!,
        b = pts[j]!,
        len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bar = mk(new THREE.BoxGeometry(len, 0.028, 0.028), ln, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0);
      bar.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    });
  } else {
    mk(new THREE.CylinderGeometry(0.27, 0.27, 0.09, 30), M(pal.ink), 0, 0, 0).rotation.x = Math.PI / 2;
    const a = M(pal.accent);
    const s1 = mk(new THREE.BoxGeometry(0.07, 0.3, 0.03), a, 0.05, 0.01, 0.055);
    s1.rotation.z = -0.62;
    const s2 = mk(new THREE.BoxGeometry(0.07, 0.15, 0.03), a, -0.095, -0.05, 0.055);
    s2.rotation.z = 0.75;
  }
  return g;
}

/** Tokens mostly face the camera so they stay readable; energy adds wobble. */
export function wobble(g: THREE.Object3D, t: number, i: number, energy = 0): void {
  const e = 0.34 + Math.min(1.2, energy);
  g.rotation.set(Math.sin(t * 0.7 + i * 1.9) * e, Math.sin(t * 0.55 + i * 2.7) * e * 1.25, Math.sin(t * 0.4 + i) * 0.3 + ((i % 3) - 1) * 0.35);
}

export function disposeTree(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Line) {
      (o.geometry as THREE.BufferGeometry).dispose();
      const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[];
      mats.forEach((mm) => mm.dispose());
    }
    if (o instanceof THREE.InstancedMesh) o.dispose(); // its instance matrix and colour buffers
  });
}
