// ---------- 5 Dec, second round of design options (styles in extras.css) ----------
// project pages, Projects A "Reel" / B "Chapters", Skills A "Gates" / B "Web", module maps, the custom cursor
// and the hero counter. build.mjs adds this file after app.js; it shares app.js's scope. app.js calls two things
// here: xtra.frame() once a frame, and flyPic() when a card opens its page. Everything else hangs on Demo controls.

// ---------- switches: ?projects=current|a|b  ?skills=current|a|b  ?skillsTone=light|dark  ?maps=on|off  ?cursor=custom|normal  ?counter=on|off ----------
// "?ideas=off" (the approved demo) starts with all of them on the approved setting.
{
  const off = qs.get('ideas') === 'off';
  const pick = (key, opts, def) => (opts.includes(qs.get(key)) ? qs.get(key) : off ? opts[0] : def);
  state.projects = pick('projects', ['current', 'a', 'b'], 'b');
  state.skills = pick('skills', ['current', 'a', 'b'], 'b');
  state.skillsTone = pick('skillsTone', ['light', 'dark'], 'light'); // SKILLS TONE: the paint of Skills B "Web" (extras.css): light belongs to the page, dark is the near-black window
  // maps: pages = on the project pages; on = also on the Experience story cards, on screens where they fit.
  // The cards do not have room at 1280 x 720 (measured), so by the owner's rule the default leaves them out of the cards.
  state.maps = pick('maps', ['off', 'pages', 'on'], 'pages');
  state.cursor = pick('cursor', ['normal', 'custom'], 'custom');
  state.counter = pick('counter', ['off', 'on'], 'on');
}
function markExtras() { for (const k of ['projects', 'skills', 'skillsTone', 'maps', 'counter']) root.dataset[k] = state[k]; }
markExtras();
const ease3 = (t) => t * t * (3 - 2 * t);
const wideMq = matchMedia('(min-width: 901px)');

