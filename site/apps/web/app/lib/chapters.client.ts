import { chapterAt, chapterHeight, chapterPlay, chapterScrollY, wordShift } from "./chapters";
import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { layoutMap, playMap } from "./moduleMap.client";
import { scrollToY } from "./scroll.client";
import { showNow } from "./useEntrances";

// Projects B "Chapters" (phase 6i, owner's pick 6 Dec; the snapshot's `projects` module in design/demo/src/extras.js,
// behaviour and numbers kept). Pinned layout only (wide screen, mouse, normal motion): each project is a full-screen
// chapter. Left: its number, a very large title, its line, its technology, "View project". Right: its module map on a
// dark panel, which the scroll plays (lib/moduleMap.client.ts): an amber job token goes from box to box and each box
// it reaches lights up and stays lit. Behind: a huge outlined word that moves a quarter as far as the page.
// Phones, touch, reduced motion, no JavaScript and a window too short for a chapter (`nofit`) keep the column of
// cards with large numbers (styles/chapters.css).
//
// - The layout is CSS first (html.pinned, set before the first paint by root.tsx's head script, with the box's height
//   in CSS); this module measures whether a chapter fits, writes the exact height, and drives the frame.
// - Keyboard focus landing on a card that is not on screen scrolls the page to its chapter.
// - flyFrom(card): what the card-to-page move starts from in this view, the chapter's diagram panel.
// Styles are written only when their value changes. stop() undoes everything.

export interface Chapters {
  /** The element the card-to-page move grows from for this card (its diagram panel), or null in the cards view. */
  flyFrom(card: HTMLElement): HTMLElement | null;
  stop(): void;
}

const NONE: Chapters = { flyFrom: () => null, stop: () => {} };

/** Chapters whose map has drawn in this visit (by slug): after Back it shows drawn at once, never plays again. */
const drawn = new Set<string>();

/** Shows a map drawn at once, without its draw-in transitions (styles/maps.css `.mm-now`). */
function drawNow(fig: HTMLElement) {
  fig.classList.add("mm-now");
  fig.classList.remove("wait");
  void fig.offsetWidth; // apply the drawn state before the transitions come back
  fig.classList.remove("mm-now");
}

export function startChapters(section: HTMLElement): Chapters {
  const env = initEnv();
  const host = section.querySelector<HTMLElement>(".cards");
  const stage = section.querySelector<HTMLElement>(".pj-stage");
  const left = section.querySelector<HTMLElement>(".pj-left");
  const list = section.querySelector<HTMLElement>(".pj-list");
  if (env.layout !== "pinned" || !host || !stage || !left || !list) return NONE;
  const cards = Array.from(list.querySelectorAll<HTMLElement>(".card"));
  const mapEls = Array.from(section.querySelectorAll<HTMLElement>(".pj-map"));
  const figs = mapEls.map((m) => m.querySelector<HTMLElement>("figure.mm")!);
  const words = Array.from(section.querySelectorAll<HTMLElement>(".pj-words span"));
  const n = cards.length;
  if (!n || figs.length !== n || figs.some((f) => !f)) return NONE;

  let active = false,
    cur = -1,
    lastWord = "",
    stopped = false,
    first = true;
  const slugs = cards.map((c) => c.dataset.slug ?? "");

  function setCur(i: number) {
    cur = i;
    cards.forEach((c, k) => c.classList.toggle("on", k === i));
    mapEls.forEach((m, k) => m.classList.toggle("on", k === i));
    words.forEach((w, k) => w.classList.toggle("on", k === i));
  }

  function clear() {
    host!.style.height = "";
    setCur(-1);
    words.forEach((w) => (w.style.transform = ""));
    lastWord = "";
  }

  function measure(H: number) {
    // a reload below the section that lands in the cards view: keep the visitor's place when the box shrinks
    const was = first ? { y: window.scrollY, h: host!.offsetHeight, bottom: host!.getBoundingClientRect().bottom } : null;
    first = false;
    section.classList.remove("nofit");
    // what a chapter holds must fit the screen; if it cannot, the cards are shown instead
    figs.forEach(layoutMap);
    const cs = getComputedStyle(stage!);
    const room = stage!.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const tall = Math.max(left!.offsetHeight, ...mapEls.map((m) => m.offsetHeight));
    active = tall <= room + 1;
    if (!active) {
      section.classList.add("nofit");
      clear();
      cards.forEach((c) => c.classList.remove("wait")); // the list as it is elsewhere, shown at once
      // (only if the browser's own scroll anchoring has not already moved the page)
      if (was && was.bottom <= 0 && window.scrollY === was.y) {
        const d = host!.offsetHeight - was.h;
        if (d) window.scrollBy({ top: d, behavior: "instant" });
      }
      return;
    }
    cards.forEach((c) => c.classList.contains("wait") && showNow(c)); // the chapter is their entrance
    const h = `${chapterHeight(H, n)}px`;
    if (host!.style.height !== h) host!.style.height = h;
    cur = -1;
    lastWord = "";
  }

  function draw(H: number) {
    if (!active) return;
    const r = host!.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) return;
    const at = chapterAt(r.top, r.height, H, n);
    if (at.i !== cur) setCur(at.i);
    const fig = figs[at.i]!;
    if (r.top < H * 0.5 && fig.classList.contains("wait")) {
      fig.classList.remove("wait"); // its boxes and lines draw in once it is on screen
      drawn.add(slugs[at.i]!);
    }
    figs.forEach((f, k) => playMap(f, chapterPlay(k, at.i, at.u)));
    const w = wordShift(at.p);
    if (w !== lastWord) {
      lastWord = w;
      for (const el of words) el.style.transform = `translate3d(${w}vw, 0, 0)`;
    }
  }

  // keyboard: focus on a card that is not the one on screen scrolls the page to its chapter
  const onFocusIn = (e: FocusEvent) => {
    const card = (e.target as Element | null)?.closest?.(".card") as HTMLElement | null;
    const i = card ? cards.indexOf(card) : -1;
    // keyboard only: a mouse click on a card starts the fly, never a scroll
    if (!active || i < 0 || !card!.matches(":focus-visible")) return;
    const r = host.getBoundingClientRect(),
      H = window.innerHeight;
    if (i === chapterAt(r.top, r.height, H, n).i && Math.abs(stage.getBoundingClientRect().top) < 2) return;
    scrollToY(chapterScrollY(r.top + window.scrollY, r.height, H, n, i));
  };
  host.addEventListener("focusin", onFocusIn);

  // measured and drawn before the first paint (this runs in a layout effect), so nothing shifts
  measure(window.innerHeight);
  // maps already drawn this visit (back from a project page) show drawn, without playing their draw-in again
  figs.forEach((f, k) => drawn.has(slugs[k]!) && f.classList.contains("wait") && drawNow(f));
  draw(window.innerHeight);
  // the cards play no entrance of the page's observer while they are chapters
  if (active) list.dataset.ownEntrance = "";
  // box sizes depend on the font (the fit check and the lines): measure again once it is in
  void document.fonts?.ready.then(() => {
    if (stopped) return;
    measure(window.innerHeight);
    draw(window.innerHeight);
  });
  const off = registerTick((f) => {
    if (f.resized) measure(f.H);
    draw(f.H);
  });

  return {
    flyFrom(card) {
      const i = cards.indexOf(card);
      return active && i >= 0 ? ((figs[i]!.firstElementChild as HTMLElement | null) ?? null) : null;
    },
    stop() {
      stopped = true;
      off();
      host.removeEventListener("focusin", onFocusIn);
      delete list.dataset.ownEntrance;
      section.classList.remove("nofit");
      clear();
    },
  };
}
