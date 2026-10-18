import { initEnv } from "./env.client";
import { DAYLIGHT_FIELDS, fieldTransform } from "./ideas";
import { layoutVersion, watchLayout } from "./layoutVersion.client";
import { registerTick } from "./loop.client";
import { stageStore, type StageStore } from "./store";

// Background A "Daylight" (phase 6g, the demo's backdrop, A branch): large, very soft fields of warm and mint light
// under the light sections (About to Skills). Each field is a small soft disc scaled up, so it costs little to draw;
// in the pinned layout it moves slower than the page and a little sideways as the page scrolls. One transform per
// field that is near the screen, written only when it changes. Phones, touch and reduced motion (the stacked
// layout): the fields are placed once and stand still (CSS shows every second one on narrow screens). The fields
// never cross the ends of the light sections, so the hero and the laptop keep their flat ground.

export function startDaylight(light: HTMLElement, store: StageStore = stageStore): () => void {
  const fields = Array.from(light.querySelectorAll<HTMLElement>(".bg-a i")).map((el, i) => ({ el, f: DAYLIGHT_FIELDS[i]!, last: "" }));
  const moving = initEnv().layout === "pinned";
  const unwatch = watchLayout();
  let seen = 0,
    top = 0,
    h = 1,
    w = 1;
  const draw = (H: number, y: number, resized: boolean) => {
    if (resized || seen !== layoutVersion()) {
      seen = layoutVersion();
      const r = light.getBoundingClientRect();
      top = r.top + window.scrollY;
      h = r.height;
      w = r.width;
      for (const x of fields) x.last = "";
    }
    const mid = y + H / 2 - top; // the middle of the screen, from the top of the light sections
    for (const x of fields) {
      const t = fieldTransform(x.f, mid, h, w, H, moving, x.last !== "");
      if (t === null || t === x.last) continue;
      x.last = t;
      x.el.style.transform = t;
    }
  };
  draw(window.innerHeight, window.scrollY, true);
  const off = registerTick((f) => {
    if (!moving && !f.resized && seen === layoutVersion()) return; // standing still: placed once
    draw(f.H, store.getState().scroll.y, f.resized);
  });
  return () => {
    off();
    unwatch();
    for (const x of fields) x.el.style.transform = "";
  };
}
