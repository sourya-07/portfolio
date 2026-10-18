import { areasLayout, areasLean, areasProgress, type AreasLayout } from "./areasArc";
import { setupAreasArc, type AreasArc } from "./areasArc.client";
import { initEnv } from "./env.client";
import { pillPlace } from "./ideas";
import { registerTick } from "./loop.client";
import { scrollToY } from "./scroll.client";
import { stageStore, type StageStore } from "./store";
import { showNow } from "./useEntrances";

// "What I do" on the arc (owner's pick, 6 Dec: the demo's look B; before it, brief 6f's sideways row). The demo's
// `areas` module (design/demo/src/app.js) with the cards' part in lib/areasArc.client.ts (areas.js parts 2 and 4).
// Pinned layout only (wide screen, mouse, normal motion): the section holds the screen while the page scrolls about
// 4 screens; the paper cards stand on a drum that turns one card per AREAS_STEP screens, with short rests before
// and after (lib/areasArc.ts). The stacked layout, reduced motion and no JavaScript show the cards as a column
// (styles/areasArc.css), each drawing built as it comes up the screen (drawn and still under reduced motion); so
// does a wide but short window where a card's text would not fit its card (`nofit`).
//
// - The section's height comes from the demo's formula (H + lead + span + tail), on start, after each resize, once
//   the fonts are in and once the technology marks are in.
// - Phase 6g idea 2: the row of names on the heading's line. A mint pill (one background, clip-path from --l and
//   --r) slides and stretches from name to name with the progress (pillPlace(), no timed tween, so it can never lag
//   behind the cards); passed names are dark, the current one carries aria-current. A name is a link: pressing it
//   scrolls to where its card is the one in front.
// - The cards lean a little with scroll speed (a skew in front of the drum's turn): High tier only, like the project
//   cards (never under reduced motion: that is always the stacked layout).
// - The cards fade in once, when the row is first seen (their own entrance, so the page's entrance observer skips
//   them: `data-own-entrance` on the row). Once per visit, like the others.
// - Focus landing inside a card that is not the one in front scrolls the page until it is.
// Styles are written only when their value changes. Returns a function that undoes everything.

/** The cards' entrance has played this visit (the home page is rendered again after a project page). */
let entered = false;

