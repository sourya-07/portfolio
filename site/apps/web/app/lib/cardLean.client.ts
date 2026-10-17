import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { cardLean, leanTransform } from "./motion";
import { stageStore, type StageStore } from "./store";

// M9: project cards lean with scroll speed, as the demo's tick() (design/demo/src/app.js): only on the
// High tier, in the pinned layout and without reduced motion, skewY(±lean) alternating by index with
// lean = clamp(vel * 0.09, -4.5, 4.5), vel being the loop's smoothed speed (it snaps to 0 when the page
// stops, so the cards settle flat). Otherwise no transform. Writes only when the lean changes.
// Returns a function that removes the tick and the transforms.

export function startCardLean(pics: readonly HTMLElement[], store: StageStore = stageStore): () => void {
  const env = initEnv();
  const allowed = env.layout === "pinned" && !env.reducedMotion;
  let last = "";
  const off = registerTick(() => {
    const s = store.getState();
    const lean = allowed && s.tier === "high" ? cardLean(s.scroll.vel) : 0;
    const key = leanTransform(lean, 0);
    if (key === last) return;
    last = key;
    pics.forEach((p, i) => {
      p.style.transform = leanTransform(lean, i);
    });
  });
  return () => {
    off();
    pics.forEach((p) => {
      p.style.transform = "";
    });
  };
}
