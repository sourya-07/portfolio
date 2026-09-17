// ---------- page logic: scroll engine, experience track, project pages, contact tracker, demo controls ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const root = document.documentElement;
const qs = new URLSearchParams(location.search);

const state = {
  look: qs.get('look') || 'mint',
  finish: qs.get('finish') || 'clay',
  tier: qs.get('tier') || 'high',
  motion: qs.get('motion') || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'normal'),
  result: qs.get('result') || 'sent',
  areas: qs.get('areas') === 'list' ? 'list' : 'scroll', // "What I do": cards that move sideways with the scroll, or the list approved before
  avatar: 'standin', // the hand-built avatar: the owner chose it over the one generated from the photo
  theme: root.dataset.theme === 'dark' ? 'dark' : 'light', // DARK MODE: set in <head> before the first paint (theme-head.js); dark.js keeps it in step
  pointer: { x: -9999, y: -9999 },
  frozen: false,
};

// ---------- the ideas being tried (5 Dec, from design/ideas/reference-ideas.md) ----------
// Each has a switch in Demo controls and a URL switch; all start on. "?ideas=off" starts with all of them off (the approved demo).
//   log=on|off  index=on|off  rail=rail|numbers|off  foot=on|off  marks=on|off  copy=on|off  touches=all|off|esc,rows,time,num,hint
const TOUCHES = [['esc', 'Esc hint'], ['rows', 'Skills rows'], ['time', 'Local time'], ['num', 'Card numbers'], ['hint', 'Scroll hint']];
const IDEAS = [
  ['log', '1 Job log', [['on', 'On'], ['off', 'Off']]],
  ['index', '2 Area names', [['on', 'On'], ['off', 'Off']]],
  ['rail', '3 Step rail', [['off', 'Off'], ['rail', 'Rail'], ['numbers', 'Numbers']]],
  ['foot', '4 Footer name', [['on', 'On'], ['off', 'Off']]],
  ['marks', '5 Markers', [['on', 'On'], ['off', 'Off']]],
  ['copy', '6 Copy email', [['on', 'On'], ['off', 'Off']]],
];
{
  const base = qs.get('ideas') === 'off' ? 'off' : 'on';
  for (const [key, , opts] of IDEAS) {
    const v = qs.get(key), first = key === 'rail' ? 'rail' : 'on';
    state[key] = opts.some(([o]) => o === v) ? v : (base === 'on' ? first : 'off');
  }
  // the background of the light sections: plain (approved) | a daylight | b paper | c rooms
  state.bg = ['plain', 'a', 'b', 'c'].includes(qs.get('bg')) ? qs.get('bg') : (base === 'on' ? 'a' : 'plain');
  const t = qs.get('touches'), all = TOUCHES.map(([k]) => k);
  state.touches = new Set(t === 'off' ? [] : t === 'all' || t === 'on' ? all : t ? t.split(',').filter((k) => all.includes(k)) : base === 'on' ? all : []);
}
// ---------- LOOP + ICONS (demo, 5 Dec): two more things to try, each with a switch in Demo controls and in the URL ----------
//   icons=on|off                               technology tiles among the tunnel's flying pieces (scene.js)
//   loop=off|swarm|pipeline|tunnel|planet      the background that loops behind the whole page (loop.js)
// "?ideas=off" starts with both off (the approved demo).
state.icons = ['on', 'off'].includes(qs.get('icons')) ? qs.get('icons') : (qs.get('ideas') === 'off' ? 'off' : 'on');
state.loop = ['off', 'swarm', 'pipeline', 'tunnel', 'planet'].includes(qs.get('loop')) ? qs.get('loop') : (qs.get('ideas') === 'off' ? 'off' : 'swarm');
root.dataset.loop = state.loop;
//   glass=on|off                               the pane of glass that breaks at the end of the run (glass.js)
state.glass = ['on', 'off'].includes(qs.get('glass')) ? qs.get('glass') : (qs.get('ideas') === 'off' ? 'off' : 'on');
//   glassLook=current|a|b                      GLASS LOOK (demo, 6 Dec): the approved pane, or one of two new directions (glass.js)
state.glassLook = ['a', 'b'].includes(qs.get('glassLook')) ? qs.get('glassLook') : 'current';
//   companion=on|off                           after the hero the avatar stays, small, in the left margin (companion.js)
state.companion = ['on', 'off'].includes(qs.get('companion')) ? qs.get('companion') : (qs.get('ideas') === 'off' ? 'off' : 'on');
//   areasLook=current|a|b                      AREAS LOOK (demo, 6 Dec): "What I do" as approved, or one of two new looks (areas.js)
state.areasLook = ['a', 'b'].includes(qs.get('areasLook')) ? qs.get('areasLook') : 'current';
//   expLook=current|a|b                        EXPERIENCE LOOK (demo, 6 Dec): the approved track, or one of two new looks (experience.js)
state.expLook = ['a', 'b'].includes(qs.get('expLook')) ? qs.get('expLook') : 'current';
// ---------- end LOOP + ICONS ----------

// the page reads these from <html>: data-log, data-index, data-rail, data-foot, data-marks, data-copy, data-t-esc … data-t-hint
function markIdeas() {
  for (const [key] of IDEAS) root.dataset[key] = state[key];
  for (const [k] of TOUCHES) root.dataset['t' + k[0].toUpperCase() + k.slice(1)] = state.touches.has(k) ? 'on' : 'off';
  root.classList.toggle('steps', state.rail !== 'off'); // step numbers above the headings and in the menu
  root.dataset.bg = state.bg; // the background of the light sections
}
markIdeas();
root.dataset.look = state.look;
root.classList.add('js');
if (qs.get('bar') === '0') root.classList.add('nobar');
if (qs.get('noload') === '1') root.classList.add('noload');

// ---------- build the repeated parts from the content ----------
$('#gates').innerHTML = STORIES.map((s) => `<div class="gate">${s.gate}</div>`).join('');
$('#stories').innerHTML = STORIES.map((s) => `
  <article class="story">
    <h3>${s.title}</h3>
    <div class="story-panel"><p>${s.text}</p><ul class="chips">${s.chips.map((c) => `<li class="chip">${c}</li>`).join('')}</ul></div>
  </article>`).join('');
expLook.setup(); // EXPERIENCE LOOK: adds a tag, a small picture and a veil to each story, and the slots and the monitor to the section (all hidden in the approved look)
const two = (n) => String(n).padStart(2, '0');
$('#cards').innerHTML = PROJECTS.map((p, i) => `
  <a class="card fade wait${p.wide ? ' wide' : ''}" href="#/work/${p.slug}" data-slug="${p.slug}">
    <div class="card-pic">${art(p.art)}<span class="ph-note">Placeholder picture</span></div>
    <div class="card-tags"><span>${p.tags}</span><span class="card-no" aria-hidden="true">${two(i + 1)} / ${two(PROJECTS.length)}</span></div>
    <div class="card-title">${p.short}</div>
  </a>`).join('');
