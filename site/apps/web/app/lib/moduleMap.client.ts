import type { MapShape } from "@portfolio/content";
import { litNodes, mapJoin, mapShape, playState, routeLines, STACK_BELOW, tokenAlong, type PlayState, type Rect, type Shape } from "./moduleMap";

// Module maps in the browser (phase 6i; the snapshot's `maps` module, design/demo/src/extras.js). One piece of markup
// (components/ModuleMap.tsx), two ways to run it:
// - "flow" (project pages): it draws in when scrolled to (the core, the lines from the core outwards, the boxes),
//   then dots travel the lines slowly; they rest while it is off screen. Reduced motion: drawn and still (CSS).
// - "play" (Projects chapters, lib/chapters.client.ts): the scroll sends one job token from box to box; a box lights
//   when the token reaches it and stays lit. Classes change a few times per chapter; one transform moves per frame.
// The lines are SVG paths measured from where the boxes are; they are built here (created nodes, styles through the
// CSSOM, so no style attribute is ever parsed) and again whenever the map's width changes. A narrow map is one column
// (`stack`) and has no lines.

const SVG = "http://www.w3.org/2000/svg";

interface MapState {
  nodes: HTMLElement[];
  shape: Shape;
  at: number[];
  groups: SVGGElement[];
  paths: SVGPathElement[];
  lens: number[];
  tok: HTMLElement | null;
  done: number;
  key: string;
  width: number;
}

const state = new WeakMap<HTMLElement, MapState>();

/** Lays out one map (a `figure.mm`): stack or not, and its lines. Does nothing while it is not shown. */
export function layoutMap(fig: HTMLElement): void {
  if (!fig.offsetWidth) return;
  const grid = fig.firstElementChild as HTMLElement | null;
  const svg = fig.querySelector<SVGSVGElement>(".mm-lines");
  if (!grid || !svg) return;
  const nodes = Array.from(fig.querySelectorAll<HTMLElement>(".mm-node")).sort((a, b) => Number(a.dataset.n) - Number(b.dataset.n));
  const play = fig.classList.contains("mm-play");
  const stack = fig.offsetWidth < (play ? STACK_BELOW.play : STACK_BELOW.page);
  fig.classList.toggle("stack", stack);
  const shape = mapShape((fig.dataset.shape as MapShape) || "hub", nodes.length);
  const m: MapState = { nodes, shape, at: routeLines(shape), groups: [], paths: [], lens: [], tok: fig.querySelector(".mm-tok"), done: -1, key: "", width: fig.offsetWidth };
  state.set(fig, m);
  svg.replaceChildren();
  if (stack) return;
  const box: Rect[] = nodes.map((n) => ({
    l: n.offsetLeft,
    t: n.offsetTop,
    r: n.offsetLeft + n.offsetWidth,
    b: n.offsetTop + n.offsetHeight,
    cx: n.offsetLeft + n.offsetWidth / 2,
    cy: n.offsetTop + n.offsetHeight / 2,
  }));
  shape.links.forEach(([a, b], i) => {
    const j = mapJoin(box[a]!, box[b]!);
    const g = document.createElementNS(SVG, "g");
    g.style.setProperty("--i", String(i));
    g.style.transformOrigin = `${j.x1.toFixed(1)}px ${j.y1.toFixed(1)}px`;
    for (const cls of ["ln", "dot"]) {
      const p = document.createElementNS(SVG, "path");
      p.setAttribute("class", cls);
      p.setAttribute("d", j.d);
      g.appendChild(p);
    }
    svg.appendChild(g);
    const ln = g.firstElementChild as SVGPathElement;
    const len = typeof ln.getTotalLength === "function" ? ln.getTotalLength() : 0;
    g.style.setProperty("--len", len.toFixed(1));
    m.groups.push(g);
    m.paths.push(ln);
    m.lens.push(len);
  });
}

/** Projects chapters: plays a map at u (0..1). Lights boxes and lines as the token passes; moves the token. */
export function playMap(fig: HTMLElement, u: number): void {
  const m = state.get(fig);
  if (!m) return;
  const R = m.shape.route;
  const s: PlayState = playState(u, R.length);
  if (s.done !== m.done) {
    m.done = s.done;
    const lit = litNodes(m.shape, s.done, u);
    m.nodes.forEach((n, i) => n.classList.toggle("lit", lit.has(i)));
    m.shape.links.forEach(([a, b], i) => m.groups[i]?.classList.toggle("lit", lit.has(a) && lit.has(b)));
  }
  if (!m.tok || !m.paths.length) return;
  const key = s.hidden ? "x" : `${s.j} ${s.f.toFixed(3)}`;
  if (key === m.key) return;
  m.key = key;
  if (s.hidden) {
    m.tok.style.opacity = "0";
    return;
  }
  const li = m.at[s.j]!,
    path = m.paths[li]!;
  const p = path.getPointAtLength(m.lens[li]! * tokenAlong(s.f));
  m.tok.style.opacity = "1";
  m.tok.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${((s.j + s.f) * 180).toFixed(0)}deg)`;
}

/**
 * Project pages: lays out every map under `root`, draws each in when it is scrolled to, runs its dots only while it is
 * on screen, and lays it out again when its width changes. Returns a function that stops all of it.
 */
export function startFlowMaps(root: ParentNode): () => void {
  const figs = Array.from(root.querySelectorAll<HTMLElement>("figure.mm:not(.mm-play)"));
  if (!figs.length) return () => {};
  figs.forEach(layoutMap);
  const seen = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        const fig = e.target as HTMLElement;
        if (e.isIntersecting) fig.classList.remove("wait");
        fig.classList.toggle("flow", e.isIntersecting);
      }
    },
    { rootMargin: "0px 0px -12% 0px" },
  );
  const sized = typeof ResizeObserver === "function"
    ? new ResizeObserver((es) => {
        for (const e of es) {
          const fig = e.target as HTMLElement;
          if (fig.offsetWidth !== state.get(fig)?.width) layoutMap(fig);
        }
      })
    : null;
  figs.forEach((f) => {
    seen.observe(f);
    sized?.observe(f);
  });
  // box sizes depend on the font: lay out again once it is in
  let stopped = false;
  void document.fonts?.ready.then(() => {
    if (!stopped) figs.forEach(layoutMap);
  });
  return () => {
    stopped = true;
    seen.disconnect();
    sized?.disconnect();
  };
}
