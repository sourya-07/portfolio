import { MeshStandardMaterial, type ColorRepresentation } from "three";

// The demo's matFactory (scene.js), soft clay finish only (owner's choice, 5 Dec 2026).
// Toon and blocky finishes are dropped.

export interface MatOptions {
  rough?: number;
  metal?: number;
  opacity?: number;
}

export type MatMaker = (color: ColorRepresentation, o?: MatOptions) => MeshStandardMaterial;

export function matFactory(): MatMaker {
  return (color, o = {}) => {
    const m = new MeshStandardMaterial({ color, roughness: o.rough ?? 0.82, metalness: o.metal ?? 0, flatShading: false });
    if (o.opacity != null) {
      m.transparent = true;
      m.opacity = o.opacity;
      m.depthWrite = false;
    }
    return m;
  };
}
