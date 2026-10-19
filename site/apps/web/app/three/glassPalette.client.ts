import * as THREE from "three";
import { LoopColor } from "./tiles.client";
import type { Palette } from "./tokens.client";

// The glass's colours (look B of the 6 Dec redesign, design/demo/src/glass.js buildGlassB, Mint values). Each one is a
// CSS custom property on <html> (styles/loop.css, so a dark build can map it) with the same value here for a page
// without the sheet (the scene tests run without a document). Read once each time the dark scene is built.

export const GLASS_COLORS = {
  glow: ["--glass-glow", "#5cbeb0"],
  tint: ["--glass-tint", "#c9f2e6"],
  edge: ["--glass-edge", "#f2fbf6"],
  glint: ["--glass-glint", "#ffffff"],
  side: ["--glass-side", "#4fc4ac"],
  hot: ["--glass-hot", "#ffe6b0"],
  beyond: ["--glass-beyond", "#9fd8cc"],
  dust: ["--glass-dust", "#ffe9bd"],
} as const;

export type GlassColors = Record<keyof typeof GLASS_COLORS, string>;

export function glassColors(): GlassColors {
  const css = typeof document !== "undefined" ? getComputedStyle(document.documentElement) : null;
  const out = {} as GlassColors;
  for (const k of Object.keys(GLASS_COLORS) as (keyof typeof GLASS_COLORS)[]) {
    const [name, fallback] = GLASS_COLORS[k];
    out[k] = css?.getPropertyValue(name).trim() || fallback;
  }
  return out;
}

/** A colour as a linear Vector3 (shader uniforms): the demo's glassLin. */
export const glassLin = (hex: string): THREE.Vector3 => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
};
/** Two colours mixed in sRGB (the demo's mixHex, through LoopColor). */
export const mixHex = (a: string, b: string, k: number): THREE.Color => {
  const m = LoopColor.mix(LoopColor.parse(a), LoopColor.parse(b), k);
  return new THREE.Color().setRGB(m[0], m[1], m[2], THREE.SRGBColorSpace);
};
export const v3 = (c: THREE.Color): THREE.Vector3 => new THREE.Vector3(c.r, c.g, c.b);
/** A colour as three screen values (DARK MODE: what Theme3D follows). */
export const screenOf = (c: THREE.Color): number[] => {
  const o = { r: 0, g: 0, b: 0 };
  c.getRGB(o, THREE.SRGBColorSpace);
  return [o.r, o.g, o.b];
};

/** Everything the glass needs: the scene's palette and the glass colours. */
export interface GlassPal extends GlassColors {
  dark: string;
  accent: string;
}
export const glassPal = (pal: Palette): GlassPal => ({ ...glassColors(), dark: pal.dark, accent: pal.accent });