export function startAreas(section: HTMLElement, store: StageStore = stageStore): () => void {
  const env = initEnv();
  const sticky = section.querySelector<HTMLElement>(".areas-sticky");
  const row = section.querySelector<HTMLElement>(".area-rows");
  const index = section.querySelector<HTMLElement>(".areas-index");
  if (!row) return () => {};
  const cards = Array.from(row.querySelectorAll<HTMLElement>(".area"));
  if (env.layout !== "pinned" || !sticky || !index) return startList(section, row, cards, env.reducedMotion);
  const names = Array.from(index.querySelectorAll<HTMLAnchorElement>("a"));
  const nameItems = names.map((a) => a.parentElement as HTMLElement);

  let active = false,
    layout: AreasLayout = { lead: 0, tail: 0, height: 0 },
    lean = 0,
    own = false, // this module plays the cards' entrance (not the page's entrance observer)
    lastPill = "",
    current = -1,
    boxes: [number, number][] = [],
    indexW = 0,
    stopped = false,
    timer = 0;
  // the cards: drawings in, marks on the chips (a chip gets wider then: measure again)
  const arc: AreasArc = setupAreasArc(section, row, cards, {
    reducedMotion: env.reducedMotion,
    onMarks: () => {
      if (!stopped) measure(window.innerHeight);
    },
  });

  const clear = () => {
    section.style.height = "";
  };
  const clearPill = () => {
    index.style.removeProperty("--l");
    index.style.removeProperty("--r");
    nameItems.forEach((li) => li.classList.remove("past", "cur"));
    names.forEach((a) => a.removeAttribute("aria-current"));
    lastPill = "";
    current = -1;
  };

  function measure(H: number) {
    const was = active;
    section.classList.remove("nofit");
    arc.begin();
    // the cards fill the screen by design, so the question is whether every card's text fits its card
    active = arc.fits();
    if (!active) {
      section.classList.add("nofit");
      clear();
      clearPill();
      indexW = 0;
      arc.measure(false);
    } else {
      layout = areasLayout(H, cards.length);
      const h = `${layout.height}px`;
      if (section.style.height !== h) section.style.height = h;
      // where each name sits in its row
      indexW = index!.offsetWidth;
      boxes = names.map((a) => [a.offsetLeft, a.offsetLeft + a.offsetWidth]);
      lastPill = "";
      current = -1;
      arc.measure(true);
    }
    // the row went to the list before its entrance played: show the cards (no observer of theirs will)
    if (was && !active && own) enter();
  }

  function draw(H: number) {
    // in the list the drawings are built as they come up the screen
    if (!active) return arc.frame(-1, H);
    const r = section.getBoundingClientRect();
    const t = areasProgress(r.top, r.height, H, layout.lead, layout.tail);
    lean = areasLean(lean, store.getState().scroll.vel, store.getState().tier === "high");
    arc.frame(t, H, lean); // the drum turns (with the small lean); each card's veil, drawing and loop follow
    if (indexW > 0) placePill(t);
  }

  // the page position at which card i is the one in front (the pill on its name)
  const cardIndexY = (i: number) => {
    const r = section.getBoundingClientRect(),
      span = r.height - window.innerHeight;
    return Math.round(r.top + window.scrollY + layout.lead + (i / Math.max(1, cards.length - 1)) * (span - layout.lead - layout.tail)) + 1;
  };

  function placePill(t: number) {
    const p = pillPlace(t, boxes, indexW);
    const key = `${p.l.toFixed(1)} ${p.r.toFixed(1)}`;
    if (key !== lastPill) {
      lastPill = key;
      index!.style.setProperty("--l", `${p.l.toFixed(1)}px`);
      index!.style.setProperty("--r", `${p.r.toFixed(1)}px`);
    }
    if (p.cur !== current) {
      current = p.cur;
      nameItems.forEach((li, j) => {
        li.classList.toggle("past", j < p.cur);
        li.classList.toggle("cur", j === p.cur);
      });
      names.forEach((a, j) => {
        if (j === p.cur) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    }
  }

  // a name is also a link: pressing it scrolls the page to where its card is the current one
  const onNameClick = (e: MouseEvent) => {
    // a new tab or window, a download: leave it to the browser
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.("a");
    const i = a ? names.indexOf(a) : -1;
    if (!active || i < 0) return;
    e.preventDefault();
    scrollToY(cardIndexY(i));
  };
  index.addEventListener("click", onNameClick);

  // the cards fade in, once, when the row is first seen
  function enter() {
    if (entered) return;
    entered = true;
    cards.forEach((c, i) => {
      c.style.transitionDelay = `${i * 80}ms`;
      c.classList.remove("wait");
    });
    timer = window.setTimeout(() => cards.forEach((c) => (c.style.transitionDelay = "")), cards.length * 80 + 950);
  }

  // keyboard: focus landing inside a card that is not the one in front scrolls the page until it is
  const onFocusIn = (e: FocusEvent) => {
    const card = (e.target as Element | null)?.closest?.(".area") as HTMLElement | null;
    const i = card ? cards.indexOf(card) : -1;
    if (!active || i < 0) return;
    // the browser may have pushed the page sideways to show it
    const fix = () => {
      if (window.scrollX) window.scrollTo({ left: 0, behavior: "instant" });
    };
    fix();
    requestAnimationFrame(fix);
    if (i === current && Math.abs(sticky.getBoundingClientRect().top) < 2) return;
    scrollToY(cardIndexY(i));
  };
  row.addEventListener("focusin", onFocusIn);

  // measured and drawn before the first paint (this runs in a layout effect), so nothing shifts
  measure(window.innerHeight);
  draw(window.innerHeight);
  let seen: IntersectionObserver | null = null;
  own = entered || active;
  if (own) row.dataset.ownEntrance = "";
  if (entered) cards.forEach(showNow);
  else if (active) {
    seen = new IntersectionObserver(
      (es) => {
        if (active && es.some((e) => e.isIntersecting)) {
          enter();
          seen?.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    seen.observe(row);
  } // else the list, as it is in the stacked layout: the page's entrance observer plays the cards
  // card heights depend on the font (the nofit check); re-measure once it is in
  void document.fonts?.ready.then(() => {
    if (!stopped) measure(window.innerHeight);
  });
  const off = registerTick((f) => {
    if (f.resized) measure(f.H);
    draw(f.H);
  });

  return () => {
    stopped = true;
    off();
    seen?.disconnect();
    window.clearTimeout(timer);
    row.removeEventListener("focusin", onFocusIn);
    index.removeEventListener("click", onNameClick);
    clearPill();
    delete row.dataset.ownEntrance;
    section.classList.remove("nofit");
    arc.begin();
    clear();
  };
}

// The list (phones, touch, reduced motion): only the drawings follow the scroll, built as they come up the screen;
// under reduced motion they are drawn complete and still (nothing to do on a frame).
function startList(section: HTMLElement, row: HTMLElement, cards: HTMLElement[], reducedMotion: boolean): () => void {
  let stopped = false;
  const arc = setupAreasArc(section, row, cards, {
    reducedMotion,
    onMarks: () => {
      if (!stopped) arc.measure(false);
    },
  });
  arc.begin();
  arc.measure(false);
  void document.fonts?.ready.then(() => {
    if (!stopped) arc.measure(false);
  });
  const off = reducedMotion
    ? () => {}
    : registerTick((f) => {
        if (f.resized) arc.measure(false);
        arc.frame(-1, f.H);
      });
  return () => {
    stopped = true;
    off();
    arc.begin();
  };
}
