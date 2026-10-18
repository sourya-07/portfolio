import { AREA_SCENES } from "./areaScenes";
import { arcCard, arcCardPlace, arcRadius, arcRow, arcTurn, areasSpan, listCard, roundBuild } from "./areasArc";

// "What I do" on the arc: the cards' part (the demo's areas.js parts 2 and 4). lib/areas.client.ts owns the pin, the
// progress t and the pill, and calls this module at the places the demo's app.js calls `areasLook`: setup, begin,
// fits, span, measure, frame.
// - Each card's number with its thin rule and its veil are in the server-rendered page (components/sections/Areas.tsx);
//   the drawing (lib/areaScenes.ts, SVG text) goes into its empty panel here, and its data-v values become CSS custom
//   properties through the CSSOM (the CSP allows no style attributes). The panel has its size from the CSS, so nothing
//   shifts when the drawing comes in.
// - The one-tone mark of each technology that has one (three/tech.client.ts, the chunk the Skills and the run already
//   load) goes in front of its chip's words once that chunk is in; the words stay exactly as they are.
// - A drawing is built by one number, --k (0 to 1), on its panel; its rule fills by scaleX; the card that is current
//   carries .on (its small loop runs, styles/areasArc.css; never under reduced motion).
// - Held: the cards stand on a drum (each one's place once, in measure), and one transform on the row turns it
//   (the approved lean is a skew in front of it).
// Styles are written only when their value changes.

export interface AreasArc {
  /** Start of a measure: puts back everything a frame may have set. */
  begin(): void;
  /** Held on the screen: does every card's text fit inside its card? If not, the section shows the list. */
  fits(): boolean;
  /** How far the page scrolls while the cards pass (px). */
  span(H: number): number;
  /** End of a measure: `held` says whether the section holds the screen. */
  measure(held: boolean): void;
  /** Once a frame: t = how far the cards have come (0..1), or -1 in the list; lean = the approved lean (degrees). */
  frame(t: number, H: number, lean?: number): void;
}

interface Part {
  el: HTMLElement;
  text: HTMLElement | null;
  viz: HTMLElement;
  veil: HTMLElement | null;
  fill: HTMLElement | null;
  k: number;
  p: number;
  dim: number;
  on: boolean;
  top: number;
  h: number;
  cardTop: number;
  cardH: number;
}

/** Copies a data-v ("--s:0.14;--d:0.3;--x:-70px") into custom properties on the element. */
export function applyVars(el: HTMLElement | SVGElement) {
  const v = el.dataset.v;
  if (!v) return;
  for (const pair of v.split(";")) {
    const at = pair.indexOf(":");
    if (at > 0) el.style.setProperty(pair.slice(0, at).trim(), pair.slice(at + 1).trim());
  }
}

/** The mark for a technology's name, as the demo matches it: lower case, then without ".js", then the name in brackets. */
export function markFor(tech: ReadonlyMap<string, string>, name: string): string {
  const k = name.toLowerCase(),
    inside = /\(([^)]+)\)/.exec(k)?.[1];
  return tech.get(k) ?? tech.get(k.replace(/\.js$/, "")) ?? (inside ? tech.get(inside) : undefined) ?? "";
}

const SVG = "http://www.w3.org/2000/svg";

/**
 * How far a card in the list is shifted down by its entrance (`.fade.wait`: translateY(22px), or part of it while the
 * entrance plays). The list places each drawing by its place in the column, without that shift: the demo's cards get
 * html.js only when its script starts, so their shift begins as a transition from 0 and its measure reads them
 * unshifted. The site's head script sets html.js before the first paint, so the shift is already there when the site
 * measures; it is taken off here, so each drawing is built at the same scroll point as in the demo.
 */
function shiftY(el: HTMLElement): number {
  const t = getComputedStyle(el).transform;
  return t && t !== "none" && typeof DOMMatrixReadOnly === "function" ? new DOMMatrixReadOnly(t).m42 : 0;
}

/**
 * Prepares the cards (drawings in, their values set, marks on the chips once loaded) and returns the hooks.
 * `onMarks` runs after the marks went in (a chip got wider: the caller measures again). Safe to call again on the
 * same section: nothing is added twice.
 */
