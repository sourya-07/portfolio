import { useClientLayoutEffect } from "./useClientLayoutEffect";

// The demo's entrance observer (app.js): `.wait` elements start hidden only under
// html.js:not(.rm) (see styles/sections.css) and are released once, staggered by sibling index.
// Once per visit: the demo's project page was an overlay, so coming back never replayed an entrance.
// Here the home page is rendered again after a project page, so elements already released this visit
// (remembered by their place among the page's `.wait` elements) are shown at once, before the first
// paint and without their transition; the rest still wait for the visitor to reach them.
// Elements inside `[data-own-entrance]` play an entrance of their own (the sideways "What I do" row,
// lib/areas.client.ts) and are skipped; they still count for the places of the others.

const released = new Set<number>();

/** Shows a `.wait` element at once, without its transition (also used by lib/areas.client.ts). */
export function showNow(el: HTMLElement) {
  const inner = el.firstElementChild as HTMLElement | null;
  el.style.transition = "none";
  if (inner) inner.style.transition = "none";
  el.classList.remove("wait");
  void el.offsetWidth; // apply the shown state before the transition comes back
  el.style.transition = "";
  if (inner) inner.style.transition = "";
}

export function useEntrances(): void {
  useClientLayoutEffect(() => {
    const all = Array.from(document.querySelectorAll<HTMLElement>(".wait"));
    const place = new Map(all.map((el, i) => [el, i]));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          const parent = el.parentElement;
          const sibs = parent
            ? Array.from(parent.querySelectorAll(".wait")).filter((n) => n.parentElement === parent)
            : [];
          const i = Math.max(0, sibs.indexOf(el));
          el.style.transitionDelay = `${i * 80}ms`;
          const inner = el.firstElementChild as HTMLElement | null;
          if (inner && el.classList.contains("rise")) inner.style.transitionDelay = `${i * 90}ms`;
          el.classList.remove("wait");
          const k = place.get(el);
          if (k !== undefined) released.add(k);
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    all.forEach((el, i) => {
      if (el.closest("[data-own-entrance]")) return;
      if (released.has(i)) showNow(el);
      else io.observe(el);
    });
    return () => io.disconnect();
  }, []);
}
