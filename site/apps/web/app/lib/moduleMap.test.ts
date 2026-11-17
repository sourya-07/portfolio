import { expect, it } from "vitest";
import { litNodes, mapJoin, mapShape, playState, routeLines, tokenAlong, type Rect } from "./moduleMap";

const rect = (l: number, t: number, w: number, h: number): Rect => ({ l, t, r: l + w, b: t + h, cx: l + w / 2, cy: t + h / 2 });

it("a hub joins every box to the core and walks them in order; the chain walks NoteBase's top row first", () => {
  const hub = mapShape("hub", 6);
  expect(hub.links).toEqual([[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]);
  expect(hub.route).toEqual(hub.links);
  expect(hub.start).toEqual([0]);
  expect(routeLines(hub)).toEqual([0, 1, 2, 3, 4]);
  const chain = mapShape("chain", 7);
  expect(chain.links).toHaveLength(9);
  expect(chain.route).toEqual([[1, 2], [2, 3], [3, 4], [0, 5], [0, 6]]);
  expect(chain.start).toEqual([0, 1]);
  expect(routeLines(chain)).toEqual([0, 1, 2, 7, 8]);
});

it("a line crosses the wider gap: sideways between columns, up or down between rows (the demo's join())", () => {
  // core on the left, box to its right: leaves the core's right edge, meets the box's left edge
  const side = mapJoin(rect(0, 0, 100, 60), rect(200, 100, 100, 60));
  expect(side.x1).toBe(100);
  expect(side.y1).toBe(46); // the box's middle (130) clamped to 14 px inside the core
  expect(side.d).toBe("M100 46C150 46 150 114 200 114");
  // a box straight below: leaves the bottom, meets the top
  const down = mapJoin(rect(0, 0, 100, 60), rect(0, 200, 100, 60));
  expect(down.y1).toBe(60);
  expect(down.d).toBe("M50 60C50 130 50 130 50 200");
  // and the other way round
  expect(mapJoin(rect(200, 0, 100, 60), rect(0, 0, 100, 60)).x1).toBe(200);
});

it("the token walks the route with the scroll; a box lights when the token reaches it and stays lit", () => {
  const hub = mapShape("hub", 5); // 4 steps
  expect(playState(0, 4)).toEqual({ done: 0, j: 0, f: 0, hidden: true });
  expect(litNodes(hub, 0, 0).size).toBe(0); // nothing lit before the start
  expect(litNodes(hub, 0, 0.01)).toEqual(new Set([0])); // the core lights as it starts
  const mid = playState(0.3, 4); // step 1, 20 % along
  expect(mid.j).toBe(1);
  expect(mid.f).toBeCloseTo(0.2);
  expect(mid.done).toBe(1);
  expect(mid.hidden).toBe(false);
  expect(litNodes(hub, mid.done, 0.3)).toEqual(new Set([0, 1]));
  expect(playState(0.49, 4).done).toBe(2); // past 0.9 of a step: arrived
  const end = playState(1, 4);
  expect(end).toEqual({ done: 4, j: 3, f: 1, hidden: true });
  expect(litNodes(hub, end.done, 1)).toEqual(new Set([0, 1, 2, 3, 4]));
  // the token arrives at 0.9 of the step, eased
  expect(tokenAlong(0)).toBe(0);
  expect(tokenAlong(0.45)).toBeCloseTo(0.5);
  expect(tokenAlong(0.9)).toBe(1);
  expect(tokenAlong(1)).toBe(1);
});