export function setupAreasArc(
  section: HTMLElement,
  row: HTMLElement,
  cards: HTMLElement[],
  opts: { reducedMotion: boolean; onMarks?: () => void },
): AreasArc {
  const parts: Part[] = cards.map((el, i) => {
    const viz = el.querySelector<HTMLElement>(".area-viz") ?? el.appendChild(document.createElement("span"));
    if (!viz.firstElementChild && AREA_SCENES[i]) {
      viz.innerHTML = AREA_SCENES[i];
      viz.querySelectorAll<SVGElement>("[data-v]").forEach(applyVars);
    }
    return {
      el,
      text: el.querySelector<HTMLElement>(":scope > div"),
      viz,
      veil: el.querySelector<HTMLElement>(".area-veil"),
      fill: el.querySelector<HTMLElement>(".area-no u"),
      k: -1,
      p: -1,
      dim: -1,
      on: false,
      top: 0,
      h: 1,
      cardTop: 0,
      cardH: 1,
    };
  });

  // the marks: once their chunk is in (it may already be, for the Skills)
  if (!cards.some((c) => c.querySelector(".chip-ic"))) {
    void import("../three/tech.client").then(({ TECH }) => {
      const tech = new Map(TECH.map(([n, d]) => [n.toLowerCase(), d]));
      let added = false;
      for (const c of cards)
        for (const chip of c.querySelectorAll<HTMLElement>(".chip")) {
          if (chip.querySelector(".chip-ic")) continue;
          const d = markFor(tech, chip.textContent ?? "");
          if (!d) continue;
          const svg = document.createElementNS(SVG, "svg");
          svg.setAttribute("class", "chip-ic");
          svg.setAttribute("viewBox", "0 0 24 24");
          svg.setAttribute("aria-hidden", "true");
          const path = document.createElementNS(SVG, "path");
          path.setAttribute("d", d);
          svg.appendChild(path);
          chip.prepend(svg);
          added = true;
        }
      if (added) opts.onMarks?.();
    });
  }

  const pad = row.parentElement;
  let pinned = false,
    R = 0,
    lastRow = "";

  // one card's drawing: k = how far it is built (0..1), p = how far its rule is filled, live = its loop runs
  function put(c: Part, k0: number, p0: number, live: boolean) {
    const [k, p] = roundBuild(k0, p0);
    if (k !== c.k) c.viz.style.setProperty("--k", String((c.k = k)));
    if (p !== c.p && c.fill) c.fill.style.transform = `scaleX(${(c.p = p)})`;
    if (live !== c.on) c.el.classList.toggle("on", (c.on = live));
  }

  function begin() {
    if (pad) pad.style.perspectiveOrigin = "";
    row.style.transform = "";
    lastRow = "";
    for (const c of parts) {
      c.el.style.transform = "";
      if (c.veil) c.veil.style.opacity = "";
      c.viz.style.removeProperty("--k");
      if (c.fill) c.fill.style.transform = "";
      c.el.classList.remove("on");
      c.k = c.p = c.dim = -1;
      c.on = false;
    }
  }

  const fits = () =>
    parts.every((c) => (!c.text || c.text.scrollHeight <= c.text.clientHeight + 1) && c.el.scrollWidth <= c.el.clientWidth + 1);

  function measure(held: boolean) {
    pinned = held;
    if (pinned) {
      // the cards stand on a drum: each one's place on it once. The eye is level with the middle of the cards (read
      // before they are placed), so the far cards shrink evenly above and below.
      const box = row.getBoundingClientRect();
      R = arcRadius(parts[0]?.el.offsetWidth ?? 0);
      if (pad) pad.style.perspectiveOrigin = `50% ${Math.round(box.top - pad.getBoundingClientRect().top + box.height / 2)}px`;
      parts.forEach((c, i) => (c.el.style.transform = arcCardPlace(i, R)));
      return;
    }
    const top = section.getBoundingClientRect().top;
    for (const c of parts) {
      const b = c.viz.getBoundingClientRect(),
        e = c.el.getBoundingClientRect(),
        s = shiftY(c.el);
      c.top = b.top - s - top;
      c.h = b.height;
      c.cardTop = e.top - s - top;
      c.cardH = e.height;
    }
    // nothing moves: every drawing complete and still
    if (opts.reducedMotion) for (const c of parts) put(c, 1, 1, false);
  }

  // the list: a drawing is built as it comes up the screen; the built one nearest the reading line is live
  function frameList(H: number) {
    if (opts.reducedMotion) return;
    const top = section.getBoundingClientRect().top;
    if (top > H || top + section.offsetHeight < 0) {
      // off screen: no drawing keeps its loop running (the built state stays, so coming back shows no jump)
      for (const c of parts) if (c.on) c.el.classList.toggle("on", (c.on = false));
      return;
    }
    let best = -1,
      bestD = Infinity;
    const s = parts.map((c, i) => {
      const r = listCard(top + c.top, c.h, top + c.cardTop, c.cardH, H);
      if (r.off < bestD) {
        best = i;
        bestD = r.off;
      }
      return r;
    });
    parts.forEach((c, i) => put(c, s[i]!.k, s[i]!.p, i === best));
  }

  // held: the drum turns with the scroll (one transform on the row); each card's veil, drawing and loop follow
  function frameArc(t: number, lean: number) {
    const { f, fl } = arcTurn(t, parts.length);
    const rt = arcRow(f, R, lean);
    if (rt !== lastRow) row.style.transform = lastRow = rt;
    parts.forEach((c, i) => {
      const s = arcCard(i, f, fl);
      if (s.dim !== c.dim && c.veil) c.veil.style.opacity = String((c.dim = s.dim));
      put(c, s.k, s.p, s.live);
    });
  }

  return {
    begin,
    fits,
    span: (H) => areasSpan(parts.length, H),
    measure,
    frame(t, H, lean = 0) {
      if (t < 0 || !pinned) frameList(H);
      else frameArc(t, lean);
    },
  };
}
