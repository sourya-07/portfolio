import { initEnv } from "./env.client";
import { footFill } from "./ideas";
import { layoutVersion, watchLayout } from "./layoutVersion.client";
import { registerTick } from "./loop.client";
import { stageStore, type StageStore } from "./store";

// The footer name fills in over the last stretch of the page (phase 6g idea 4, the demo's footFill): dim when the
// footer's top meets the bottom of the screen, lit left to right with a thin amber edge, full at the very end of
// the page on any screen height, where a small token with a tick lands after the name. One copy of the name: the
// fill is a background shown through the letters (--fp, styles/footer.css). Lit from the start without
// JavaScript and under reduced motion. While the footer is out of view nothing is written; the page height and
// the footer's are re-read only when the page changes size. The footer never draws 3D.

export function startFootFill(name: HTMLElement, text: HTMLElement, store: StageStore = stageStore): () => void {
  if (initEnv().reducedMotion) return () => {};
  const foot = name.closest("footer") ?? name;
  const unwatch = watchLayout();
  let last = "",
    done: boolean | null = null,
    seen = 0,
    docH = 0,
    h = 1;
  const draw = (H: number, y: number, resized: boolean) => {
    if (resized || seen !== layoutVersion()) {
      seen = layoutVersion();
      docH = document.documentElement.scrollHeight;
      h = Math.max(1, foot.offsetHeight);
    }
    const left = docH - (y + H); // what is still below the screen
    if (left > h + 40 && last === "0.0%") return; // the footer is not in view: nothing to redraw
    const s = footFill(left, h);
    if (s.fp !== last) {
      last = s.fp;
      text.style.setProperty("--fp", s.fp);
    }
    if (s.done !== done) {
      done = s.done;
      name.classList.toggle("done", s.done);
    }
  };
  draw(window.innerHeight, window.scrollY, true);
  const off = registerTick((f) => draw(f.H, store.getState().scroll.y, f.resized));
  return () => {
    off();
    unwatch();
    text.style.removeProperty("--fp");
    name.classList.remove("done");
  };
}
