import { applyVars } from "./areasArc.client";
import {
  deckFits,
  deckLayout,
  deckMode,
  deckPeek,
  deckPicture,
  deckSheet,
  deckSlot,
  deckState,
  pileSheet,
  pileTop,
  roundK,
  slotPath,
  storyRestY,
  TOKEN_LANDS_IN,
  tokenLook,
  tokenTransform,
  type DeckLayout,
  type DeckMode,
  type SlotPath,
} from "./deck";
import { initEnv, reducedMotionNow } from "./env.client";
import { EXP_SCENES } from "./expScenes";
import { registerTick } from "./loop.client";
import { approachProgress } from "./motion";
import { scrollToY } from "./scroll.client";
import { scrollHeight } from "./steadyHeight";

// Experience, direction A "Deck" (owner's pick, 6 Dec): the demo's experience.js parts 2 and 3 (SHARED setup/measure/
// put/setTf, lookA) on the site. The maths is in lib/deck.ts; the styles in styles/experience.css.
// - The page (components/sections/Experience.tsx) already holds each story's tag, its empty screen and its veil, the
//   slots and the token; here each screen gets its picture (lib/expScenes.ts, SVG text) and the picture's data-v values
//   become style values through the CSSOM (the CSP allows no style attributes).
// - The layout: `deck` where the section holds the screen (html.pinned) and every sheet's words fit in it; `list` under
//   reduced motion or when they do not fit (.xp-nofit); `pile` on phones and touch. styles/experience.css picks the
//   same from the classes on <html>, so the first paint before this runs is already the right layout; data-xp on the
//   section only says which one runs (for tests and the picture tools).
// - The slots are the buttons the old track's gates were: a press scrolls to where that story rests in front; the
//   story it reaches is announced once in the polite live region (scrolling itself announces nothing). The current
//   slot carries aria-current="step". Focus arriving in the slots during the approach glides the page to the pin.
// - M8: the hero token lands in the deck (lib/deck.ts tokenLook; TOKEN_LANDS_IN picks the first slot or the first
//   sheet). While focus is in the slots it is held as landed.
// - Loops run only on the story in front, never under reduced motion (also after a change made mid-visit).
// Styles are written only when their value changes. Returns a function that undoes everything.

interface Part {
  el: HTMLElement;
  h3: HTMLElement | null;
  panel: HTMLElement | null;
  tag: HTMLElement | null;
  screen: HTMLElement;
  veil: HTMLElement | null;
  k: number;
  live: boolean;
  tf: string;
  op: string;
  dim: number;
  z: string;
  out: boolean;
  h: number;
  top: number;
  slot: SlotPath;
}

interface Slot {
  el: HTMLElement;
  done: number;
  cls: string;
  u: number;
}

/** A slot press waits this long (ms) at most for its story to come in front before the announcement is dropped. */
const ANNOUNCE_WAIT = 3000;
const NO_PATH: SlotPath = { x: 0, y: 0, sx: 1, sy: 1 };

