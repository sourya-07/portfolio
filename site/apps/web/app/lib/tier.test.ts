import { describe, expect, it } from "vitest";
import { createFrameMonitor, decideTier, LEVELS, levelOf, type Level, type TierInputs } from "../three/tier.client";

const base: TierInputs = { override: null, webgl2: true, saveData: false };

describe("decideTier", () => {
  it("lets ?tier= win over everything", () => {
    expect(decideTier({ ...base, override: "still" })).toBe("still");
    expect(decideTier({ ...base, override: "medium" })).toBe("medium");
    expect(decideTier({ ...base, override: "high", webgl2: false })).toBe("high");
  });
  it("is Still without WebGL2 or with save-data", () => {
    expect(decideTier({ ...base, webgl2: false })).toBe("still");
    expect(decideTier({ ...base, saveData: true })).toBe("still");
  });
  it("is High otherwise, phones included (the demo showed High everywhere)", () => {
    expect(decideTier(base)).toBe("high");
  });
});

describe("levels", () => {
  it("step High 2 → High 1.5 → Medium 1.25 → Still", () => {
    expect(LEVELS.map((l) => `${l.tier}@${l.pixelRatio}`)).toEqual(["high@2", "high@1.5", "medium@1.25", "still@0"]);
    expect([levelOf("high"), levelOf("medium"), levelOf("still")]).toEqual([0, 2, 3]);
  });
});

/** Feeds `seconds` of frames at `fps` and returns the first step the monitor reports. */
function feed(m: ReturnType<typeof createFrameMonitor>, level: Level, fps: number, seconds: number) {
  const ms = 1000 / fps;
  for (let t = 0; t < seconds * 1000; t += ms) {
    const step = m.sample(ms, level);
    if (step !== null) return step;
  }
  return null;
}

describe("frame monitor", () => {
  it("steps pixel ratio 2 → 1.5 after three slow 2 s windows (under 45 fps)", () => {
    const m = createFrameMonitor();
    expect(feed(m, 0, 40, 5.9)).toBeNull();
    expect(feed(m, 0, 40, 0.2)).toBe(1);
  });
  it("steps High 1.5 to Medium under 45 fps", () => {
    expect(feed(createFrameMonitor(), 1, 40, 6.2)).toBe(2);
  });
  it("does not step when one window in between is fast", () => {
    const m = createFrameMonitor();
    expect(feed(m, 0, 40, 4)).toBeNull();
    expect(feed(m, 0, 60, 2)).toBeNull();
    expect(feed(m, 0, 40, 4)).toBeNull();
  });
  it("steps Medium to Still under 24 fps, and keeps Medium at 30 fps", () => {
    expect(feed(createFrameMonitor(), 2, 30, 10)).toBeNull();
    expect(feed(createFrameMonitor(), 2, 20, 7)).toBe(3);
  });
  it("never reports a step from Still and ignores long pauses", () => {
    const m = createFrameMonitor();
    expect(feed(m, 0, 10, 1)).toBeNull();
    expect(m.sample(5000, 0)).toBeNull();
    expect(m.sample(16, 3)).toBeNull();
  });
});