// ---------- module maps: a core box, the boxes around it, lines between them ----------
// One piece of markup, two ways to run it: "flow" (project pages and story cards: it draws in when scrolled to, then
// dots travel the lines slowly) and "play" (Projects B: the scroll sends one job token from box to box).
const maps = (() => {
  // the shapes: hub = the core in the middle and every box joined to it; chain = NoteBase's pipeline along the top
  const SHAPES = {
    hub: (n) => { const links = []; for (let i = 1; i < n; i++) links.push([0, i]); return { links, route: links, start: [0] }; },
    chain: () => ({ links: [[1, 2], [2, 3], [3, 4], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]], route: [[1, 2], [2, 3], [3, 4], [0, 5], [0, 6]], start: [0, 1] }),
  };
  const all = new Set();
  function html(nodes, o = {}) {
    const rest = nodes.slice(1), half = Math.ceil(rest.length / 2);
    const node = ([t, l], i, cls = '') => `<div class="mm-node${cls}" data-n="${i}" style="--i:${i}"><b>${t}</b>${l ? `<span>${l}</span>` : ''}</div>`;
    return `<figure class="mm${o.mini ? ' mm-mini' : ''}${o.dark ? ' mm-dark' : ''}${o.play ? ' mm-play' : ''}${o.mini ? '' : ' wait'}" data-shape="${o.shape || 'hub'}"><div class="mm-grid">
      ${node(nodes[0], 0, ' mm-core')}<div class="mm-col">${rest.slice(0, half).map((n, i) => node(n, i + 1)).join('')}</div><div class="mm-col">${rest.slice(half).map((n, i) => node(n, half + i + 1)).join('')}</div>
      <svg class="mm-lines" aria-hidden="true"></svg>${o.play ? '<i class="mm-tok" aria-hidden="true"></i>' : ''}</div>${o.note ? `<figcaption class="mm-note">${MAP_NOTE}</figcaption>` : ''}</figure>`;
  }
  // where a line leaves one box and meets the other: across the gap between them, whichever way the gap is wider
  function join(a, b) {
    const dx = Math.max(b.l - a.r, a.l - b.r), dy = Math.max(b.t - a.b, a.t - b.b);
    const mid = (lo, hi, v) => Math.max(lo + 14, Math.min(hi - 14, v));
    if (dx >= dy) {
      const x1 = b.l >= a.r ? a.r : a.l, x2 = b.l >= a.r ? b.l : b.r, y1 = mid(a.t, a.b, b.cy), y2 = mid(b.t, b.b, a.cy), mx = (x1 + x2) / 2;
      return { x1, y1, d: `M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}` };
    }
    const y1 = b.t >= a.b ? a.b : a.t, y2 = b.t >= a.b ? b.t : b.b, x1 = mid(a.l, a.r, b.cx), x2 = mid(b.l, b.r, a.cx), my = (y1 + y2) / 2;
    return { x1, y1, d: `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}` };
  }
  function layout(fig) {
    const grid = fig.firstElementChild, svg = $('.mm-lines', fig), nodes = $$('.mm-node', fig).sort((a, b) => a.dataset.n - b.dataset.n);
    if (!fig.offsetWidth) return; // not shown here
    const stack = !fig.classList.contains('mm-mini') && fig.offsetWidth < (fig.classList.contains('mm-play') ? 470 : 620);
    fig.classList.toggle('stack', stack);
    const shape = (SHAPES[fig.dataset.shape] || SHAPES.hub)(nodes.length);
    const m = fig._mm = { nodes, shape, groups: [], paths: [], lens: [], done: -1, key: '', tok: $('.mm-tok', fig) };
    m.at = shape.route.map(([a, b]) => shape.links.findIndex(([c, d]) => c === a && d === b)); // the line each step of the route runs along
    if (stack) { svg.innerHTML = ''; return; }
    const box = nodes.map((n) => ({ l: n.offsetLeft, t: n.offsetTop, r: n.offsetLeft + n.offsetWidth, b: n.offsetTop + n.offsetHeight, cx: n.offsetLeft + n.offsetWidth / 2, cy: n.offsetTop + n.offsetHeight / 2 }));
    svg.innerHTML = shape.links.map(([a, b], i) => { const j = join(box[a], box[b]); return `<g style="--i:${i};transform-origin:${j.x1.toFixed(1)}px ${j.y1.toFixed(1)}px"><path class="ln" d="${j.d}"/><path class="dot" d="${j.d}"/></g>`; }).join('');
    m.groups = $$('g', svg); m.paths = m.groups.map((g) => g.firstElementChild);
    m.lens = m.paths.map((p, i) => { const len = p.getTotalLength(); m.groups[i].style.setProperty('--len', len.toFixed(1)); return len; });
  }
  const seen = new IntersectionObserver((es) => {
    for (const e of es) {
      const fig = e.target;
      if (e.isIntersecting && !fig.classList.contains('mm-play')) fig.classList.remove('wait');
      if (!fig.classList.contains('mm-play')) fig.classList.toggle('flow', e.isIntersecting); // the dots rest while it is off screen
    }
  }, { rootMargin: '0px 0px -12% 0px' });
  function mount(host) { for (const fig of $$('.mm', host)) { all.add(fig); layout(fig); seen.observe(fig); } }
  function relayout() { for (const fig of all) { if (!fig.isConnected) { all.delete(fig); seen.unobserve(fig); } else layout(fig); } }
  // Projects B: u runs 0 to 1 while the chapter holds the screen. The token walks the route; a box lights when the
  // token reaches it and stays lit. Classes change a few times per chapter; one transform moves per frame.
  function play(fig, u) {
    const m = fig._mm; if (!m) return;
    const R = m.shape.route, pos = clamp01(u) * R.length, j = Math.min(R.length - 1, Math.floor(pos)), f = u >= 1 ? 1 : pos - j;
    const done = j + (f > 0.9 ? 1 : 0);
    if (done !== m.done) {
      m.done = done;
      const lit = new Set(u <= 0 ? [] : m.shape.start);
      for (let i = 0; i < done; i++) lit.add(R[i][1]);
      m.nodes.forEach((n, i) => n.classList.toggle('lit', lit.has(i)));
      m.shape.links.forEach(([a, b], i) => { if (m.groups[i]) m.groups[i].classList.toggle('lit', lit.has(a) && lit.has(b)); });
    }
    if (!m.tok || !m.paths.length) return;
    const key = u <= 0 || u >= 1 ? 'x' : j + ' ' + f.toFixed(3);
    if (key === m.key) return;
    m.key = key;
    if (key === 'x') { m.tok.style.opacity = 0; return; }
    const li = m.at[j], p = m.paths[li].getPointAtLength(m.lens[li] * ease3(clamp01(f / 0.9)));
    m.tok.style.opacity = 1;
    m.tok.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) rotate(${((j + f) * 180).toFixed(0)}deg)`;
  }
  return { html, mount, relayout, play, layout };
})();

// ---------- project pages: "How it's built" for all three, and a module list where a project has one (none now) ----------
function ppExtras(p) {
  let s = '';
  if (MAPS[p.slug]) s += `<section class="pp-wide pp-how"><h3>How it’s built</h3>${maps.html(MAPS[p.slug], { note: true, shape: p.slug === 'notebase' ? 'chain' : 'hub' })}</section>`;
  if (p.modules) s += `<section class="pp-wide"><h3>${p.modules.length} modules</h3><ol class="pp-mods">${p.modules.map(([n, l]) => `<li><b>${n}</b><span>${l}</span></li>`).join('')}</ol></section>`;
  return s;
}
new MutationObserver(() => maps.mount(overlayIn)).observe(overlayIn, { childList: true });

// ---------- Experience: a compact map under each story's title, only where it fits the card ----------
const storyMaps = (() => {
  const exp = $('#experience'), box = $('#stories'), stories = $$('.story', box);
  stories.forEach((s, i) => s.firstElementChild.insertAdjacentHTML('afterend', maps.html(STORY_MAPS[i], { mini: true })));
  let report = null;
  function measure() {
    exp.classList.remove('maps-fit');
    if (state.maps !== 'on' || !document.body.classList.contains('pinned')) { report = null; return; }
    exp.classList.add('maps-fit'); // shown for a moment to be measured
    // the room: the stories' own box, and that box must itself be inside the screen (on a short window the section is already over-full)
    // (styles.css gives the track 74 px; when the held screen is over-full the track is what gets squeezed, and the story's title then touches the gate names)
    const room = box.clientHeight, over = Math.max(0, Math.round(74 - $('.track', exp).offsetHeight));
    report = stories.map((s) => { const h3 = s.firstElementChild, mm = h3.nextElementSibling; return { title: h3.offsetHeight, map: mm.offsetHeight, need: Math.ceil(h3.offsetHeight + parseFloat(getComputedStyle(mm).marginTop) + mm.offsetHeight), panel: $('.story-panel', s).offsetHeight, room, over }; });
    // the card may not grow: title and map together must stay inside the room the stories already have
    if (over > 1 || report.some((r) => r.need > r.room + 1)) exp.classList.remove('maps-fit');
    else maps.mount(box);
  }
  return { measure, get report() { return report; }, get shown() { return exp.classList.contains('maps-fit'); } };
})();

// ---------- Projects: the approved cards, A "Reel" and B "Chapters" ----------
// A: the section holds the screen; one project at a time; the next picture slides up over the one before.
// B: each project is a full-screen chapter: large title, its line, its technology, and its module map, which the scroll
//    plays (a job token goes from box to box); a huge outlined word drifts behind.
// Where the screen is not held (phones, touch, reduced motion, a screen too short) both are a column of cards.
const projects = (() => {
  const sec = $('#projects'), host = $('#cards'), n = PROJECTS.length;
  const WORDS = { social: 'Social', food: 'Delivery', notebase: 'NoteBase' }; // each is a word of the project's own title
  host.innerHTML = `<div class="pj-stage">
    <div class="pj-words" aria-hidden="true">${PROJECTS.map((p) => `<span>${WORDS[p.slug] || p.short}</span>`).join('')}</div>
    <div class="pj-left">
      <div class="pj-count" aria-hidden="true"><span class="pj-digits"><span class="pj-strip">${PROJECTS.map((_, i) => `<b>${two(i + 1)}</b>`).join('')}</span></span><span class="pj-of">/ ${two(n)}</span></div>
      <div class="pj-list">${PROJECTS.map((p, i) => `
        <a class="card fade wait${p.wide ? ' wide' : ''}" href="#/work/${p.slug}" data-slug="${p.slug}">
          <div class="card-pic">${art(p.art)}<span class="ph-note">Placeholder picture</span></div>
          <div class="card-tags"><span class="card-tech">${p.tags}</span><span class="card-no" aria-hidden="true"><b>${two(i + 1)}</b><i> / ${two(n)}</i></span></div>
          <div class="card-title">${p.short}</div>
          <p class="card-what">${p.what}</p>
          <span class="card-chips" aria-hidden="true">${p.tags.split(' · ').map((t) => `<span class="chip">${t}</span>`).join('')}</span>
          <span class="card-cue">View project <span class="dot"></span></span>
        </a>`).join('')}</div>
    </div>
    <div class="pj-frame" aria-hidden="true"><div class="pj-view">${PROJECTS.map((p) => `<div class="pj-layer"><div class="pj-art">${art(p.art)}</div></div>`).join('')}<span class="ph-note">Placeholder picture</span></div></div>
    <div class="pj-maps">${PROJECTS.map((p) => `<div class="pj-map">${maps.html(MAPS[p.slug], { dark: true, play: true, shape: p.slug === 'notebase' ? 'chain' : 'hub' })}</div>`).join('')}</div>
  </div>`;
  const stage = host.firstElementChild, left = $('.pj-left', stage), cards = $$('.card', stage), strip = $('.pj-strip', stage), view = $('.pj-view', stage);
  const layers = $$('.pj-layer', stage).map((el) => ({ el, art: el.firstElementChild, last: '' }));
  const mapEls = $$('.pj-map', stage), figs = mapEls.map((m) => m.firstElementChild), words = $$('.pj-words span', stage);
  el.cardPics = $$('.card-pic', host); // the approved cards lean with the scroll speed (app.js)
  cards.forEach((c) => io.observe(c));
  let mode = 'cards', lead = 0, tail = 0, cur = -1, lastStrip = '', lastWord = '';
  function measure() {
    sec.classList.remove('nofit'); host.style.height = '';
    const pinned = document.body.classList.contains('pinned');
    mode = pinned && state.projects === 'a' ? 'reel' : pinned && state.projects === 'b' ? 'chapters' : 'cards';
    sec.dataset.mode = mode; cur = -1; lastStrip = ''; lastWord = '';
    for (const L of layers) { L.last = ''; L.el.style.transform = ''; L.art.style.transform = ''; }
    cards.forEach((c) => c.classList.remove('on'));
    if (mode === 'cards') return;
    cards.forEach((c) => { io.unobserve(c); c.classList.remove('wait'); }); // the stage has its own entrance
    if (mode === 'chapters') figs.forEach((f) => maps.layout(f));
    // what a chapter holds must fit the screen; if it cannot, the cards are shown instead
    const cs = getComputedStyle(stage), room = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const tall = Math.max(left.offsetHeight, ...(mode === 'chapters' ? mapEls.map((m) => m.offsetHeight) : [0]));
    if (tall > room + 1) { sec.classList.add('nofit'); mode = 'cards'; sec.dataset.mode = mode; cards.forEach((c) => c.classList.remove('wait')); return; }
    lead = H * 0.08; tail = H * 0.14;
    host.style.height = Math.round(H + lead + tail + (mode === 'reel' ? (n - 1) * H * 0.75 : n * H)) + 'px';
  }
  function setCur(i) {
    cur = i;
    cards.forEach((c, k) => c.classList.toggle('on', k === i));
    mapEls.forEach((m, k) => m.classList.toggle('on', k === i));
    words.forEach((w, k) => w.classList.toggle('on', k === i));
  }
  // the pictures of A: k is how far picture i has come up (0 to 1); the one below is pushed back a little
  function wipe(ks) {
    layers.forEach((L, i) => {
      const k = ks[i], nx = i + 1 < n ? ks[i + 1] : 0;
      const t = `translate3d(0, ${((1 - k) * 100 - nx * 7).toFixed(2)}%, 0) scale(${(1 - nx * 0.05).toFixed(4)})|translate3d(0, ${(-(1 - k) * 74).toFixed(2)}%, 0) scale(${(1 + (1 - k) * 0.16).toFixed(4)})`;
      if (t === L.last) return;
      L.last = t; const [a, b] = t.split('|'); L.el.style.transform = a; L.art.style.transform = b;
    });
  }
  function frame() {
    if (mode === 'cards') return;
    const r = host.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) return;
    const span = r.height - H - lead - tail, y = -r.top - lead, enter = clamp01((H - r.top) / (H * 0.85));
    if (mode === 'reel') {
      const t = clamp01(y / span) * (n - 1), i = Math.round(t);
      if (i !== cur) setCur(i);
      wipe(layers.map((_, k) => (k ? ease3(clamp01((t - (k - 1) - 0.12) / 0.76)) : ease3(enter))));
      const s = (-(Math.floor(t) + ease3(clamp01((t - Math.floor(t) - 0.25) / 0.5))) * (100 / n)).toFixed(2);
      if (s !== lastStrip) { lastStrip = s; strip.style.transform = `translate3d(0, ${s}%, 0)`; }
    } else {
      const t = clamp01(y / span) * n, i = Math.min(n - 1, Math.floor(t)), u = t - i;
      if (i !== cur) setCur(i);
      if (r.top < H * 0.5 && figs[i].classList.contains('wait')) figs[i].classList.remove('wait'); // its boxes and lines draw in once it is on screen
      figs.forEach((f, k) => maps.play(f, k < i ? 1 : k > i ? 0 : clamp01((u - 0.12) / 0.72)));
      // the word moves a quarter as far as the page, the other way (the words move inside their clipped box, so the page never grows sideways)
      const w = ((0.5 - clamp01(y / Math.max(1, span))) * 26).toFixed(2);
      if (w !== lastWord) { lastWord = w; for (const el of words) el.style.transform = `translate3d(${w}vw, 0, 0)`; }
    }
  }
  // where the page must be for project i to be the one on screen (B: near the end of its chapter, with its map lit)
  function pageYFor(i) {
    const r = host.getBoundingClientRect(), span = r.height - H - lead - tail;
    return scrollY + r.top + lead + (mode === 'reel' ? (i / (n - 1)) * span : ((i + 0.9) / n) * span);
  }
  host.addEventListener('focusin', (e) => {
    const card = e.target.closest('.card'), i = cards.indexOf(card);
    if (mode === 'cards' || i < 0 || (i === cur && Math.abs(stage.getBoundingClientRect().top) < 2)) return;
    scrollTo({ top: pageYFor(i) });
  });
  // the picture frame of A opens the project it shows (the title beside it is the real link)
  view.addEventListener('click', () => { const c = cards[Math.max(0, cur)]; lastCard = c; history.pushState(null, '', '#/work/' + c.dataset.slug); route(c); });
  // what flies to the project page: the card's own picture, A's frame, or B's map panel (with the project's picture)
  function pic(card) {
    const own = $('.card-pic', card);
    if (mode === 'cards') return own;
    const from = mode === 'reel' ? view : figs[cards.indexOf(card)].firstElementChild;
    return { getBoundingClientRect: () => from.getBoundingClientRect(), querySelector: () => $('svg', own) };
  }
  function refresh() { measure(); if (mode === 'cards') cards.forEach((c) => c.classList.remove('wait')); }
  measure();
  maps.mount($('.pj-maps', stage));
  return { measure, frame, refresh, pic, get mode() { return mode; } };
})();
function flyPic(card) { return projects.pic(card); }

// ---------- Skills: the approved rows, A "Gates" and B "Web" ----------
// A: the seven groups hang on a line; a job token rides down it with the scroll and ticks each group as it passes;
//    each skill is a small tile (with its one-tone mark where tech.js has one).
// B: the section holds the screen and shows a web: Sourya in the middle, a hub for each group, a node for each skill.
//    The scroll moves the view from hub to hub and lights that group; the same group is written out beside it.
//    Hover or keyboard focus on a skill lights its line and says where it was used. Phones and reduced motion get A.
const skillsView = (() => {
  const sec = $('#skills'), grid = $('.skills-grid', sec), list = $('#skillRows'), rows = $$('.skill-row', list), N = rows.length;
  const tech = new Map((typeof TECH !== 'undefined' ? TECH : []).map(([name, d]) => [name.toLowerCase(), d]));
  const mark = (t) => { const d = tech.get(t.toLowerCase()) || tech.get(t.toLowerCase().replace(/\.js$/, '')); return d ? `<svg class="sk-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>` : ''; };
  // where a skill was used: only what content.js says (project stacks and what was built; the Eko stories' own chips)
  const base = (t) => t.toLowerCase().replace(/\.js$/, '');
  const has = (hay, t) => { const b = base(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp('(^|[^a-z])' + b + (b === 'react' ? '(?! native)' : '') + '([^a-z]|$)').test(hay); };
  const usedIn = (t) => PROJECTS.filter((p) => has((p.stack + ' ' + p.tags + ' ' + p.built.join(' ')).toLowerCase(), t)).map((p) => p.short)
    .concat(STORIES.filter((s) => has(s.chips.join(' ').toLowerCase(), t)).map((s) => s.gate)); // ELOKA only through its story (no longer a project, 6 Dec)
  const groups = rows.map((row) => {
    const dd = $('dd', row), items = dd.textContent.split(', ');
    dd.innerHTML = items.map((t, i) => `<span class="sk-item" style="--i:${i}">${mark(t)}<span>${t}</span></span>` + (i < items.length - 1 ? '<span class="sk-sep">, </span>' : '')).join('');
    return { name: $('dt', row).textContent, items };
  });
  // the wrappers B needs; in every other view they are not boxes at all (display: contents)
  list.insertAdjacentHTML('beforebegin', '<div class="web-tall"><div class="web-stage"><div class="web-side"></div><div class="web" id="skWeb"><div class="web-world"><svg class="web-lines" aria-hidden="true"></svg></div><p class="web-read" id="webRead" role="status" aria-live="polite"></p></div></div></div>');
  const tall = $('.web-tall', grid), stageEl = $('.web-stage', grid), web = $('#skWeb'), world = $('.web-world', web), read = $('#webRead');
  $('.web-side', grid).appendChild(list);
  grid.insertAdjacentHTML('beforeend', '<div class="sk-rail" aria-hidden="true"><i></i><b></b></div>');
  const rail = $('.sk-rail', grid), railFill = rail.firstElementChild, token = rail.lastElementChild;

  // ----- the web, laid out once: the centre, seven hubs on an oval, each hub's skills fanned away from the centre -----
  const hubs = groups.map((g, i) => {
    const a = -Math.PI / 2 + (i / N) * Math.PI * 2, x = Math.cos(a) * 470, y = Math.sin(a) * 350, m = g.items.length;
    const fan = Math.min(2.5, 0.52 * (m - 1)), nodes = g.items.map((t, k) => {
      const b = a + (m > 1 ? (k / (m - 1) - 0.5) * fan : 0), r = 150 + (k % 2) * 76 + (m > 5 ? 14 : 0);
      return { t, x: x + Math.cos(b) * r * 1.18, y: y + Math.sin(b) * r * 0.9 };
    });
    return { name: g.name, x, y, a, nodes, fx: x + Math.cos(a) * 120, fy: y + Math.sin(a) * 92 };
  });
  const P = (v) => v.toFixed(1);
  let lines = '', html = '<span class="web-me" aria-hidden="true">Sourya</span>';
  hubs.forEach((h, i) => {
    lines += `<g data-g="${i}"><path class="ln" d="M0 0L${P(h.x)} ${P(h.y)}"/><path class="dot" style="--len:${P(Math.hypot(h.x, h.y))}" d="M0 0L${P(h.x)} ${P(h.y)}"/>`;
    html += `<button type="button" class="web-hub" data-g="${i}" data-say="${groups[i].items.join(' · ')}" aria-label="${h.name}: ${groups[i].items.join(', ')}" style="left:${P(h.x)}px;top:${P(h.y)}px;--d:${6 + (i % 3)}s;--dl:-${i}s"><i>${h.name}</i></button>`;
    h.nodes.forEach((nd, k) => {
      lines += `<path class="ln sk" data-k="${k}" d="M${P(h.x)} ${P(h.y)}L${P(nd.x)} ${P(nd.y)}"/><path class="dot" style="--len:${P(Math.hypot(nd.x - h.x, nd.y - h.y))};--i:${k + 1}" d="M${P(h.x)} ${P(h.y)}L${P(nd.x)} ${P(nd.y)}"/>`;
      const used = usedIn(nd.t), say = used.length ? 'Used in: ' + used.join(', ') : h.name;
      html += `<button type="button" class="web-node" data-g="${i}" data-k="${k}" data-say="${say}" aria-label="${nd.t}. ${say}" style="left:${P(nd.x)}px;top:${P(nd.y)}px;--d:${(5 + ((i * 7 + k * 3) % 5)).toFixed(0)}s;--dl:-${((i * 5 + k * 2) % 7)}s"><i>${mark(nd.t)}${nd.t}</i></button>`;
    });
    lines += '</g>';
  });
  $('.web-lines', world).innerHTML = lines;
  world.insertAdjacentHTML('beforeend', html);
  const lineGs = $$('.web-lines g', world), hubEls = $$('.web-hub', world), nodeEls = $$('.web-node', world);

  let mode = 'rows', nodeY = [], rowTop = [], railH = 1, railOff = 0, last = '', lastCam = '', cur = -2, lead = 0, tail = 0, vw = 1, vh = 1, zoom = 1, hot = null, over = -1, byScroll = -1;
  function measure() {
    const v = state.skills, pinned = document.body.classList.contains('pinned');
    sec.classList.remove('nofit'); tall.style.height = '';
    mode = v === 'b' && pinned ? 'web' : v === 'current' ? 'rows' : 'gates';
    sec.dataset.mode = mode; last = ''; lastCam = ''; cur = -2;
    rows.forEach((r) => r.classList.remove('on', 'past'));
    if (mode === 'web') {
      const cs = getComputedStyle(stageEl), room = stageEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (list.offsetHeight > room + 1 || web.clientWidth < 520) { sec.classList.add('nofit'); mode = 'gates'; sec.dataset.mode = mode; }
      else {
        vw = web.clientWidth; vh = web.clientHeight; zoom = Math.min(1, vw / 860, vh / 620);
        lead = H * 0.1; tail = H * 0.2;
        tall.style.height = Math.round(H + lead + tail + N * H * 0.46) + 'px';
      }
    }
    rows.forEach((r) => r.classList.toggle('sk-wait', mode === 'gates' && state.motion !== 'reduced' && !r.classList.contains('sk-in')));
    if (mode === 'gates') {
      // rows and list are measured from the same box (the grid), so a row's place in the list is the difference
      railOff = 26; rowTop = rows.map((r) => r.offsetTop - list.offsetTop); nodeY = rowTop.map((v) => v - rowTop[0]); railH = Math.max(1, nodeY[N - 1]);
      rail.style.left = (list.offsetLeft + 13) + 'px'; rail.style.top = (list.offsetTop + rowTop[0] + railOff) + 'px'; rail.style.height = railH + 'px';
    }
  }
  function setGroup(i) { // B: which group is lit (-1: none yet, the view rests on the centre)
    cur = i;
    web.classList.toggle('has-lit', i >= 0);
    rows.forEach((r, k) => r.classList.toggle('on', k === Math.max(0, i)));
    lineGs.forEach((g, k) => g.classList.toggle('lit', k === i));
    hubEls.forEach((h, k) => h.classList.toggle('lit', k === i));
    nodeEls.forEach((nd) => nd.classList.toggle('lit', Number(nd.dataset.g) === i));
  }
  function frame(rm) {
    if (mode === 'rows') return;
    if (mode === 'gates') {
      const r = list.getBoundingClientRect();
      if (r.bottom < -200 || r.top > H + 200) return;
      const top = r.top + rowTop[0] + railOff, p = rm ? 1 : clamp01((H * 0.64 - top) / railH), y = p * railH;
      const key = y.toFixed(1);
      if (key === last) return;
      last = key;
      token.style.transform = `translate3d(0, ${key}px, 0) rotate(${(p * 360).toFixed(0)}deg)`;
      railFill.style.transform = `scaleY(${p.toFixed(4)})`;
      rows.forEach((row, i) => {
        row.classList.toggle('past', nodeY[i] <= y + 1);
        if (!row.classList.contains('sk-in') && (rm || r.top + rowTop[i] < H * 0.9)) { row.classList.add('sk-in'); row.classList.remove('sk-wait'); } // its tiles arrive once
      });
      return;
    }
    const r = tall.getBoundingClientRect();
    if (r.bottom < -H || r.top > 2 * H) { web.classList.remove('live'); return; }
    web.classList.add('live');
    // the view: from the centre to the first hub, then hub to hub; it rests on each hub for a moment
    const t = clamp01((-r.top - lead) / Math.max(1, r.height - H - lead - tail)) * N, i = Math.min(N - 1, Math.floor(t)), k = ease3(clamp01((t - i - 0.1) / 0.55));
    const from = i ? hubs[i - 1] : { fx: 0, fy: 0 }, to = hubs[i];
    const cam = `translate3d(${(vw / 2 - lerp(from.fx, to.fx, k) * zoom).toFixed(1)}px, ${(vh / 2 - lerp(from.fy, to.fy, k) * zoom).toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
    if (cam !== lastCam) { lastCam = cam; world.style.transform = cam; }
    byScroll = t <= 0.02 ? -1 : k > 0.5 ? i : i - 1;
    const g = over >= 0 ? over : byScroll; // a hub or skill that is pointed at or focused wins while it is held
    if (g !== cur) setGroup(g);
  }
  // B: pointing at a hub or a skill (hover, keyboard focus or a tap) makes its group the lit one while it is held;
  // a skill also lights its own line and says where it was used
  function setHot(nd) {
    if (hot === nd) return;
    const lineOf = (x) => (x.classList.contains('web-node') ? $(`.web-lines g[data-g="${x.dataset.g}"] .sk[data-k="${x.dataset.k}"]`, world) : null);
    if (hot) { hot.classList.remove('hot'); const l = lineOf(hot); if (l) l.classList.remove('hot'); }
    hot = nd; over = nd ? Number(nd.dataset.g) : -1;
    if (!nd) { read.textContent = ''; read.classList.remove('on'); return; }
    nd.classList.add('hot'); const l = lineOf(nd); if (l) l.classList.add('hot');
    read.innerHTML = `<b>${nd.textContent}</b> ${nd.dataset.say}`; read.classList.add('on');
  }
  const pick = (e) => e.target.closest('.web-node, .web-hub');
  world.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') setHot(pick(e)); });
  world.addEventListener('pointerleave', () => { if (!world.contains(document.activeElement)) setHot(null); });
  world.addEventListener('click', (e) => setHot(pick(e))); // a tap holds it until the next tap elsewhere
  world.addEventListener('focusout', () => setHot(null));
  world.addEventListener('focusin', (e) => {
    const nd = pick(e); if (!nd || mode !== 'web') return;
    setHot(nd);
    const fix = () => { if (web.scrollLeft || web.scrollTop) { web.scrollLeft = 0; web.scrollTop = 0; } }; // the browser may have scrolled the window to show it
    fix(); requestAnimationFrame(fix);
    const g = Number(nd.dataset.g);
    if (g === byScroll && Math.abs(stageEl.getBoundingClientRect().top) < 2) return;
    const r = tall.getBoundingClientRect(), span = r.height - H - lead - tail;
    scrollTo({ top: scrollY + r.top + lead + ((g + 0.8) / N) * span }); // the view goes to its hub, so it can be seen
  });
  measure();
  return { measure, frame, get mode() { return mode; } };
})();

// ---------- the custom cursor: a dot on the pointer, a ring that trails it ----------
// Mouse only. One transform each per frame, and only while the pointer or the ring is moving. What is under the pointer
// is read from the pointer event; after a scroll it is looked up again, a few times a second at most.
const cursor = (() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  document.body.insertAdjacentHTML('beforeend', '<div id="cur" aria-hidden="true"><div class="cur-ring"><i></i></div><div class="cur-view"><i>View</i></div><div class="cur-dot"><i></i></div></div>');
  const box = $('#cur'), dot = $('.cur-dot', box), ring = $('.cur-ring', box), viewEl = $('.cur-view', box);
  let on = false, x = -100, y = -100, rx = -100, ry = -100, moved = false, recheck = 0, n = 0, lastDot = '', lastRing = '', kind = '';
  function classify(t) {
    if (!t || !t.closest) return '';
    if (t.closest('#demoBar') || t.closest('input, textarea, select')) return 'off'; // the system's own cursor shows there
    if (t.closest('#cards .card, .pj-view')) return 'view';
    if (t.closest('a, button, [role="button"], label, summary')) return 'link';
    return '';
  }
  function setKind(k) { if (k !== kind) { kind = k; box.dataset.k = k; } }
  window.addEventListener('pointermove', (e) => {
    if (!on || e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    if (!moved) { moved = true; rx = x; ry = y; root.classList.add('cur-on'); }
    box.classList.remove('out');
    setKind(classify(e.target));
  }, { passive: true });
  window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') box.classList.add('down'); }, { passive: true });
  window.addEventListener('pointerup', () => box.classList.remove('down'), { passive: true });
  root.addEventListener('mouseleave', () => box.classList.add('out'));
  window.addEventListener('blur', () => box.classList.add('out'));
  window.addEventListener('scroll', () => { recheck = 2; }, { passive: true, capture: true });
  function frame(dt, rm) {
    if (!on || !moved) return;
    if (recheck && ++n % 8 === 0) { recheck--; setKind(classify(document.elementFromPoint(x, y))); } // the page moved under a still pointer
    const a = rm ? 1 : 1 - Math.exp(-dt * 15);
    rx += (x - rx) * a; ry += (y - ry) * a;
    if (Math.abs(x - rx) + Math.abs(y - ry) < 0.1) { rx = x; ry = y; }
    const d = `translate3d(${x}px, ${y}px, 0)`, r = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
    if (d !== lastDot) { lastDot = d; dot.style.transform = d; }
    if (r !== lastRing) { lastRing = r; ring.style.transform = r; viewEl.style.transform = r; }
  }
  function apply() {
    on = state.cursor === 'custom' && fine.matches;
    if (!on) { root.classList.remove('cur-on'); moved = false; }
  }
  fine.addEventListener('change', apply);
  apply();
  return { frame, apply };
})();

// ---------- the hero counter: visitors and a like button (the numbers are made up here; the site reads its API) ----------
const counter = (() => {
  const VISITS = 1284, LIKES = 312, KEY = 'portfolio-demo-liked';
  const fmt = (v) => v.toLocaleString('en-US');
  $('.hero-cue').insertAdjacentHTML('afterend', `<div class="hero-count">
    <p class="hc-visits"><span class="vh">${fmt(VISITS)} visitors</span><span aria-hidden="true"><b id="hcVisits">${fmt(VISITS)}</b> visitors</span></p>
    <button class="hc-like" id="hcLike" type="button" aria-pressed="false" aria-describedby="hcNote"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.7 2.7 8.5a3.2 3.2 0 0 1 4.5-4.6l.8.8.8-.8a3.2 3.2 0 0 1 4.5 4.6Z"/></svg><span class="hc-n" id="hcLikes" aria-hidden="true">${fmt(LIKES)}</span></button></div>`);
  $('#foot a[href="#hello"]').insertAdjacentHTML('beforebegin', '<span class="foot-note" id="hcNote">Visits and likes are counted with a scrambled IP address. No cookies.</span>');
  const btn = $('#hcLike'), vEl = $('#hcVisits'), lEl = $('#hcLikes');
  let liked = false, rolling = false;
  try { liked = sessionStorage.getItem(KEY) === '1'; } catch (err) { /* no storage here: the like lasts until the page is closed */ }
  function draw() {
    const likes = LIKES + (liked ? 1 : 0);
    btn.setAttribute('aria-pressed', String(liked));
    btn.setAttribute('aria-label', `Like this site, ${fmt(likes)} likes`);
    if (!rolling) { lEl.textContent = fmt(likes); vEl.textContent = fmt(VISITS); }
  }
  // a few small job tokens pop out of the heart, once, when a like is given
  function burst() {
    const cols = ['var(--accent)', 'var(--ink)', 'var(--accent)', 'var(--field)', 'var(--accent)', 'var(--ink)', 'var(--accent)'];
    cols.forEach((c, i) => {
      const b = document.createElement('i'); b.className = 'hc-bit'; b.style.background = c; btn.appendChild(b);
      const a = -Math.PI / 2 + (i - 3) * 0.5 + (i % 2 ? 0.12 : -0.1), d = 26 + (i % 3) * 9;
      b.animate([{ transform: 'translate(0, 0) scale(0.4) rotate(0deg)', opacity: 1 }, { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px, ${(Math.sin(a) * d).toFixed(1)}px) scale(1) rotate(${90 + i * 40}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${(Math.cos(a) * d * 1.25).toFixed(1)}px, ${(Math.sin(a) * d * 1.25 + 6).toFixed(1)}px) scale(0.5) rotate(${160 + i * 40}deg)`, opacity: 0 }], { duration: 640, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }).onfinish = () => b.remove();
    });
  }
  btn.addEventListener('click', () => {
    liked = !liked;
    try { if (liked) sessionStorage.setItem(KEY, '1'); else sessionStorage.removeItem(KEY); } catch (err) { /* see above */ }
    rolling = false; draw();
    if (liked && state.motion !== 'reduced') burst();
  });
  // both numbers count up once, after the loading wipe (never with reduced motion)
  function roll(delay) {
    if (state.counter !== 'on' || state.motion === 'reduced') return;
    const likes = LIKES + (liked ? 1 : 0), t0 = performance.now() + delay, dur = 1200;
    rolling = true; vEl.textContent = '0'; lEl.textContent = '0';
    (function step(now) {
      if (!rolling) return;
      const k = clamp01((now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      vEl.textContent = fmt(Math.round(VISITS * e)); lEl.textContent = fmt(Math.round(likes * e));
      if (k < 1) requestAnimationFrame(step); else { rolling = false; draw(); }
    })(performance.now());
  }
  draw();
  return { roll, draw };
})();

// ---------- once a frame (called by app.js's tick), and when the window or a switch changes ----------
const xtra = {
  frame(dt, rm) { projects.frame(); skillsView.frame(rm); cursor.frame(dt, rm); },
  measure() { storyMaps.measure(); projects.measure(); skillsView.measure(); maps.relayout(); steps.apply(); backdrop.apply(); dirty = true; },
};
window.addEventListener('resize', () => xtra.measure());
storyMaps.measure();

// ---------- Demo controls: five more rows ----------
DB.push(
  ['projects', 'Projects', [['current', 'Current'], ['a', 'A Reel'], ['b', 'B Chapters']]],
  ['skills', 'Skills', [['current', 'Current'], ['a', 'A Gates'], ['b', 'B Web']]],
  ['skillsTone', 'Skills tone', [['light', 'Light'], ['dark', 'Dark']]], // SKILLS TONE
  ['maps', 'Module maps', [['pages', 'Pages'], ['on', 'Pages + story cards'], ['off', 'Off']]],
  ['cursor', 'Cursor', [['custom', 'Custom'], ['normal', 'Normal']]],
  ['counter', 'Counter', [['on', 'On'], ['off', 'Off']]],
);
drawBar();
dbPanel.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const k = b.dataset.k;
  if (!['projects', 'skills', 'skillsTone', 'maps', 'cursor', 'counter', 'motion', 'tier'].includes(k)) return;
  markExtras(); cursor.apply(); counter.draw();
  xtra.measure();
  if (k === 'projects') projects.refresh();
});
window.__xtra = { storyMaps, projects, skillsView }; // for the picture and measuring tools
counter.roll(root.classList.contains('noload') ? 300 : 1500);
if (qs.get('at')) { root.style.scrollBehavior = 'auto'; scrollTo(0, Number(qs.get('at'))); root.style.scrollBehavior = ''; } // the page's height changed above
