import * as THREE from "three";
import type { Theme3D } from "./theme3d.client";
import type { Palette } from "./tokens.client";

// The demo's lights() (scene.js): sky/ground fill, a white key light and a coloured rim. Returns the rim.
// DARK MODE (K5, demo scene.js): `which` names the scene's row in DARK3D.rig; with a Theme3D the three lights follow
// the theme in place (strengths, the key's and the rim's places, colours from the --light-* tokens).
export function lights(scene: THREE.Scene, p: Palette, rimColor: string, which: "hero" | "run" = "hero", theme?: Theme3D): THREE.DirectionalLight {
  const hemi = new THREE.HemisphereLight(0xffffff, new THREE.Color(p.dark), 1.15);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.3);
  key.position.set(3, 4.5, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(new THREE.Color(rimColor), 1.6);
  rim.position.set(-4, 2, -3);
  scene.add(rim);
  theme?.rig(which, { hemi, key, rim });
  return rim;
}
