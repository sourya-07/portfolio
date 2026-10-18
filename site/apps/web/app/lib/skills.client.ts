import { PROJECTS, SKILLS, SKILLS_WEB, STORIES } from "@portfolio/content";
import { initEnv } from "./env.client";
import { registerTick } from "./loop.client";
import { scrollToY } from "./scroll.client";
import {
  railProgress,
  rovingIndex,
  skillItems,
  usedIn,
  usedInSay,
  webFits,
  webLayout,
  webMeasure,
  webScrollYFor,
  webView,
  hubDrift,
  nodeDrift,
  type WebHub,
  type WebMeasure,
} from "./skillsWeb";
import { showNow } from "./useEntrances";

// Skills B "Web" and the A-style list (phase 6j; the demo's `skillsView`, final-picks snapshot src/extras.js, with its
// numbers). Which view shows is decided by the CSS from the layout mode (html.pinned) and `.nofit`, so it is right
// before this runs; this module builds the web, measures, and moves things with the frame loop (no scroll listener).
//
// Web (pinned layout): the tall box holds the screen (its height from webMeasure); the view moves from the centre to the
// first hub, then hub to hub, resting on each; the lit hub is amber, its lines lit, the rest steps back; the same group
// is written out on the left. A hub or skill that is pointed at, focused or tapped is the lit one while it is held, and
// a skill also lights its own line and says where it was used ("Used in: …", from the site's content). Keyboard: the
// seven hubs are the tab stops; the arrow keys walk the focused hub's own skills (rovingIndex), so Tab does not walk all
// 42 buttons; focus on a hub or skill whose group is not lit scrolls the page until it is.
// When the written-out group does not fit the held screen, or the web would be narrower than 520 px: `.nofit`, the list.
//
// List (stacked layout, reduced motion, nofit, no JavaScript): the groups hang on a line; a job token rides down it with
// the scroll and ticks each group's dot as it passes; each row's tiles arrive once as it comes into view.
// The rows themselves arrive one after another, 70 ms apart (phase 6g idea 7, held back until this redesign), once per
// visit. The one-tone marks (three/tech.client.ts, plain data) are loaded after the page and added to the tiles and the
// web's skills.
// Styles are written only when their value changes. Returns a function that undoes everything.

const SVG = "http://www.w3.org/2000/svg";

/** Rows whose entrance has played this visit (the home page is rendered again after a project page). */
const released = new Set<number>();

type Mode = "web" | "gates";