export function startDeck(section: HTMLElement): () => void {
  const env = initEnv();
  const sticky = section.querySelector<HTMLElement>(".exp-sticky");
  const box = section.querySelector<HTMLElement>(".stories");
  const slotList = section.querySelector<HTMLElement>(".xp-slots");
  const token = section.querySelector<HTMLElement>(".xp-token");
  const liveRegion = section.querySelector<HTMLElement>(".exp-live");
  if (!sticky || !box) return () => {};
  const parts: Part[] = Array.from(box.querySelectorAll<HTMLElement>(".story")).map((el, i) => {
    const screen = el.querySelector<HTMLElement>(".xp-screen") ?? el.appendChild(document.createElement("div"));
    if (!screen.firstElementChild && EXP_SCENES[i]) {
      screen.innerHTML = EXP_SCENES[i];
      screen.querySelectorAll<SVGElement>("[data-v]").forEach(applyVars);
    }
    return {
      el,
      h3: el.querySelector<HTMLElement>("h3"),
      panel: el.querySelector<HTMLElement>(".story-panel"),
      tag: el.querySelector<HTMLElement>(".xp-tag"),
      screen,
      veil: el.querySelector<HTMLElement>(".xp-veil"),
      k: -1,
      live: false,
      tf: "",
      op: "",
      dim: -1,
      z: "",
      out: false,
      h: 1,
      top: 0,
      slot: NO_PATH,
    };
  });
  const slots: Slot[] = Array.from(section.querySelectorAll<HTMLElement>(".xp-slot")).map((el) => ({ el, done: -1, cls: "", u: -1 }));
  const n = parts.length;
  const start: DeckMode = deckMode(env.layout === "pinned", env.reducedMotion);

  let mode: DeckMode = start,
    layout: DeckLayout = { lead: 0, tail: 0, height: 0 },
    peek = 0,
    current = -1, // the story in front (round(F)), carried by aria-current
    rest = 0, // the slots' top inside the held box: where the approach ends (M8)
    from = { x: 0, y: 0 }, // the token's start, from its landing point
    tok = "", // the token's last transform and opacity
    focusInside = false,
    announce = -1,
    announceUntil = 0,
    announceTimer = 0,
    measuredW = 0, // phase 9b: the window the last measure was made for (a toolbar step leaves both as they are)
    measuredH = 0,
    stopped = false;

  // one picture: k = how far it is built (0..1), live = its loop runs
  const put = (c: Part, k: number, live: boolean) => {
    k = roundK(k);
    if (k !== c.k) {
      c.k = k;
      c.screen.style.setProperty("--k", String(k));
    }
    live = live && !reducedMotionNow();
    if (live !== c.live) {
      c.live = live;
      c.screen.classList.toggle("xp-live", live);
    }
  };
  // a sheet: transform (null: keep), opacity, veil, z-index. A sheet that is not shown stays in the page for screen
  // readers and find-in-page.
  const setTf = (c: Part, tf: string | null, op: string, dim: number, z: string) => {
    if (tf !== null && tf !== c.tf) c.el.style.transform = c.tf = tf;
    if (op !== c.op) c.el.style.opacity = c.op = op;
    dim = Math.round(dim * 100) / 100;
    if (dim !== c.dim) {
      c.dim = dim;
      if (c.veil) c.veil.style.opacity = String(dim);
    }
    if (z !== c.z) c.el.style.zIndex = c.z = z;
  };
  const setCurrent = (j: number) => {
    current = j;
    slots.forEach((s, k) => {
      if (k === j) s.el.setAttribute("aria-current", "step");
      else s.el.removeAttribute("aria-current");
    });
  };
  const hideToken = () => {
    if (!token || tok === "hidden") return;
    tok = "hidden";
    token.style.transform = "";
    token.style.opacity = "0";
  };

  // everything a frame may have set is put back
  function reset() {
    section.style.height = "";
    section.classList.remove("xp-nofit");
    box!.style.removeProperty("--peek");
    for (const c of parts) {
      c.el.style.transform = "";
      c.el.style.opacity = "";
      c.el.style.zIndex = "";
      c.el.style.removeProperty("--xp-top");
      c.el.classList.remove("xp-out");
      if (c.veil) c.veil.style.opacity = "";
      c.tf = c.op = c.z = "";
      c.dim = -1;
      c.out = false;
    }
    for (const s of slots) {
      s.el.style.removeProperty("--done");
      s.el.style.removeProperty("--u");
      s.el.classList.remove("cur", "done");
      s.done = -1;
      s.cls = "";
      s.u = -1;
    }
    if (token) {
      token.style.transform = "";
      token.style.opacity = "";
      token.style.removeProperty("--tok-x");
      token.style.removeProperty("--tok-y");
    }
    tok = "";
    current = -1;
  }

  // which layout runs, and its sizes (start, resize, fonts in)
  function measure(H: number) {
    measuredW = window.innerWidth;
    measuredH = H;
    reset();
    mode = start;
    if (mode === "deck") {
      peek = deckPeek(H);
      box!.style.setProperty("--peek", `${peek}px`);
      // every sheet's words must fit inside it; on a window too short for that the still list is shown instead
      const report = parts.map((c): [number, number] => {
        const cs = getComputedStyle(c.el);
        return [
          (c.h3?.offsetHeight ?? 0) + (c.panel?.offsetHeight ?? 0),
          Math.floor(c.el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)),
        ];
      });
      if (!deckFits(report)) {
        mode = "list";
        section.classList.add("xp-nofit");
        box!.style.removeProperty("--peek");
      }
    }
    section.dataset.xp = mode;
    if (mode === "list") {
      for (const c of parts) put(c, 1, false);
      return;
    }
    if (mode === "deck") {
      layout = deckLayout(H, n);
      section.style.height = `${layout.height}px`;
      const b = parts[0]!.el.getBoundingClientRect();
      parts.forEach((c, i) => {
        const s = slots[i]?.el.getBoundingClientRect();
        c.slot = s ? slotPath(b, s) : NO_PATH;
      });
      measureToken();
    } else {
      parts.forEach((c, i) => {
        c.h = c.el.offsetHeight;
        c.top = pileTop(H, i, c.h);
        c.el.style.setProperty("--xp-top", `${c.top}px`);
      });
    }
  }

  // M8: the landing point (the first slot, or the first sheet's tag), the token's start (the middle of the slot row)
  // and where the approach ends (the slots' top inside the held box), all inside the held box
  function measureToken() {
    const target = TOKEN_LANDS_IN === "slot" ? slots[0]?.el : parts[0]?.tag;
    if (!token || !slotList || !target) return;
    const sr = sticky!.getBoundingClientRect(),
      tr = target.getBoundingClientRect(),
      row = slotList.getBoundingClientRect();
    const land = { x: tr.left + tr.width / 2 - sr.left, y: tr.top + tr.height / 2 - sr.top };
    from = { x: row.left + row.width / 2 - sr.left - land.x, y: row.top + row.height / 2 - sr.top - land.y };
    rest = row.top - sr.top;
    token.style.setProperty("--tok-x", `${land.x.toFixed(1)}px`);
    token.style.setProperty("--tok-y", `${land.y.toFixed(1)}px`);
  }

  function frameDeck(H: number) {
    const r = section.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) return;
    const s = deckState(r.top, r.height, H, n, layout.lead, layout.tail);
    for (let j = 0; j < n; j++) {
      const c = parts[j]!,
        look = deckSheet(j, s.F, s.i, peek, s.fan, c.slot);
      setTf(c, look.tf, look.op, look.dim, look.z);
      if (look.out !== c.out) {
        c.out = look.out;
        c.el.classList.toggle("xp-out", c.out);
      }
      const sl = slots[j];
      if (sl) {
        const v = deckSlot(j, s, n, look.done);
        if (v.done !== sl.done) {
          sl.done = v.done;
          sl.el.style.setProperty("--done", String(v.done));
        }
        if (v.cls !== sl.cls) {
          if (sl.cls) sl.el.classList.remove(sl.cls);
          if (v.cls) sl.el.classList.add(v.cls);
          sl.cls = v.cls;
        }
        if (v.u !== sl.u) {
          sl.u = v.u;
          sl.el.style.setProperty("--u", String(v.u));
        }
      }
      const pic = deckPicture(j, s, n);
      put(c, pic.k, pic.live);
    }
    const cur = Math.round(s.F);
    if (cur !== current) setCurrent(cur);
    if (announce >= 0) {
      if (cur === announce && s.u < 0.7) say(cur);
      if ((cur === announce && s.u < 0.7) || performance.now() > announceUntil) announce = -1;
    }
    // M8: the token, until the section is held
    if (token) {
      const a = focusInside ? 1 : approachProgress(r.top, rest, H);
      if (a >= 1) hideToken();
      else {
        const t = tokenLook(a, from),
          tf = tokenTransform(t),
          op = t.op.toFixed(3);
        if (`${tf}|${op}` !== tok) {
          tok = `${tf}|${op}`;
          token.style.transform = tf;
          token.style.opacity = op;
        }
      }
    }
  }

  function framePile(H: number) {
    const r = section.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) return;
    const tops = parts.map((c) => c.el.getBoundingClientRect().top);
    for (let j = 0; j < n; j++) {
      const c = parts[j]!,
        p = pileSheet(H, c.top, c.h, tops[j]!, j < n - 1 ? tops[j + 1]! : null);
      setTf(c, p.tf, "1", p.dim, "");
      put(c, p.k, p.live);
    }
  }

  const frame = (H: number) => {
    if (mode === "deck") frameDeck(H);
    else if (mode === "pile") framePile(H);
  };

  const say = (i: number) => {
    if (!liveRegion) return;
    const title = parts[i]?.h3?.textContent ?? "";
    // cleared first, so the same story pressed twice is announced again
    liveRegion.textContent = "";
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => {
      liveRegion.textContent = `${i + 1} of ${n}: ${title}`;
    }, 60);
  };

  // a slot press: to where its story rests in front
  const onSlot = (e: MouseEvent) => {
    const b = (e.target as Element | null)?.closest?.(".xp-slot");
    const k = b ? slots.findIndex((s) => s.el === b) : -1;
    if (k < 0 || mode !== "deck") return;
    const r = section.getBoundingClientRect();
    scrollToY(storyRestY(r.top + window.scrollY, r.height, window.innerHeight, k, n, layout.lead, layout.tail));
    announce = k;
    announceUntil = performance.now() + ANNOUNCE_WAIT;
  };
  const onFocusIn = () => {
    focusInside = true;
    const top = section.getBoundingClientRect().top;
    // focus arrived during the approach (Tab from above): glide to the pin so the focused slot is seen
    if (mode === "deck" && top > 0) scrollToY(top + window.scrollY);
  };
  const onFocusOut = (e: FocusEvent) => {
    focusInside = e.relatedTarget instanceof Node && !!slotList?.contains(e.relatedTarget);
  };
  slotList?.addEventListener("click", onSlot);
  slotList?.addEventListener("focusin", onFocusIn);
  slotList?.addEventListener("focusout", onFocusOut);

  // measured and drawn now (this runs in a layout effect) and again after this commit's layout effects (React Router
  // restores the scroll in one), so a reload or return at depth never paints a frame of the wrong state
  measure(scrollHeight());
  frame(scrollHeight());
  queueMicrotask(() => {
    if (!stopped) frame(scrollHeight());
  });
  // the sheets' words depend on the font (the fit test, the pile's heights): measure again once it is in
  void document.fonts?.ready.then(() => {
    if (stopped) return;
    measure(scrollHeight());
    frame(scrollHeight());
  });
  const off =
    mode === "list" && start === "list"
      ? () => {}
      : registerTick((f) => {
          // phase 9b: the pile's sticky tops and picture progress use a height that holds still through a phone toolbar
          // step (lib/steadyHeight.ts); with a mouse it is the window height, as before
          const H = scrollHeight(f.W, f.H);
          if (f.resized && (H !== measuredH || f.W !== measuredW)) measure(H);
          frame(H);
        });

  return () => {
    stopped = true;
    off();
    slotList?.removeEventListener("click", onSlot);
    slotList?.removeEventListener("focusin", onFocusIn);
    slotList?.removeEventListener("focusout", onFocusOut);
    window.clearTimeout(announceTimer);
    reset();
    for (const c of parts) {
      c.screen.style.removeProperty("--k");
      c.screen.classList.remove("xp-live");
    }
    slots.forEach((s) => s.el.removeAttribute("aria-current"));
    delete section.dataset.xp;
  };
}