// "What I do" (AREAS) is written into the page by build.mjs, so its words are there without JavaScript
$('#skillRows').innerHTML = SKILLS.map(([k, v]) => `<div class="skill-row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
$('#study').innerHTML = `
  <div><h3>Education</h3><p>B.Tech in Artificial Intelligence and Machine Learning, Newton School of Technology (ADYPU, Pune), 2024 to 2028</p></div>
  <div><h3>Certificates</h3><ul>
    <li><a href="https://www.freecodecamp.org/certification/sourya_07/javascript-algorithms-and-data-structures-v8" target="_blank" rel="noopener">JavaScript Algorithms and Data Structures</a>, freeCodeCamp</li>
    <li><a href="https://www.coursera.org/account/accomplishments/verify/F3SEC1EJ06B4" target="_blank" rel="noopener">AI For Everyone</a>, DeepLearning.AI</li></ul></div>
  <div><h3>Along the way</h3><ul>
    <li>A 100-day coding streak on CodeChef</li>
    <li>450+ DSA problems across CodeChef and LeetCode</li>
    <li>1,500+ GitHub contributions</li></ul></div>`;

// ---------- motion mode and layout mode ----------
function applyMotion() {
  const rm = state.motion === 'reduced';
  root.classList.toggle('rm', rm);
  const pinned = !rm && matchMedia('(min-width: 901px) and (pointer: fine)').matches;
  document.body.classList.toggle('pinned', pinned);
  document.body.classList.toggle('stacked', !pinned);
  state.frozen = rm || state.tier === 'still';
}
applyMotion();

// ---------- entrances (start hidden only when JavaScript runs; hero text is never hidden) ----------
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const sibs = $$('.wait', e.target.parentElement).filter((n) => n.parentElement === e.target.parentElement);
    const i = Math.max(0, sibs.indexOf(e.target));
    e.target.style.transitionDelay = (i * 80) + 'ms';
    const inner = e.target.firstElementChild; if (inner && e.target.classList.contains('rise')) inner.style.transitionDelay = (i * 90) + 'ms';
    e.target.classList.remove('wait');
    io.unobserve(e.target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
// idea 7: the Skills rows arrive one after another, a blink apart, instead of as one block
const skillRows = (() => {
  const list = $('#skillRows'), rows = $$('.skill-row', list);
  const rowIo = new IntersectionObserver((entries) => {
    let k = 0; // rows that come into view together are spaced 70 ms apart, top to bottom
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.style.transitionDelay = (k++ * 70) + 'ms';
      e.target.classList.remove('wait'); rowIo.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  // replay: Demo controls just switched it, so let it be seen again
  function apply(replay) {
    const on = state.touches.has('rows') && state.motion !== 'reduced';
    const waiting = list.classList.contains('wait') || rows.some((r) => r.classList.contains('wait'));
    if (!waiting && !replay) return; // already on screen: leave it
    for (const r of rows) { rowIo.unobserve(r); r.style.transitionDelay = ''; r.classList.toggle('fade', on); r.classList.toggle('wait', on); }
    io.unobserve(list); list.classList.toggle('fade', !on); list.classList.toggle('wait', !on && waiting);
    if (on) requestAnimationFrame(() => rows.forEach((r) => rowIo.observe(r))); // a frame later, so the start state is drawn first
    else if (waiting) io.observe(list);
  }
  return { apply };
})();
skillRows.apply(false);
$$('.wait').forEach((n) => { if (!n.classList.contains('area') && !n.classList.contains('skill-row')) io.observe(n); }); // the "What I do" cards are handled below

// ---------- "What I do": the row of cards moves sideways as the page scrolls down ----------
// Pinned layout only (wide screen, mouse, normal motion). Stacked layout, reduced motion and no JavaScript show the list.
// Demo controls can show the approved list instead.
const areas = (() => {
  const sec = $('#areas'), sticky = $('#areasSticky'), row = $('#areaRows'), cards = $$('.area', row), head = $('.areas-head', sec), fill = $('#areasFill');
  const index = $('#areasIndex'), names = $$('a', index), nameItems = names.map((a) => a.parentElement); // idea 2: the row of area names
  const PACE = 0.72; // sideways px for each px scrolled: lower is slower and makes the section longer
  let active = false, travel = 0, lead = 0, tail = 0, lean = 0, entered = false;
  let indexOn = false, nameBox = [], indexW = 0, current = -1, pillKey = '';
  function measure() {
    sec.classList.remove('nofit'); sec.style.height = ''; row.style.transform = '';
    indexOn = false;
    areasLook.begin(); // AREAS LOOK: marks the look on the section and undoes what its frames set (areas.js)
    active = state.areas === 'scroll' && document.body.classList.contains('pinned');
    if (!active) { areasLook.measure(false); return; } // AREAS LOOK
    const h = innerHeight, cs = getComputedStyle(sticky);
    // a card taller than the screen cannot be held still and read: show the list on such a screen
    // AREAS LOOK: a new look fills the screen by design, so it asks instead whether every card's text fits its window
    if (areasLook.on() ? !areasLook.fits() : parseFloat(cs.paddingTop) + sticky.firstElementChild.offsetHeight + parseFloat(cs.paddingBottom) > h + 1) { sec.classList.add('nofit'); active = false; areasLook.measure(false); return; }
    travel = Math.max(0, row.offsetWidth - head.offsetWidth); // the last card ends with its right edge on the page margin
    lead = h * 0.15; tail = h * 0.2; // a short rest before the row starts and after the last card arrives
    sec.style.height = Math.round(h + lead + (areasLook.on() ? areasLook.span(h) : travel / PACE) + tail) + 'px'; // AREAS LOOK: a new look paces by the card, not by the px
    areasLook.measure(true); // AREAS LOOK
    // idea 2: where each name sits in its row
    indexOn = state.index === 'on' && index.offsetWidth > 0;
    if (indexOn) { indexW = index.offsetWidth; nameBox = names.map((a) => [a.offsetLeft, a.offsetLeft + a.offsetWidth]); }
    current = -1; pillKey = '';
  }
  // idea 2: the pill sits on the name of the current card. Between two names its front edge leaves first and its back
  // edge follows, so it stretches and then closes up. Its place is worked out from the scroll alone (no timed tween),
  // so it can never be behind the cards.
  function placePill(t) {
    const n = cards.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), k = f - i;
    const front = smooth(0.26, 0.62, k), back = smooth(0.38, 0.74, k);
    const l = lerp(nameBox[i][0], nameBox[i + 1][0], back), r = indexW - lerp(nameBox[i][1], nameBox[i + 1][1], front);
    const key = l.toFixed(1) + ' ' + r.toFixed(1);
    if (key !== pillKey) { pillKey = key; index.style.setProperty('--l', l.toFixed(1) + 'px'); index.style.setProperty('--r', r.toFixed(1) + 'px'); }
    const cur = Math.round(f);
    if (cur !== current) {
      current = cur;
      nameItems.forEach((li, j) => { li.classList.toggle('past', j < cur); li.classList.toggle('cur', j === cur); });
      names.forEach((a, j) => { if (j === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }
  }
  // called every frame by the scroll engine
  function frame(vel, canLean) {
    if (!active) { areasLook.frame(-1); return; } // AREAS LOOK: in the list a new look builds its drawings as they come up the screen
    const r = sec.getBoundingClientRect(), y = -r.top, span = r.height - innerHeight;
    const t = clamp01((y - lead) / Math.max(1, span - lead - tail));
    lean += ((canLean ? Math.max(-3, Math.min(3, vel * 0.07)) : 0) - lean) * 0.2; // the cards lean a little with scroll speed
    if (Math.abs(lean) < 0.01) lean = 0;
    // AREAS LOOK: a new look sets its cards from t; look B turns the row itself (with the same lean) and says so, then the line below is skipped
    if (!areasLook.frame(t, lean)) row.style.transform = `translate3d(${(-travel * t).toFixed(2)}px, 0, 0)` + (lean ? ` skewX(${lean.toFixed(2)}deg)` : '');
    if (indexOn) placePill(t);
    else fill.style.transform = `translateX(${(-100 * (1 - clamp01(y / Math.max(1, span)))).toFixed(2)}%)`;
  }
  // the page position at which a card sits at the left margin (or as far left as the row goes)
  function pageYFor(card) {
    const r = sec.getBoundingClientRect(), span = r.height - innerHeight, x = Math.min(travel, card.offsetLeft - cards[0].offsetLeft);
    return scrollY + r.top + lead + (travel ? x / travel : 0) * (span - lead - tail);
  }
  // idea 2: a name is also a link. Pressing it scrolls the page to the place where its card is the current one.
  index.addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a || !active) return;
    e.preventDefault();
    const r = sec.getBoundingClientRect(), span = r.height - innerHeight;
    scrollTo({ top: Math.round(scrollY + r.top + lead + (names.indexOf(a) / (cards.length - 1)) * (span - lead - tail)) + 1 });
  });
  // keyboard: focus landing inside a card that is off to the side scrolls the page until that card is in view
  row.addEventListener('focusin', (e) => {
    const card = e.target.closest('.area');
    if (!active || !card) return;
    const fix = () => { if (scrollX) scrollTo({ left: 0, behavior: 'instant' }); }; // the browser may have pushed the page sideways to show it
    fix(); requestAnimationFrame(fix);
    const b = card.getBoundingClientRect(), s = sticky.getBoundingClientRect();
    if (b.left >= 0 && b.right <= innerWidth && Math.abs(s.top) < 2) return;
    scrollTo({ top: pageYFor(card) });
  });
  // the cards come in from the right, once, when the row is first seen
  function enter() {
    if (entered) return; entered = true;
    cards.forEach((c, i) => { c.style.transitionDelay = (i * 80) + 'ms'; c.classList.remove('wait'); });
    setTimeout(() => cards.forEach((c) => { c.style.transitionDelay = ''; }), cards.length * 80 + 950);
  }
  const seen = new IntersectionObserver((es) => { if (active && es.some((e) => e.isIntersecting)) { enter(); seen.disconnect(); } }, { rootMargin: '0px 0px -12% 0px' });
  // Demo controls changed the view or the motion setting
  function refresh(viewChanged) {
    sec.dataset.view = state.areas;
    if (viewChanged) { entered = true; seen.disconnect(); cards.forEach((c) => { io.unobserve(c); c.style.transitionDelay = ''; c.classList.remove('wait'); }); }
    measure();
  }
  areasLook.setup(sec, row, cards); // AREAS LOOK: adds the number, the drawing and the technology marks to each card (hidden in the approved look)
  sec.dataset.view = state.areas;
  measure();
  if (active) seen.observe(row); else cards.forEach((c) => io.observe(c)); // the list keeps the entrance it had
  window.addEventListener('resize', measure);
  return { measure, frame, refresh };
})();

// ---------- header menu (a small card that drops, then tilts and falls on close) ----------
const menuBtn = $('#menuBtn'), menuCard = $('#menuCard');
function setMenu(open) {
  if (open) { menuCard.classList.remove('closing'); menuCard.classList.add('open'); }
  else if (menuCard.classList.contains('open')) { menuCard.classList.remove('open'); menuCard.classList.add('closing'); setTimeout(() => menuCard.classList.remove('closing'), 420); }
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = open ? 'Close' : 'Menu';
}
menuBtn.addEventListener('click', (e) => { e.stopPropagation(); setMenu(!menuCard.classList.contains('open')); });
menuCard.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('click', (e) => { if (!e.target.closest('#menuCard')) setMenu(false); });

// ---------- the header hides on scroll down and returns on any scroll up (approved for the site; always on) ----------
// It always shows near the top of the page, while the menu is open and while the keyboard focus is inside it.
const header = (() => {
  const top = $('.top');
  let away = false, last = scrollY, run = 0;
  function set(v) {
    if (v === away) return;
    away = v; top.classList.toggle('away', v); document.body.classList.toggle('header-away', v);
  }
  function frame(y) {
    const dy = y - last; last = y;
    if (y < 120 || menuCard.classList.contains('open') || top.contains(document.activeElement)) { run = 0; set(false); return; }
    if (!dy) return;
    if ((dy > 0) !== (run > 0)) run = 0; // the direction changed
    run += dy;
    if (run > 6) set(true); else if (run < -4) set(false);
  }
  top.addEventListener('focusin', () => set(false));
  return { frame };
})();

// ---------- project pages and the "why" page (one overlay) ----------
const overlay = $('#projectPage'), overlayIn = $('#projectIn');
let lastCard = null;
function projectHtml(p) {
  return `<h2 class="h-xl">${p.title}</h2>
    <div class="pp-grid">
      <div>
        <div class="pp-block"><h3>What it is</h3><p>${p.what}</p></div>
        <div class="pp-block"><h3>What I built</h3><ul>${p.built.map((b) => `<li>${b}</li>`).join('')}</ul></div>
        <div class="pp-block"><h3>Stack</h3><p>${p.stack}</p></div>
        ${p.links.length ? `<div class="pp-links">${p.links.map(([t, u]) => `<a class="pill pill-ink" href="${u}" target="_blank" rel="noopener">${t} <span class="dot"></span></a>`).join('')}</div>` : ''}${p.note ? `<p class="pp-note">${p.note}</p>` : ''}
      </div>
      <div class="pp-pic">${art(p.art)}<span class="ph-note">Placeholder picture</span></div>
    </div>${ppExtras(p)}`; // extras.js: "How it's built" and ELOKA's module list; a private project shows a line instead of links
}
const WHY = `<div class="why"><h2 class="h-xl">Why this design</h2>
  <h3>The idea</h3>
  <p>Sourya works across software engineering, AI and machine learning, system design and automation. The page says that first, in the headline and in “What I do”. The way the page moves borrows one idea from his systems: a job goes in, passes each gate, and comes out done. So scrolling follows one job from start to finish, with his avatar as the guide, and the last step is real: a visitor’s message moves through Received, Sending and Sent.</p>
  <h3>What comes from Lusion, and what does not</h3>
  <ul><li>Taken: the way of building. One 3D scene behind the page, a rounded 3D window with objects that react to the mouse, a line that draws as you scroll, cards that lean, a zoom into a screen that turns the page dark, a tunnel, a big friendly ending.</li>
  <li>Not copied: their astronaut, stickers, crystals, colours, font, words or pictures. The objects here are from the work itself: mail, a key, a bank statement, a ticket, a tick.</li>
  <li>One difference on purpose: this page really scrolls, so the keyboard and scrollbar work.</li></ul>
  <h3>What is a placeholder in this demo</h3>
  <ul><li>The avatar is built by hand from simple shapes: swept-up hair, silver glasses, the mint blazer, the white turtleneck and the lapel pin. A version generated from the photo was tried and the owner preferred this one.</li>
  <li>Project pictures are drawings. Real screenshots replace them.</li>
  <li>Fonts are ones already on this Mac. The final font is picked with the look.</li>
  <li>The contact form sends nothing. The tracker shows the three outcomes the real backend can report; switch them in Demo controls.</li>
  <li>The live link on the social app is the only live link in the resume and still needs confirming.</li></ul>
  <h3>Three looks</h3>
  <p>Mint takes its colour from the blazer in the photo and adds one warm amber for actions. Night shift is dark throughout, for systems that run at night. Signal is black and white with one loud colour. Switch them in Demo controls.</p></div>`;

function openOverlay(html, fromCard) {
  overlayIn.innerHTML = html; overlay.scrollTop = 0;
  const show = () => { overlay.classList.add('open'); root.classList.add('locked'); $('#backBtn').focus({ preventScroll: true }); };
  const pic = fromCard && flyPic(fromCard); // extras.js: the card's picture, or what stands for it in Projects A and B
  if (pic && state.motion !== 'reduced') {
    const r = pic.getBoundingClientRect();
    const fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = pic.querySelector('svg').outerHTML;
    Object.assign(fly.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(fly);
    const a = fly.animate([
      { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '20px', transform: 'rotate(0deg)' },
      { left: '0px', top: '0px', width: '100vw', height: '100vh', borderRadius: '0px', transform: 'rotate(0deg)', offset: 1 },
    ], { duration: 800, easing: 'cubic-bezier(0.4, 0, 0.1, 1)', fill: 'forwards' });
    fly.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-2.5deg)' }, { transform: 'rotate(0deg)' }], { duration: 800, easing: 'ease-in-out', composite: 'add' });
    a.onfinish = () => { show(); setTimeout(() => fly.remove(), 480); };
  } else show();
}
function closeOverlay() {
  if (!overlay.classList.contains('open')) return;
  overlay.classList.remove('open'); root.classList.remove('locked');
  if (location.hash.startsWith('#/')) history.replaceState(null, '', location.pathname + location.search);
  if (lastCard) lastCard.focus({ preventScroll: true });
}
function route(fromCard) {
  const h = location.hash;
  if (h.startsWith('#/work/')) { const p = PROJECTS.find((x) => x.slug === h.slice(7)); if (p) openOverlay(projectHtml(p), fromCard); }
  else if (h === '#/why') openOverlay(WHY, null);
  else closeOverlay();
}
$('#cards').addEventListener('click', (e) => {
  const card = e.target.closest('.card'); if (!card) return;
  e.preventDefault(); lastCard = card;
  history.pushState(null, '', '#/work/' + card.dataset.slug); route(card);
});
$('#backBtn').addEventListener('click', () => closeOverlay());
window.addEventListener('hashchange', () => route(null));
window.addEventListener('popstate', () => route(null));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeOverlay(); setMenu(false); } });

// ---------- contact form and the live tracker (simulated here; the real one reads the API) ----------
const form = $('#contactForm'), formCard = $('#formCard');
const tFill = $('#trackerFill'), tTok = $('#trackerToken'), tSteps = $$('#trackerSteps li'), tMsg = $('#trackerMsg'), tTitle = $('#trackerTitle');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function setStage(i) {
  tFill.style.transform = `scaleX(${[0.02, 0.5, 1][i]})`;
  tTok.style.left = ['0%', '50%', '100%'][i];
  tTok.style.transform = `rotate(${i * 180}deg)`;
  tSteps.forEach((li, k) => li.classList.toggle('on', k <= i));
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const d = new FormData(form), name = (d.get('name') || '').trim(), email = (d.get('email') || '').trim(), msg = (d.get('message') || '').trim();
  const bad = { name: !name, email: !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email), message: msg.length < 10 };
  for (const k in bad) $('#f-' + k).classList.toggle('bad', bad[k]);
  const first = Object.keys(bad).find((k) => bad[k]);
  if (first) { $('#f-' + first + ' input, #f-' + first + ' textarea').focus(); return; }
  formCard.classList.add('sent');
  tTok.style.background = ''; tTitle.textContent = 'Your message is on its way.'; tMsg.textContent = 'Received. It is saved and waiting for its turn.';
  setStage(0); await wait(900);
  setStage(1); tMsg.textContent = 'Sending. The worker has picked it up.'; await wait(1100);
  const safe = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (state.result === 'sent') {
    setStage(2); tTok.style.background = 'var(--accent)'; tTitle.textContent = 'Sent.';
    tMsg.innerHTML = `Thank you, ${safe(name)}. I will reply to ${safe(email)}.`;
    if (stage) stage.cheer();
  } else if (state.result === 'delayed') {
    tTitle.textContent = 'Your message is saved.'; tMsg.textContent = 'Saved. It will be sent shortly.';
  } else {
    tTitle.textContent = 'Your message is saved.';
    tMsg.innerHTML = 'Your message is saved, but my mailbox is not answering. Please <a href="mailto:souryagupta2005@gmail.com">email me directly</a>.';
  }
});
$('#againBtn').addEventListener('click', () => { formCard.classList.remove('sent'); form.reset(); });

// ---------- idea 6: press the email pill to copy the address ----------
// The pill stays the mail link it was. With the switch on, a press copies the address, the label rolls to "Copied"
// for two seconds and a screen reader hears "Email address copied". If the browser will not copy, the mail app opens as before.
const emailPill = $('#emailPill'), copyLive = $('#copyLive');
let copiedTimer = 0;
async function copyText(text) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (err) { /* try the older way */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove(); emailPill.focus({ preventScroll: true });
    return ok;
  } catch (err) { return false; }
}
emailPill.addEventListener('click', async (e) => {
  if (state.copy !== 'on') return; // the plain mail link
  e.preventDefault();
  const href = emailPill.getAttribute('href');
  if (!(await copyText(href.replace(/^mailto:/, '')))) { location.href = href; return; }
  emailPill.classList.add('copied'); copyLive.textContent = 'Email address copied';
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => { emailPill.classList.remove('copied'); copyLive.textContent = ''; }, 2000);
});
emailPill.addEventListener('keydown', (e) => { if (state.copy === 'on' && e.key === ' ') { e.preventDefault(); emailPill.click(); } }); // it acts as a button, so Space works too
const wideScreen = matchMedia('(min-width: 901px)');
function applyCopy() {
  if (state.copy === 'on') emailPill.setAttribute('role', 'button'); else emailPill.removeAttribute('role');
  // where the pill shows only the word (wide screens), the address is still there as its description
  if (state.copy === 'on' && wideScreen.matches) emailPill.title = emailPill.getAttribute('href').replace(/^mailto:/, ''); else emailPill.removeAttribute('title');
  clearTimeout(copiedTimer); emailPill.classList.remove('copied'); copyLive.textContent = '';
}
wideScreen.addEventListener('change', applyCopy);

// ---------- idea 7: the local time in the footer (India, from the browser's own clock; no request) ----------
const clock = (() => {
  const el = $('#footTime');
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  let timer = 0;
  function draw() {
    const now = new Date();
    el.innerHTML = `India · <time datetime="${now.toISOString()}">${fmt.format(now)}</time> IST`;
    timer = setTimeout(draw, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 40); // again when the minute turns
  }
  function apply() { clearTimeout(timer); if (state.touches.has('time')) draw(); else el.textContent = ''; }
  return { apply };
})();

// ---------- idea 7: the tiny scroll hint in the hero (three slides, then it rests; it stops at the first scroll) ----------
const scrollHint = (() => {
  const el = $('#scrollHint');
  let timer = 0;
  const stop = () => { clearTimeout(timer); el.classList.remove('go'); };
  function apply(delay) {
    stop();
    if (state.touches.has('hint') && state.motion !== 'reduced' && scrollY < 8) timer = setTimeout(() => el.classList.add('go'), delay);
  }
  window.addEventListener('scroll', () => { if (scrollY > 8) stop(); }, { passive: true });
  return { apply };
})();

// ---------- idea 5: marker strokes in About, and the four numbers roll up once ----------
const marks = (() => {
  const lede = $('#lede'), list = $$('mark.mk', lede), stats = $('#stats'), nums = $$('.stat b', stats);
  let last = '', rolled = false;
  // each stroke grows from left to right as the paragraph comes up to the middle of the screen, one after another
  function frame(H) {
    if (state.marks !== 'on' || state.motion === 'reduced') { if (last !== 'x') { last = 'x'; list.forEach((m) => m.style.removeProperty('--mk')); } return; }
    const r = lede.getBoundingClientRect();
    if (r.bottom < -200 || r.top > H + 200) return;
    const t = clamp01((H * 0.84 - (r.top + r.height / 2)) / (H * 0.36)), n = list.length;
    const v = list.map((m, i) => clamp01((t * (n + 0.6) - i) / 1.6).toFixed(3)), key = v.join();
    if (key === last) return;
    last = key; list.forEach((m, i) => m.style.setProperty('--mk', v[i]));
  }
  // the real numbers stay in the page (a screen reader always gets them); the counting copy is only for the eye
  function roll(b, delay) {
    const full = b.dataset.full || (b.dataset.full = b.textContent), parts = full.split(/(\d[\d,]*)/);
    const draw = (e) => parts.map((s, i) => (i % 2 ? (s.includes(',') ? Math.round(Number(s.replace(/,/g, '')) * e).toLocaleString('en-US') : String(Math.round(Number(s) * e))) : s)).join('');
    b.innerHTML = '<span class="vh"></span><span aria-hidden="true"></span>';
    b.firstChild.textContent = full;
    const eye = b.lastChild, t0 = performance.now() + delay, dur = 1100;
    eye.textContent = draw(0);
    (function step(now) {
      const k = clamp01((now - t0) / dur);
      if (k >= 1 || state.marks !== 'on') { b.textContent = full; return; }
      eye.textContent = draw(1 - Math.pow(1 - k, 3));
      requestAnimationFrame(step);
    })(performance.now());
  }
  const seen = new IntersectionObserver((es) => {
    if (rolled || !es.some((e) => e.isIntersecting)) return;
    rolled = true; seen.disconnect();
    if (state.marks === 'on' && state.motion !== 'reduced') nums.forEach((b, i) => roll(b, i * 90));
  }, { rootMargin: '0px 0px -8% 0px' });
  // replay: Demo controls just switched it on, so the numbers may roll once more
  function apply(replay) { last = ''; if (replay) rolled = false; if (!rolled) { seen.disconnect(); seen.observe(stats); } }
  return { frame, apply };
})();

// ---------- idea 1: the job log in the run ----------
// The four words type themselves as the scroll passes each gate: letters shown = how far the scroll is into that
// gate's stretch, so scrolling back un-types. Then the word gets its amber tick and stays. The text is whole in the
// page all the time; only a mask and a few classes change, about thirty times across the whole tunnel.
const jobLog = (() => {
  const card = $('#runLog'), items = $$('li', card), words = items.map((li) => $('.lg-t', li)), slots = items.map((li) => $('.lg-w', li));
  let widths = [], key = '';
  // the width of the first n letters of a word, read from the page once (and again after a resize)
  function widthOf(i, n) {
    if (!widths[i]) {
      const t = words[i].firstChild, r = document.createRange(), w = [0];
      for (let k = 1; k <= t.length; k++) { r.setStart(t, 0); r.setEnd(t, k); w.push(r.getBoundingClientRect().width); }
      if (!w[t.length]) return 0; // not laid out yet
      widths[i] = w;
    }
    return widths[i][n];
  }
  function frame(p, rm) {
    const u = (p - 0.6) / 0.31, n = items.length;
    let on = p >= 0.585, cur = -1, letters = 0, done = 0;
    if (state.frozen) { on = rm || on; done = n; } // reduced motion and the Still tier: all four ticked
    else if (u >= 1) done = n;
    else if (u >= 0) {
      const g = Math.min(n - 1, Math.floor(u * n)), local = u * n - g;
      done = g + (local >= 0.72 ? 1 : 0); // the tick lands as the gate is passed
      if (done === g) { cur = g; letters = Math.max(1, Math.ceil(clamp01(local / 0.6) * GATE_WORDS[g].length)); }
    }
    const k = `${on} ${cur} ${letters} ${done}`;
    if (k === key) return;
    key = k;
    const show = cur >= 0 ? cur : Math.max(0, done - 1); // the one line a small phone shows
    card.classList.toggle('on', on);
    items.forEach((li, i) => { li.classList.toggle('done', i < done); li.classList.toggle('cur', i === cur); li.classList.toggle('show', i === show); });
    if (cur >= 0) slots[cur].style.setProperty('--w', widthOf(cur, letters).toFixed(1) + 'px');
  }
  window.addEventListener('resize', () => { widths = []; key = ''; });
  return { frame, reset() { key = ''; } };
})();

// goes up whenever the page changes size; the two modules below read their positions again when they see a new number
let layoutV = 1;
new ResizeObserver(() => { layoutV++; }).observe(document.body);
window.addEventListener('resize', () => { layoutV++; });

// ---------- idea 3: the step rail, the step numbers and the menu mark ----------
// The page is one job going through eight steps. The token's place is the scroll: from one dot to the next while
// that section goes by. Rail and top line are decoration; the menu carries the real "you are here" (aria-current).
const steps = (() => {
  const ids = ['hello', 'about', 'areas', 'experience', 'projects', 'skills', 'run', 'contact'];
  const secs = ids.map((id) => document.getElementById(id)), links = $$('#menuCard a[data-step]');
  const rail = $('#rail'), railFill = $('#railFill'), token = $('#railToken'), label = $('#railLabel'), topFill = $('#topLine i');
  const N = ids.length;
  $('#railDots').innerHTML = ids.map((_, i) => `<li style="top:${((i / (N - 1)) * 100).toFixed(3)}%"></li>`).join('');
  const dots = $$('#railDots li');
  let at = [], max = 1, len = 0, seen = 0, idx = -1, labelTimer = 0, lastPos = '', lastTop = '', dark = false;
  function measure() {
    seen = layoutV;
    max = Math.max(1, root.scrollHeight - innerHeight);
    // a section counts as reached when its top is a quarter of the way down the screen (its heading is then near the middle)
    at = secs.map((s, i) => (i ? Math.min(max, Math.max(0, s.getBoundingClientRect().top + scrollY - innerHeight * 0.25)) : 0));
    for (let i = 1; i < N; i++) at[i] = Math.max(at[i], at[i - 1] + 1);
    len = rail.offsetHeight; lastPos = ''; lastTop = '';
  }
  function setIndex(i, quiet) {
    idx = i;
    links.forEach((a) => { if (state.rail !== 'off' && Number(a.dataset.step) === i) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    dots.forEach((d, k) => d.classList.toggle('past', k <= i));
    if (quiet || state.rail !== 'rail') return;
    // the label slides out for a moment when a new step is reached
    label.innerHTML = `<b>${two(i + 1)}</b> ${links[i].lastChild.textContent}`;
    label.classList.add('on');
    clearTimeout(labelTimer); labelTimer = setTimeout(() => label.classList.remove('on'), 1500);
  }
  function frame(y, rm, isDark) {
    if (state.rail === 'off') return;
    if (seen !== layoutV) measure();
    let i = N - 1; while (i > 0 && y < at[i]) i--;
    if (i !== idx) setIndex(i, idx < 0);
    if (state.rail !== 'rail') return;
    if (document.body.classList.contains('pinned')) {
      const f = i < N - 1 ? i + clamp01((y - at[i]) / (at[i + 1] - at[i])) : i, pos = (f / (N - 1) * len).toFixed(1);
      if (pos !== lastPos) { lastPos = pos; token.style.transform = `translate3d(0, ${pos}px, 0)`; railFill.style.transform = `scaleY(${(f / (N - 1)).toFixed(4)})`; }
      if (isDark !== dark) { dark = isDark; rail.classList.toggle('dark', dark); }
    } else {
      // phones and touch: the line grows with the page. Reduced motion: it moves in eight steps, never glides.
      const v = (rm ? i / (N - 1) : clamp01(y / max)).toFixed(4);
      if (v !== lastTop) { lastTop = v; topFill.style.transform = `scaleX(${v})`; }
    }
  }
  function apply() { seen = 0; idx = -1; clearTimeout(labelTimer); label.classList.remove('on'); if (state.rail === 'off') links.forEach((a) => a.removeAttribute('aria-current')); }
  return { frame, apply };
})();

// ---------- idea 4: the footer name fills in over the last stretch of the page ----------
// 0 when the footer's top meets the bottom of the screen, full at the very end of the page, on any screen height.
const footFill = (() => {
  const foot = $('#foot'), name = $('#footName'), text = $('.fn-text', name);
  let last = '', done = null, seen = 0, docH = 0, h = 1;
  function frame(y, H, rm) {
    if (state.foot !== 'on' || rm) { if (last !== 'x') { last = 'x'; done = null; text.style.removeProperty('--fp'); name.classList.remove('done'); } return; }
    if (seen !== layoutV) { seen = layoutV; docH = root.scrollHeight; h = Math.max(1, foot.offsetHeight); }
    const left = docH - (y + H); // what is still below the screen
    if (left > h + 40 && last === '0.0') return; // the footer is not in view: nothing to redraw
    const p = clamp01(1 - left / h), v = (clamp01(p / 0.94) * 106).toFixed(1); // a little past the end, so the amber edge leaves the last letter
    if (v !== last) { last = v; text.style.setProperty('--fp', v + '%'); }
    const d = p > 0.985; // at the end the token with the tick lands after the name
    if (d !== done) { done = d; name.classList.toggle('done', d); }
  }
  return { frame, apply() { last = ''; done = null; seen = 0; } };
})();

// ---------- the background of the light sections (A daylight, B paper; C rooms is CSS only) ----------
// One transform for each layer that is near the screen, nothing else. On phones, on touch and with reduced motion
// the layers are placed once and stand still.
const backdrop = (() => {
  const light = $('#light');
  const fields = $$('.bg-a i').map((el) => ({ el, x: Number(el.dataset.x), y: Number(el.dataset.y), s: Number(el.dataset.s), dx: Number(el.dataset.dx), last: '' }));
  const bands = $$('.bg-band').map((el) => ({ el, dots: el.firstElementChild, sec: document.getElementById(el.dataset.at), mid: 0, last: '' }));
  const STEP = 24; // the dots repeat every 24 px, so a slide of 24 px looks the same as none
  let seen = 0, top = 0, h = 1, w = 1, D = 600, moving = false;
  function measure() {
    seen = layoutV;
    const r = light.getBoundingClientRect();
    top = r.top + scrollY; h = r.height; w = r.width;
    D = Math.max(560, Math.min(1180, w * 0.8)); // how wide a field is
    moving = document.body.classList.contains('pinned');
    for (const f of fields) f.last = '';
    bands.forEach((b, i) => { // the four lines between two sections: B lays a band of dots across each, C eases its tints across each
      b.mid = b.sec.getBoundingClientRect().top + scrollY - top; b.last = '';
      b.el.style.top = Math.round(b.mid - b.el.offsetHeight / 2) + 'px';
      light.style.setProperty('--y' + (i + 1), Math.round(b.mid) + 'px');
    });
  }
  function frame(y, H) {
    if (state.bg === 'plain') return;
    if (seen !== layoutV) measure();
    if (state.bg === 'c') return; // the rooms are one still gradient
    const mid = y + H / 2 - top; // the middle of the screen, counted from the top of the light sections
    if (state.bg === 'a') {
      for (const f of fields) {
        const base = f.y * h, rel = moving ? mid - base : 0;
        if (f.last && Math.abs(rel) * f.s > H / 2 + D / 2 + 300) continue; // far from the screen: leave it where it is
        // it moves at a part of the page's speed, a little sideways too, and never crosses the ends of the light sections
        const cy = Math.max(D / 2, Math.min(h - D / 2, base + rel * (1 - f.s))), cx = f.x * w + (f.dx * rel) / 1000;
        const t = `translate3d(${(cx - 150).toFixed(1)}px, ${(cy - 150).toFixed(1)}px, 0) scale(${(D / 300).toFixed(3)})`;
        if (t !== f.last) { f.last = t; f.el.style.transform = t; }
      }
    } else {
      for (const b of bands) {
        const rel = moving ? mid - b.mid : 0;
        if (b.last && Math.abs(rel) > H) continue;
        const slide = (rel * 0.5) - Math.floor((rel * 0.5) / STEP) * STEP; // the dots slide at half the page's speed
        const t = `translate3d(0, ${(-slide).toFixed(1)}px, 0)`;
        if (t !== b.last) { b.last = t; b.dots.style.transform = t; }
      }
    }
  }
  return { frame, apply() { seen = 0; } };
})();

// everything an idea switch can change, put right again
function applyIdeas(changed) {
  markIdeas();
  areas.measure(); measure();
  steps.apply(); footFill.apply(); jobLog.reset(); gateIdx = -2; backdrop.apply();
  marks.apply((changed === 'marks' || changed === 'all') && state.marks === 'on');
  applyCopy(); clock.apply();
  if (changed === 'rows' || changed === 'all') skillRows.apply(true);
  if (changed === 'hint' || changed === 'all') scrollHint.apply(300);
}

// ---------- demo controls ----------
const DB = [
  ['look', 'Look', [['mint', 'Mint'], ['night', 'Night shift'], ['signal', 'Signal']]],
  ['finish', 'Avatar', [['clay', 'Soft clay'], ['blocky', 'Blocky'], ['toon', 'Cartoon']]],
  ['tier', '3D', [['high', 'High'], ['medium', 'Medium'], ['still', 'Still']]],
  ['motion', 'Motion', [['normal', 'Normal'], ['reduced', 'Reduced']]],
  ['result', 'Message', [['sent', 'Sent'], ['delayed', 'Delayed'], ['saved', 'Mail down']]],
  ['areas', 'What I do', [['scroll', 'Scroll'], ['list', 'List']]],
  ['areasLook', 'What I do look', [['current', 'Current'], ['a', 'A Windows'], ['b', 'B Arc']]], // AREAS LOOK
  ['expLook', 'Experience look', [['current', 'Current'], ['a', 'A Deck'], ['b', 'B (dropped)']]], // EXPERIENCE LOOK: the owner picked A on 6 Dec; B is left as it was, unfinished
  ['bg', 'Background', [['plain', 'Plain'], ['a', 'A Daylight'], ['b', 'B Paper'], ['c', 'C Rooms']]],
];
// LOOP + ICONS: their two rows in Demo controls
DB.push(
  ['icons', 'Tunnel icons', [['on', 'On'], ['off', 'Off']]],
  ['loop', 'Loop', [['off', 'Off'], ['swarm', 'Swarm'], ['pipeline', 'Pipeline'], ['tunnel', 'Tunnel'], ['planet', 'Planet']]],
  ['glass', 'Glass break', [['on', 'On'], ['off', 'Off']]],
  ['glassLook', 'Glass look', [['current', 'Current'], ['a', 'A Screen'], ['b', 'B Gate']]], // GLASS LOOK
  ['companion', 'Companion', [['on', 'On'], ['off', 'Off']]],
);
const dbPanel = $('#dbPanel');
function drawBar() {
  const row = ([key, label, opts], cls = '') => `<div class="db-row${cls}"><span>${label}</span><div class="seg">${opts.map(([v, t]) => `<button type="button" data-k="${key}" data-v="${v}" aria-pressed="${state[key] === v}">${t}</button>`).join('')}</div></div>`;
  const allOn = IDEAS.every(([k]) => state[k] === (k === 'rail' ? 'rail' : 'on')) && state.touches.size === TOUCHES.length;
  const allOff = IDEAS.every(([k]) => state[k] === 'off') && !state.touches.size;
  dbPanel.innerHTML = DB.map((r) => row(r)).join('')
    + `<div class="db-head"><span>New ideas to try</span><div class="seg"><button type="button" data-all="on" aria-pressed="${allOn}">All on</button><button type="button" data-all="off" aria-pressed="${allOff}">All off</button></div></div>`
    + IDEAS.map((r) => row(r, ' db-idea')).join('')
    + `<div class="db-row db-idea"><span>7 Small touches</span><div class="seg">${TOUCHES.map(([k, t]) => `<button type="button" data-t="${k}" aria-pressed="${state.touches.has(k)}">${t}</button>`).join('')}</div></div>`
    + `<p class="db-note">These yellow controls are for reviewing the demo. They are not part of the website. The form sends nothing.</p><a class="db-link" href="#/why">Why this design</a> · <a class="db-link" href="#/404">404 page</a>`; // DARK MODE: the 404 page can be opened here (dark.js)
}
drawBar();
dbPanel.addEventListener('click', (e) => {
  // the new ideas: one switch each, the five small touches one by one, or all at once
  const all = e.target.closest('button[data-all]'), touch = e.target.closest('button[data-t]');
  if (all || touch) {
    if (all) {
      const on = all.dataset.all === 'on';
      for (const [k] of IDEAS) state[k] = on ? (k === 'rail' ? 'rail' : 'on') : 'off';
      state.touches = new Set(on ? TOUCHES.map(([k]) => k) : []);
    } else if (!state.touches.delete(touch.dataset.t)) state.touches.add(touch.dataset.t);
    drawBar(); applyIdeas(all ? 'all' : touch.dataset.t); dirty = true;
    return;
  }
  const b = e.target.closest('button[data-k]'); if (!b) return;
  state[b.dataset.k] = b.dataset.v; drawBar();
  if (b.dataset.k === 'bg' || IDEAS.some(([k]) => k === b.dataset.k)) { applyIdeas(b.dataset.k); dirty = true; return; }
  if (b.dataset.k === 'look') { root.dataset.look = state.look; if (stage) stage.rebuild(); }
  if ((b.dataset.k === 'finish' || b.dataset.k === 'avatar') && stage) stage.rebuild();
  if (b.dataset.k === 'tier' && stage) { applyMotion(); stage.rebuild(); stage.resize(); }
  if (b.dataset.k === 'motion') { applyMotion(); areas.refresh(false); measure(); applyIdeas('all'); }
  if (b.dataset.k === 'areas' || b.dataset.k === 'areasLook') areas.refresh(true); // AREAS LOOK: a look is switched like the view
  if (b.dataset.k === 'expLook' || b.dataset.k === 'motion' || b.dataset.k === 'tier') expLook.refresh(); // EXPERIENCE LOOK
  dirty = true;
});
// LOOP + ICONS: what their two switches do (the handler above has already stored the choice and redrawn the bar)
dbPanel.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-k]'); if (!b || !stage) return;
  if (b.dataset.k === 'loop') { state.loop = b.dataset.v; stage.setLoop(); dirty = true; }
  if (b.dataset.k === 'icons') { state.icons = b.dataset.v; stage.rebuild(); dirty = true; }
  if (b.dataset.k === 'companion') { state.companion = b.dataset.v; stage.setLoop(); dirty = true; }
  if (b.dataset.k === 'glass') { state.glass = b.dataset.v; stage.rebuild(); measure(); dirty = true; } // the run changes length
  if (b.dataset.k === 'glassLook') { stage.rebuild(); measure(); dirty = true; } // GLASS LOOK: so does a look
});
$('#dbToggle').addEventListener('click', () => { const o = $('#demoBar').classList.toggle('open'); $('#dbToggle').setAttribute('aria-expanded', String(o)); $('#dbToggle').textContent = o ? 'Hide controls' : 'Demo controls'; });

// ---------- the scroll engine ----------
const el = {
  heroWindow: $('#heroWindow'), about: $('#about'), ribbon: $('#ribbon path'), exp: $('#experience'), trackFill: $('#trackFill'), token: $('#tokenDot'),
  gates: $$('#gates .gate'), stories: $$('#stories .story'), track: $('.track'), cardPics: $$('.card-pic'), run: $('#run'), stageEl: $('#stage'),
  runIntro: $('#runIntro'), laptopWrap: $('#laptopWrap'), laptop: $('#laptop'), lines: $('#runLines'), runGate: $('#runGate'), contact: $('#contact'),
};
const GATE_WORDS = ['Received', 'Checked', 'Queued', 'Sent'];
let ribbonLen = 1, W = innerWidth, H = innerHeight, lastY = scrollY, vel = 0, dirty = true, storyIdx = -1, gateIdx = -1, stage = null;
function measure() {
  W = innerWidth; H = innerHeight;
  ribbonLen = el.ribbon.getTotalLength();
  el.ribbon.style.strokeDasharray = ribbonLen;
  dirty = true;
  expLook.measure(); // EXPERIENCE LOOK: which layout a new look runs here, and its sizes
}
measure();
window.addEventListener('resize', () => { measure(); if (stage) stage.resize(); });
window.addEventListener('pointermove', (e) => { state.pointer.x = e.clientX; state.pointer.y = e.clientY; }, { passive: true });
window.addEventListener('pointerleave', () => { state.pointer.x = -9999; });
window.addEventListener('scroll', () => { dirty = true; }, { passive: true });

function tick(dt) {
  const rm = state.motion === 'reduced';
  const y = scrollY; vel += ((y - lastY) - vel) * 0.25; lastY = y;

  // the header steps aside while the page is scrolled down
  header.frame(y);

  // what I do: the row of cards follows the scroll
  areas.frame(vel, !rm && state.tier === 'high');

  // extras.js: Projects A/B, Skills A/B and the custom cursor
  xtra.frame(dt, rm);

  // idea 5: the marker strokes in About grow with the scroll
  marks.frame(H);

  // the background of the light sections follows the scroll
  backdrop.frame(y, H);

  // ribbon draws with scroll
  const ar = el.about.getBoundingClientRect();
  const rp = rm ? 1 : clamp01((H * 0.85 - ar.top) / (ar.height * 0.95));
  el.ribbon.style.strokeDashoffset = ribbonLen * (1 - rp);

  // experience track
  if (expLook.frame()) { /* EXPERIENCE LOOK: a new look runs the section itself (experience.js) */ } else if (document.body.classList.contains('pinned')) {
    const er = el.exp.getBoundingClientRect();
    const prog = clamp01(-er.top / (er.height - H));
    const n = STORIES.length, idx = Math.min(n - 1, Math.floor(prog * n * 0.999));
    const tw = el.track.clientWidth;
    el.trackFill.style.transform = `scaleX(${prog})`;
    el.token.style.transform = `translate3d(${prog * (tw - 28)}px, 0, 0) rotate(${prog * 540}deg)`;
    if (idx !== storyIdx) {
      storyIdx = idx;
      el.stories.forEach((s, i) => s.classList.toggle('on', i === idx));
      el.gates.forEach((g, i) => { g.classList.toggle('on', i === idx); g.classList.toggle('passed', i < idx); });
    }
  }

  // project cards lean with scroll speed
  const lean = (!rm && state.tier === 'high' && document.body.classList.contains('pinned')) ? Math.max(-4.5, Math.min(4.5, vel * 0.09)) : 0;
  for (let i = 0; i < el.cardPics.length; i++) el.cardPics[i].style.transform = lean ? `skewY(${(i % 2 ? -lean : lean).toFixed(2)}deg)` : '';

  // the run
  const rr = el.run.getBoundingClientRect(), cr = el.contact.getBoundingClientRect();
  let p;
  if (rm) p = cr.top < H * 0.6 ? 1 : 0.37; // reduced motion: two held poses, no travel
  else p = clamp01(-rr.top / (rr.height - H));
  // GLASS: with the glass break on, the run is half a screen longer. Its progress is stretched by the same amount, so
  // everything up to the end of the tunnel happens where it did; the break and the landing use the added part.
  if (!rm && root.dataset.glass === 'on') p *= GLASS.stretch;
  const z = rm ? 1 : smooth(0, 0.1, p);
  const base = el.laptopWrap.getBoundingClientRect();
  const B = 12, bw = base.width || W * 0.5, bh = base.height || bw / 1.6;
  const S = Math.max(W / (bw - 2 * B), H / (bh - 2 * B)) * 1.05;
  const sc = Math.pow(S, z);
  const bcx = rm ? W / 2 : base.left + bw / 2, bcy = rm ? H / 2 : base.top + bh / 2;
  const cx = lerp(bcx, W / 2, z), cy = lerp(bcy, H / 2, z);
  if (!rm) {
    el.laptop.style.transform = `translate(${cx - bcx}px, ${cy - bcy}px) rotate(${lerp(-6, 0, z)}deg) scale(${sc})`;
    el.laptop.style.visibility = p >= 0.1 ? 'hidden' : 'visible';
    el.runIntro.style.opacity = 1 - smooth(0, 0.05, p);
    el.runIntro.style.visibility = p >= 0.06 ? 'hidden' : 'visible';
    const s = smooth(0.42, 0.58, p);
    el.lines.style.opacity = smooth(0.3, 0.36, p) * (1 - smooth(0.53, 0.58, p));
    el.lines.style.transform = `scale(${1 + s * s * 10})`;
    el.lines.style.wordSpacing = (s * 1.4) + 'em';
    const u = (p - 0.6) / 0.31, gi = state.log === 'on' ? -1 : u >= 0 && u < 1 ? Math.min(3, Math.floor(u * 4)) : -1;
    if (gi !== gateIdx) { gateIdx = gi; el.runGate.style.opacity = gi < 0 ? 0 : 1; if (gi >= 0) el.runGate.innerHTML = `Gate: <b>${GATE_WORDS[gi]}</b>`; }
  }
  if (state.log === 'on') jobLog.frame(p, rm); // idea 1: the gate words type themselves
  const sw = (bw - 2 * B) * sc, sh = (bh - 2 * B) * sc;
  const darkOnTop = rm ? (el.stageEl.getBoundingClientRect().top <= 70) : ((p >= 0.1 && rr.top <= 70) || cr.top <= 70);
  document.body.classList.toggle('dark-top', darkOnTop && !overlay.classList.contains('open'));

  // idea 3: the rail turns light as the laptop's dark frame grows over the right margin, and stays light to the end of the page
  const railDark = !rm && p > 0 && cx + sw / 2 + B * sc >= W - Math.max(W * 0.05, 24) / 2 - 10 && cy - sh / 2 <= H * 0.24 && cy + sh / 2 >= H * 0.76;
  steps.frame(y, rm, railDark);
  // idea 4: the footer name fills in
  footFill.frame(y, H, rm);

  // draw the 3D into the page rectangles that are on screen
  if (!stage) return;
  if (state.tier === 'still' && !dirty) return;
  dirty = false;
  const hr = el.heroWindow.getBoundingClientRect();
  const heroRect = hr.bottom > 0 && hr.top < H ? { x: hr.left, y: hr.top, w: hr.width, h: hr.height } : null;
  const entered = rm ? el.stageEl.getBoundingClientRect().top < H : rr.top < H;
  const darkRect = entered ? { x: cx - sw / 2, y: cy - sh / 2, w: sw, h: sh } : null;
  stage.frame(state.frozen ? 0 : dt, heroRect, darkRect, p, clamp01(1 - cr.top / H), Math.min(1, W / sw), Math.min(1, H / sh));
}

// ---------- start ----------
try { await loadRealAvatar(); } catch (err) { console.warn('The avatar model could not be read, using the stand-in.', err); }
try { stage = createStage($('#gl'), state); } catch (err) { console.warn('3D is not available here, showing the page without it.', err); document.body.classList.add('no3d'); }
let prev = performance.now();
function loop(now) { const dt = Math.min(0.05, (now - prev) / 1000); prev = now; tick(dt); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
route(null);
applyCopy(); clock.apply(); marks.apply(false);
scrollHint.apply(root.classList.contains('noload') || state.motion === 'reduced' ? 500 : 1900); // after the loading wipe
if (qs.get('at')) { root.style.scrollBehavior = 'auto'; scrollTo(0, Number(qs.get('at'))); root.style.scrollBehavior = ''; }

// loading screen: a counter and a bar, then a diagonal wipe. Text underneath is already there.
(function loader() {
  const L = $('#loader'); if (!L || getComputedStyle(L).display === 'none') return;
  const bar = $('.bar i', L), count = $('.count', L), t0 = performance.now(), dur = 1100;
  (function step(now) {
    const k = clamp01((now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    bar.style.transform = `scaleX(${e})`; count.textContent = String(Math.round(e * 100)).padStart(3, '0');
    if (k < 1) requestAnimationFrame(step); else { L.classList.add('out'); setTimeout(() => L.remove(), 650); }
  })(t0);
})();