export function startSkills(section: HTMLElement): () => void {
  const env = initEnv();
  const rm = env.reducedMotion;
  const q = <T extends Element>(sel: string) => section.querySelector<T>(sel);
  const grid = q<HTMLElement>(".skills-grid"),
    list = q<HTMLElement>(".skill-rows"),
    tall = q<HTMLElement>(".web-tall"),
    stage = q<HTMLElement>(".web-stage"),
    web = q<HTMLElement>(".web"),
    world = q<HTMLElement>(".web-world"),
    lines = q<SVGSVGElement>(".web-lines"),
    read = q<HTMLElement>(".web-read"),
    rail = q<HTMLElement>(".sk-rail");
  if (!grid || !list || !tall || !stage || !web || !world || !lines || !read || !rail) return () => {};
  const railFill = rail.firstElementChild as HTMLElement,
    token = rail.lastElementChild as HTMLElement;
  const rows = Array.from(list.querySelectorAll<HTMLElement>(".skill-row"));
  const N = rows.length;
  const groups = SKILLS.map(([name, line]) => ({ name, items: skillItems(line) }));
  const hubs: WebHub[] = webLayout(groups);
  const pinned = env.layout === "pinned";

  // ----- the web, built once (only where it can be shown) -----
  const made: Element[] = [];
  let hubEls: HTMLButtonElement[] = [],
    nodeEls: HTMLButtonElement[] = [],
    lineGs: SVGGElement[] = [],
    skLines: SVGPathElement[][] = [];
  if (pinned) build();

  function path(d: string, cls: string, vars: Record<string, string>) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("class", cls);
    p.setAttribute("d", d);
    for (const [k, v] of Object.entries(vars)) p.style.setProperty(k, v);
    return p;
  }
  function button(cls: string, label: string, text: string, x: number, y: number, drift: [number, number]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.setAttribute("aria-label", label);
    b.style.left = `${x.toFixed(1)}px`;
    b.style.top = `${y.toFixed(1)}px`;
    b.style.setProperty("--d", `${drift[0]}s`);
    b.style.setProperty("--dl", `${drift[1]}s`);
    const i = document.createElement("i");
    const s = document.createElement("span");
    s.textContent = text;
    i.appendChild(s);
    b.appendChild(i);
    return b;
  }
  function build() {
    const P = (v: number) => v.toFixed(1);
    const me = document.createElement("span");
    me.className = "web-me";
    me.setAttribute("aria-hidden", "true");
    me.textContent = SKILLS_WEB.me;
    const frag = document.createDocumentFragment();
    frag.appendChild(me);
    hubs.forEach((h, i) => {
      const g = document.createElementNS(SVG, "g");
      g.dataset.g = String(i);
      const d = `M0 0L${P(h.x)} ${P(h.y)}`;
      g.append(path(d, "ln", {}), path(d, "dot", { "--len": P(Math.hypot(h.x, h.y)) }));
      const items = groups[i]!.items;
      const hub = button("web-hub", `${h.name}: ${items.join(", ")}`, h.name, h.x, h.y, hubDrift(i));
      hub.dataset.g = String(i);
      hub.dataset.say = items.join(" · ");
      hub.setAttribute("aria-describedby", "webKeys");
      frag.appendChild(hub);
      hubEls.push(hub);
      const mine: SVGPathElement[] = [];
      h.nodes.forEach((nd, k) => {
        const dn = `M${P(h.x)} ${P(h.y)}L${P(nd.x)} ${P(nd.y)}`;
        const ln = path(dn, "ln sk", {});
        mine.push(ln);
        g.append(ln, path(dn, "dot", { "--len": P(Math.hypot(nd.x - h.x, nd.y - h.y)), "--i": String(k + 1) }));
        const say = usedInSay(usedIn(nd.t, PROJECTS, STORIES), h.name);
        const node = button("web-node", `${nd.t}. ${say}`, nd.t, nd.x, nd.y, nodeDrift(i, k));
        node.tabIndex = -1; // reached with the arrow keys from its hub
        node.dataset.g = String(i);
        node.dataset.k = String(k);
        node.dataset.say = say;
        frag.appendChild(node);
        nodeEls.push(node);
      });
      skLines.push(mine);
      lines!.appendChild(g);
      lineGs.push(g);
      made.push(g);
    });
    world!.appendChild(frag);
    made.push(me, ...hubEls, ...nodeEls);
  }

  // ----- the one-tone marks, loaded after the page -----
  let stopped = false;
  const marks: Element[] = [];
  // (the same marks module as the tunnel's tiles, phase 6h: plain data, no three.js)
  void import("../three/tech.client").then(({ TECH }) => {
    if (stopped) return;
    const byName = new Map(TECH.map(([n, d]) => [n.toLowerCase(), d]));
    const markFor = (t: string) => byName.get(t.toLowerCase()) ?? byName.get(t.toLowerCase().replace(/\.js$/, ""));
    const icon = (d: string) => {
      const svg = document.createElementNS(SVG, "svg");
      svg.setAttribute("class", "sk-ic");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      const p = document.createElementNS(SVG, "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
      marks.push(svg);
      return svg;
    };
    for (const it of list.querySelectorAll<HTMLElement>(".sk-item")) {
      const d = markFor(it.textContent ?? "");
      if (d) it.prepend(icon(d));
    }
    for (const nd of nodeEls) {
      const d = markFor(nd.textContent ?? "");
      if (d) nd.firstElementChild!.prepend(icon(d));
    }
    // the tiles are a little wider now: the list's rail is measured again
    if (mode === "gates") measure(window.innerHeight);
  });

  // each tile's place in its row, for its arrival delay
  for (const row of rows) row.querySelectorAll<HTMLElement>(".sk-item").forEach((it, i) => it.style.setProperty("--i", String(i)));

  // ----- measuring -----
  let mode: Mode = "gates",
    m: WebMeasure = { lead: 0, tail: 0, height: 0, zoom: 1 },
    vw = 1,
    vh = 1,
    rowTop: number[] = [],
    nodeY: number[] = [],
    railH = 1,
    last = "",
    lastCam = "",
    cur = -2,
    hot: HTMLButtonElement | null = null,
    over = -1,
    byScroll = -1,
    first = true;

  function measure(H: number) {
    // a reload below the section: the CSS held the web's 452vh until now; if the height changes here (the list on a
    // window too short for the web), keep the visitor's place (only if the browser's own scroll anchoring has not)
    const was = first ? { y: window.scrollY, h: section.offsetHeight, bottom: section.getBoundingClientRect().bottom } : null;
    first = false;
    section.classList.remove("nofit");
    tall!.style.height = "";
    mode = pinned ? "web" : "gates";
    last = "";
    lastCam = "";
    cur = -2;
    rows.forEach((r) => r.classList.remove("on", "past"));
    if (mode === "web") {
      const cs = getComputedStyle(stage!);
      const room = stage!.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (!webFits(list!.offsetHeight, room, web!.clientWidth)) {
        section.classList.add("nofit");
        mode = "gates";
        setHot(null);
      } else {
        vw = web!.clientWidth;
        vh = web!.clientHeight;
        m = webMeasure(H, N, vw, vh);
        tall!.style.height = `${m.height}px`;
      }
    }
    section.dataset.mode = mode;
    if (was && was.bottom <= 0 && window.scrollY === was.y) {
      const d = section.offsetHeight - was.h;
      if (Math.abs(d) > 1) window.scrollBy({ top: d, behavior: "instant" });
    }
    rows.forEach((r) => r.classList.toggle("sk-wait", mode === "gates" && !rm && !r.classList.contains("sk-in")));
    if (mode === "gates") {
      // the rows and the list are measured from the same box (the grid), so a row's place in the list is the difference
      const railOff = 26;
      rowTop = rows.map((r) => r.offsetTop - list!.offsetTop);
      nodeY = rowTop.map((v) => v - rowTop[0]!);
      railH = Math.max(1, nodeY[N - 1] ?? 1);
      rail!.style.left = `${list!.offsetLeft + 13}px`;
      rail!.style.top = `${list!.offsetTop + rowTop[0]! + railOff}px`;
      rail!.style.height = `${railH}px`;
      rail!.classList.add("placed");
    }
  }

  function setGroup(i: number) {
    cur = i;
    web!.classList.toggle("has-lit", i >= 0);
    rows.forEach((r, k) => r.classList.toggle("on", k === Math.max(0, i)));
    lineGs.forEach((g, k) => g.classList.toggle("lit", k === i));
    hubEls.forEach((h, k) => h.classList.toggle("lit", k === i));
    nodeEls.forEach((nd) => nd.classList.toggle("lit", Number(nd.dataset.g) === i));
  }

  function draw(H: number) {
    if (mode === "gates") {
      const r = list!.getBoundingClientRect();
      if (r.bottom < -200 || r.top > H + 200) return;
      const top = r.top + (rowTop[0] ?? 0) + 26,
        p = railProgress(top, railH, H, rm),
        y = p * railH;
      // its tiles arrive once; checked every frame, since a row comes into view while the rail is still held at 0
      rows.forEach((row, i) => {
        if (!row.classList.contains("sk-in") && (rm || r.top + (rowTop[i] ?? 0) < H * 0.9)) {
          row.classList.add("sk-in");
          row.classList.remove("sk-wait");
        }
      });
      const key = y.toFixed(1);
      if (key === last) return;
      last = key;
      token.style.transform = `translate3d(0, ${key}px, 0) rotate(${(p * 360).toFixed(0)}deg)`;
      railFill.style.transform = `scaleY(${p.toFixed(4)})`;
      rows.forEach((row, i) => row.classList.toggle("past", (nodeY[i] ?? 0) <= y + 1));
      return;
    }
    const r = tall!.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) {
      web!.classList.remove("live");
      return;
    }
    web!.classList.add("live");
    const v = webView(r.top, r.height, H, m, hubs, vw, vh);
    if (v.cam !== lastCam) world!.style.transform = lastCam = v.cam;
    byScroll = v.byScroll;
    const g = over >= 0 ? over : byScroll; // a hub or skill that is pointed at or focused wins while it is held
    if (g !== cur) setGroup(g);
  }

  // ----- pointing at a hub or a skill (hover, keyboard focus or a tap) -----
  const isWebButton = (x: Element | null): x is HTMLButtonElement => !!x && (x.classList.contains("web-node") || x.classList.contains("web-hub"));
  const pick = (e: Event) => {
    const el = (e.target as Element | null)?.closest?.(".web-node, .web-hub") ?? null;
    return isWebButton(el) ? el : null;
  };
  const lineOf = (x: HTMLButtonElement) =>
    x.classList.contains("web-node") ? (skLines[Number(x.dataset.g)]?.[Number(x.dataset.k)] ?? null) : null;
  function setHot(nd: HTMLButtonElement | null) {
    if (hot === nd) return;
    if (hot) {
      hot.classList.remove("hot");
      lineOf(hot)?.classList.remove("hot");
    }
    hot = nd;
    over = nd ? Number(nd.dataset.g) : -1;
    if (!nd) {
      read!.textContent = "";
      read!.classList.remove("on");
      return;
    }
    nd.classList.add("hot");
    lineOf(nd)?.classList.add("hot");
    const b = document.createElement("b");
    b.textContent = nd.textContent ?? "";
    read!.replaceChildren(b, ` ${nd.dataset.say ?? ""}`);
    read!.classList.add("on");
  }
  const onOver = (e: PointerEvent) => {
    if (e.pointerType === "mouse") setHot(pick(e));
  };
  const onLeave = () => {
    if (!world.contains(document.activeElement)) setHot(null);
  };
  const onClick = (e: MouseEvent) => setHot(pick(e)); // a tap holds it until the next tap elsewhere
  const onFocusOut = () => setHot(null);
  const onFocusIn = (e: FocusEvent) => {
    const nd = pick(e);
    if (!nd || mode !== "web") return;
    setHot(nd);
    // the browser may have scrolled the window to show it
    const fix = () => {
      if (web.scrollLeft || web.scrollTop) {
        web.scrollLeft = 0;
        web.scrollTop = 0;
      }
    };
    fix();
    requestAnimationFrame(fix);
    const g = Number(nd.dataset.g);
    if (g === byScroll && Math.abs(stage.getBoundingClientRect().top) < 2) return;
    const r = tall.getBoundingClientRect();
    scrollToY(Math.round(webScrollYFor(g, N, r.top + window.scrollY, r.height, window.innerHeight, m)));
  };
  // the hubs are the tab stops; inside a hub's group the arrow keys move (hub, then its skills, round again)
  const onKey = (e: KeyboardEvent) => {
    const nd = pick(e);
    if (!nd || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const g = Number(nd.dataset.g);
    const members = [hubEls[g]!, ...nodeEls.filter((x) => Number(x.dataset.g) === g)];
    const next = rovingIndex(e.key, members.indexOf(nd), members.length);
    if (next === null) return;
    e.preventDefault();
    members[next]!.focus({ preventScroll: true });
  };
  world.addEventListener("pointerover", onOver);
  world.addEventListener("pointerleave", onLeave);
  world.addEventListener("click", onClick);
  world.addEventListener("focusout", onFocusOut);
  world.addEventListener("focusin", onFocusIn);
  world.addEventListener("keydown", onKey);

  // ----- the rows arrive one after another, 70 ms apart, once per visit -----
  let rowIo: IntersectionObserver | null = null;
  const timers: number[] = [];
  rows.forEach((r, i) => {
    if (rm || released.has(i)) showNow(r);
  });
  if (!rm) {
    rowIo = new IntersectionObserver(
      (entries) => {
        let k = 0; // rows that come into view together are spaced 70 ms apart, top to bottom
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          const i = rows.indexOf(el);
          el.style.transitionDelay = `${k++ * 70}ms`;
          el.classList.remove("wait");
          released.add(i);
          rowIo?.unobserve(el);
          // the delay is only for the entrance: the web's row changes must not wait for it
          timers.push(window.setTimeout(() => (el.style.transitionDelay = ""), 900 + k * 70));
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    rows.forEach((r) => {
      if (r.classList.contains("wait")) rowIo!.observe(r);
    });
  }

  // measured and drawn before the first paint (this runs in a layout effect), so nothing shifts
  measure(window.innerHeight);
  draw(window.innerHeight);
  // row heights depend on the font (the nofit check and the rail); measure again once it is in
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
    rowIo?.disconnect();
    timers.forEach((t) => window.clearTimeout(t));
    world.removeEventListener("pointerover", onOver);
    world.removeEventListener("pointerleave", onLeave);
    world.removeEventListener("click", onClick);
    world.removeEventListener("focusout", onFocusOut);
    world.removeEventListener("focusin", onFocusIn);
    world.removeEventListener("keydown", onKey);
    setHot(null);
    for (const el of [...made, ...marks]) el.remove();
    hubEls = [];
    nodeEls = [];
    lineGs = [];
    skLines = [];
    for (const r of rows) {
      r.classList.remove("on", "past", "sk-in", "sk-wait");
      r.querySelectorAll<HTMLElement>(".sk-item").forEach((it) => it.style.removeProperty("--i"));
    }
    world.style.transform = "";
    web.classList.remove("live", "has-lit");
    tall.style.height = "";
    rail.removeAttribute("style");
    rail.classList.remove("placed");
    token.style.transform = "";
    railFill.style.transform = "";
    section.classList.remove("nofit");
    delete section.dataset.mode;
  };
}
