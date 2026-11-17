import { InstancedMesh, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { buildAvatar } from "../three/avatar.client";
import { buildDark } from "../three/dark.client";
import { buildHero, INTRO_DELAY_S, INTRO_S } from "../three/hero.client";
import { rnd } from "../three/math.client";
import type { Palette } from "../three/tokens.client";

// The scenes build without a GPU (three.js objects only), so their counts and determinism are testable in node.

const pal: Palette = {
  ground: "#f2f4ef",
  ink: "#0f1f1a",
  field: "#b6cbca",
  accent: "#e8a020",
  dark: "#07100d",
  window: "#10201b",
  onDark: "#f2f4ef",
  paper: "#fbfbf8",
};
const read = () => ({ pointer: { x: -9999, y: -9999 }, frozen: false });
const rect = { x: 40, y: 200, w: 1360, h: 560 };

describe("rnd", () => {
  it("is the demo's LCG: same seed, same sequence", () => {
    const a = rnd(7),
      b = rnd(7);
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect(xs[0]).toBeCloseTo(((7 * 1664525 + 1013904223) >>> 0) / 4294967296, 12);
  });
});

describe("avatar", () => {
  it("builds the hand-made avatar and poses it, including fall as float", () => {
    const av = buildAvatar();
    let meshes = 0;
    av.root.traverse((o) => {
      if (o instanceof Mesh) meshes++;
    });
    expect(meshes).toBe(39); // same parts as the demo: torso 8, head 14, glasses 7, arms 6, legs 4
    av.pose({ idle: 1 }, 1.2, 0.3, -0.2);
    av.pose({ desk: 0.5, fall: 0.5, idle: 0.0001 }, 2);
    expect(av.head.position.y).toBeCloseTo(0.76 + 0.006 * Math.sin(2 * 1.6), 6);
  });
});

describe("hero scene", () => {
  const tokenCount = (tier: "high" | "medium") =>
    buildHero(pal, { tier, seed: 7, read }).scene.children.filter((c) => c.type === "Group").length - 1; // minus the avatar
  it("has 10 tokens on High and on Medium (no-downgrade rule)", () => {
    expect(tokenCount("high")).toBe(10);
    expect(tokenCount("medium")).toBe(10);
  });
  it("moves the same way for the same seed", () => {
    const run = (seed: number) => {
      const h = buildHero(pal, { tier: "high", seed, read });
      for (let i = 0; i < 60; i++) h.update(i / 60, 1 / 60, rect);
      return h.scene.children.filter((c) => c.type === "Group").map((g) => g.position.toArray().map((v) => v.toFixed(6)));
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });
});

describe("hero hand-off (M1)", () => {
  it("waits INTRO_DELAY_S after the wipe, then grows the first token from scale 0 at the window's centre-left and lands it home at full scale", () => {
    const h = buildHero(pal, { tier: "high", seed: 7, read });
    const first = h.scene.children.filter((c) => c.type === "Group")[1]!; // [0] is the avatar
    h.update(0, 1 / 60, rect);
    h.handoff(0);
    h.update(1, 1 / 60, rect);
    expect(first.scale.x).toBeLessThan(0.01);
    expect(first.position.y).toBeCloseTo(0.2, 6);
    expect(first.position.x).toBeLessThan(0);
    h.update(1 + INTRO_DELAY_S, 1 / 60, rect);
    expect(first.scale.x).toBeLessThan(0.01); // the grow starts here
    h.update(1 + INTRO_DELAY_S + INTRO_S * 0.5, 1 / 60, rect);
    expect(first.scale.x).toBeGreaterThan(0.5);
    h.update(1 + INTRO_DELAY_S + INTRO_S + 0.01, 1 / 60, rect);
    expect(first.scale.x).toBeCloseTo(1.18, 6);
  });
  it("a late hand-off (the wipe began ageS ago) skips the part already past", () => {
    const h = buildHero(pal, { tier: "high", seed: 7, read });
    const first = h.scene.children.filter((c) => c.type === "Group")[1]!;
    h.update(0.02, 1 / 60, rect);
    h.handoff(INTRO_DELAY_S + INTRO_S * 0.5); // early stage time: the start lands before t = 0
    h.update(0.03, 1 / 60, rect);
    expect(first.scale.x).toBeGreaterThan(0.5);
    expect(first.scale.x).toBeLessThan(1.18 * 1.2);
  });
});

describe("dark scene", () => {
  const counts = (tier: "high" | "medium") => {
    const d = buildDark(pal, { tier });
    d.update(1, 0.7, 1.6, 0, 1, 1);
    return d.scene.children.filter((c): c is InstancedMesh => c instanceof InstancedMesh).map((m) => m.count);
  };
  it("has 46 gates and 420 blocks on High, 26 and 150 on Medium", () => {
    const [sq, hex, blocks] = counts("high");
    expect([(sq ?? 0) + (hex ?? 0), blocks]).toEqual([46, 420]);
    const [sq2, hex2, blocks2] = counts("medium");
    expect([(sq2 ?? 0) + (hex2 ?? 0), blocks2]).toEqual([26, 150]);
  });
});
