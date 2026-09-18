// ---------- EXPERIENCE LOOK (demo, 6 Dec): Experience, two new looks beside the approved track ----------
//   ?expLook=current|a|b      Demo controls row "Experience look". Default current = the approved track, untouched.
// The words are the approved ones (content.js STORIES: title, text, chips, and the short gate name); this file adds
// no word. It adds a small picture of what was built to each story and two ways to walk through the five stories:
//   1 STORY SCENES   five pictures as SVG text, no words in them: six portals and a tracker, the nine-stage pipeline
//                    with its switches, a ticket with every fault marked, the board, the 18 modules in one service
//   2 SHARED         what is added to the page (tag, screen, veil, slots, monitor), which layout runs, the still list
//   3 LOOK A "Deck"  deck: the section holds the screen; the sheets wait as a pile, the top one is read while the
//                    scroll builds its picture, then it shrinks into its slot (done, ticked) and the next comes forward
//                    pile: phones and touch; each sheet stays where it stops and the next slides up over it
//   4 LOOK B "Monitor" mon: nothing is held; one screen stays beside the text, the stories scroll past at the page's
//                    own speed and the scroll runs each system on the screen; strip: phones, the screen stays on top
// Styles: experience.css, same parts. Hooks in app.js are marked EXPERIENCE LOOK (state, setup, measure, frame, the
// Demo controls row). Expects clamp01, lerp, smooth (scene.js), STORIES (content.js); reads `state` (app.js) only inside functions.
const expLook = (() => {
  const STEP = 0.86;  // A deck: screens of scrolling for each story (5 stories + the rests = 5.6 screens, the length of the approved track)
  const HOLD = 0.7;   // A deck: the part of a story's stretch in which its sheet rests in front; the rest is the hand-over
  const PRE = 0.16;   // A deck: how far a picture is already built when its sheet arrives in front

  // ===== 1 STORY SCENES =====
  // Each picture is laid out in a 500 x 400 box. Two kinds of motion, both in experience.css:
  //   built by the scroll  class "b" + fade | pop | draw | grow | rise | mv | fly, with --s (where in 0..1 it starts) and --d (how long)
  //   alive while current  run (a dot riding a path), pu (pulse), bl (blink), hand (clock hand), scan: --at = second of the 6 s loop
  const st = (s, d, more = '') => ` style="--s:${s};--d:${d}${more}"`;
  const R = (x, y, w, h, r, cls, s, d = 0.1, more = '') => `<rect class="b ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${st(s, d, more)}/>`;
  const C = (x, y, r, cls, s, d = 0.08, more = '') => `<circle class="b ${cls}" cx="${x}" cy="${y}" r="${r}"${st(s, d, more)}/>`;
  const P = (d, cls, s, dur = 0.12, more = '') => `<path class="b ${cls}" pathLength="1" d="${d}"${st(s, dur, more)}/>`;
  const L = (d, s, dur = 0.12, cls = '') => P(d, 'ln draw ' + cls, s, dur);
  const run = (d, at, cls = '') => `<path class="run ${cls}" pathLength="100" d="${d}" style="--at:${at}"/>`;
  const tick = (x, y, k = 1) => `M${x - 6 * k} ${y}l${4 * k} ${4.5 * k} ${8.5 * k} ${-9.5 * k}`;
  const svg = (name, body) => `<svg class="xs xs-${name}" viewBox="0 0 500 400" focusable="false">${body}</svg>`;
  const f2 = (v) => +v.toFixed(3);

  // Bank statements: the clock starts the run, six portals are opened, a statement drops out of each into the tracker,
  // which ticks five and flags the one that failed (where and why)
  function sceneBank() {
    const xs = [58, 132.4, 206.8, 281.2, 355.6, 430];
    const tiles = xs.map((x, i) => `<g class="pu" style="--at:${f2(0.3 + i * 0.22)}">${i ? L(`M${x} 58V104`, f2(0.14 + i * 0.03), 0.06, 'dm') : L('M58 84V104', 0.12, 0.05, 'dm')}`
      + `<rect class="b ln bg pop" x="${x - 29}" y="104" width="58" height="52" rx="10"${st(f2(0.2 + i * 0.04), 0.1)}/>${L(`M${x - 29} 119H${x + 29}`, f2(0.26 + i * 0.04), 0.05, 'dm th')}`
      + R(x - 20, 127, 24, 6, 3, 'fl fade', f2(0.28 + i * 0.04)) + R(x - 20, 139, 38, 6, 3, 'fl fade', f2(0.3 + i * 0.04)) + '</g>').join('');
    const sheets = xs.map((x, i) => `<g class="b mv"${st(f2(0.5 + i * 0.045), 0.2, ';--y:122px')}><g class="b fade"${st(f2(0.44 + i * 0.045), 0.05)}><rect class="sd" x="${x - 10}" y="141" width="20" height="26" rx="3.5"/><path class="ln th" style="stroke:var(--xs-cut)" d="M${x - 5} 150h10M${x - 5} 157h7"/></g></g>`).join('');
    const marks = xs.map((x, i) => (i === 3
      ? `<g class="b pop bl"${st(0.9, 0.08, ';--at:4.4')}><circle class="am" cx="${x}" cy="334" r="9"/><path class="ln th" style="stroke:var(--xs-on-live)" d="M${x} 329v6M${x} 338.6v.1"/></g>` + R(x - 16, 349, 32, 5, 2.5, 'aml grow', 0.94, 0.05)
      : P(tick(x, 334), 'ln okl draw', f2(0.74 + i * 0.04), 0.07))).join('');
    return svg('bank', `${L('M58 34a28 28 0 1 0 .01 0z', 0, 0.12)}<g class="hand"><circle cx="58" cy="62" r="22" fill="none"/>${L('M58 62V43', 0.06, 0.05)}</g>${L('M58 62H70', 0.08, 0.04)}${C(58, 62, 4, 'am pop', 0.1)}
      ${L('M86 62H430', 0.1, 0.2, 'dm')}${tiles}
      ${L('M40 232H460a16 16 0 0 1 16 16V350a16 16 0 0 1 -16 16H40a16 16 0 0 1 -16 -16V248a16 16 0 0 1 16 -16z', 0.38, 0.22, 'dm')}${R(40, 246, 64, 6, 3, 'fl fade', 0.5)}
      ${xs.map((x, i) => R(x - 16, 300, 32, 5, 2.5, 'fl fade', f2(0.56 + i * 0.03))).join('')}${sheets}${marks}
      ${run('M86 62H430', 0, 'q')}`);
  }

  // Credentials: the approval mail goes in, the job passes nine stages, three of them behind a switch that is off
  // until the job gets there, and the live key leaves in a mail
  function sceneCreds() {
    const PATH = 'M84 78H410Q440 78 440 108V160Q440 190 410 190H120Q90 190 90 220V272Q90 302 120 302H330';
    const nodes = [[140, 78, 0.115], [206, 78, 0.156], [272, 78, 0.198], [338, 78, 0.239], [404, 78, 0.28], [380, 190, 0.394], [300, 190, 0.444], [220, 190, 0.494], [140, 190, 0.545]];
    const sw = { 2: 40, 6: 228, 8: 228 }; // the stages behind a switch, and where the switch sits
    const dots = nodes.map(([x, y, at], i) => `<circle class="b ln bg pop" cx="${x}" cy="${y}" r="12"${st(f2(at - 0.03), 0.05)}/>` + C(x, y, 6, 'am pop', f2(at + 0.01), 0.05)
      + (sw[i] ? L(`M${x} ${y + (sw[i] < y ? -12 : 12)}V${sw[i] + (sw[i] < y ? 8 : -8)}`, f2(at - 0.04), 0.04, 'dm th') + R(x - 15, sw[i] - 8, 30, 16, 8, 'fl fade', f2(at - 0.06), 0.05) + R(x - 15, sw[i] - 8, 30, 16, 8, 'am fade', f2(at), 0.04)
        + `<g class="b fade"${st(f2(at - 0.06), 0.05)}><circle class="b sd mv" cx="${x - 7}" cy="${sw[i]}" r="5.5"${st(f2(at), 0.04, ';--x:14px')}/></g>` : '')).join('');
    return svg('creds', `<g class="b pop"${st(0, 0.08)}><rect class="ln bg" x="36" y="60" width="48" height="36" rx="7"/><path class="ln th" d="M39 64l21 16 21-16"/></g>
      ${L(PATH, 0.08, 0.7, 'dm')}${dots}
      <g class="b pop pu"${st(0.78, 0.08, ';--at:4')}><rect class="ln bg" x="330" y="266" width="84" height="64" rx="10"/><path class="ln th dm" d="M334 271l38 27 38-27"/></g>
      <g class="b pop"${st(0.84, 0.07)}><circle class="ln lv th" cx="356" cy="312" r="7"/><path class="ln lv th" d="M363 312h26M380 312v6M387 312v5"/></g>
      ${C(414, 266, 11, 'okf pop', 0.92, 0.06)}<path class="b ln th draw" style="stroke:var(--xs-cut);--s:.95;--d:.05" pathLength="1" d="${tick(413, 266, 0.8)}"/>
      ${run(PATH, 0, 's')}`);
  }

  // Support replies: the ticket is read from top to bottom and every fault in it is marked, not only the first; rules
  // decide, a model rewrites the wording, a guard checks it; one reply answers them all and carries the corrected request
  function sceneReply() {
    const ws = [120, 96, 136, 84, 128, 104, 70], bad = { 1: 0.2, 3: 0.3, 4: 0.36 };
    const lines = ws.map((w, i) => R(44, 102 + i * 26, w, 8, 4, 'fl grow', f2(0.04 + i * 0.02), 0.06)
      + (bad[i] ? `<rect class="b ln lv th draw" pathLength="1" x="37" y="${95 + i * 26}" width="${w + 14}" height="22" rx="8"${st(bad[i], 0.08)}/>` + C(190, 106 + i * 26, 4.5, 'am pop', bad[i] + 0.05, 0.05) : '')).join('');
    const rows = [112, 96, 120].map((w, i) => P(tick(323, 158 + i * 28, 0.85), 'ln okl draw', f2(0.78 + i * 0.04), 0.06) + R(338, 154 + i * 28, w, 8, 4, 'fl grow', f2(0.74 + i * 0.04), 0.06)).join('');
    const gate = (y, s, inner) => `<g class="pu" style="--at:${f2(2.5 + (y - 92) / 160)}"><circle class="b ln bg pop" cx="252" cy="${y}" r="21"${st(s, 0.07)}/><g class="b fade"${st(s + 0.04, 0.05)}>${inner}</g></g>`;
    return svg('reply', `${L('M42 52H190a14 14 0 0 1 14 14V278a14 14 0 0 1 -14 14H42a14 14 0 0 1 -14 -14V66a14 14 0 0 1 14 -14z', 0, 0.14)}${R(44, 68, 58, 8, 4, 'sd fade', 0.02, 0.06)}${L('M28 88H204', 0.03, 0.06, 'dm th')}${lines}
      <g class="b fade"${st(0.12, 0.03)}><g class="b" style="--s:.44;--d:.04;opacity:calc(1 - var(--e))"><path class="b ln okl mv" d="M34 98H198"${st(0.14, 0.3, ';--y:182px')}/></g></g><path class="ln okl scan" style="opacity:0;--y:182px" d="M34 98H198"/>
      ${L('M204 92H231', 0.44, 0.04)}${gate(92, 0.46, '<path class="ln th" d="M243 86h9M243 92h13M243 98h7"/><path class="ln th okl" d="M256 84l2.5 2.5 4.5-5"/>')}
      ${L('M252 113V151', 0.52, 0.04)}${gate(172, 0.54, '<path class="am" d="M252 159l3.4 9.6 9.6 3.4-9.6 3.4-3.4 9.6-3.4-9.6-9.6-3.4 9.6-3.4z"/>')}
      ${L('M252 193V231', 0.6, 0.04)}${gate(252, 0.62, '<path class="ln th okl" d="M252 240l11 4v8c0 7-5 11-11 13-6-2-11-6-11-13v-8z"/><path class="ln th okl" d="M247 252l4 4 6-7"/>')}
      ${L('M273 252H300', 0.68, 0.04)}${L('M314 110H458a14 14 0 0 1 14 14V336a14 14 0 0 1 -14 14H314a14 14 0 0 1 -14 -14V124a14 14 0 0 1 14 -14z', 0.66, 0.14)}${R(316, 126, 52, 8, 4, 'sd fade', 0.72, 0.05)}${rows}
      ${R(314, 244, 144, 90, 10, 'bk fade', 0.84, 0.06)}${R(326, 258, 82, 7, 3.5, 'sd grow', 0.88, 0.05)}${R(326, 274, 112, 7, 3.5, 'sd grow', 0.9, 0.05)}${R(326, 290, 60, 7, 3.5, 'sd grow', 0.92, 0.05)}${R(392, 290, 44, 7, 3.5, 'aml grow', 0.95, 0.05)}${R(326, 310, 90, 7, 3.5, 'sd grow', 0.94, 0.05)}
      ${run('M204 92H231', 2.4, 'q sm')}${run('M252 113V231', 2.8, 'q sm')}${run('M273 252H300', 3.6, 'q sm')}`);
  }

  // Dashboards: one board over both pipelines: live monitoring, a timeline of one request, right-or-wrong marks on the
  // sent replies, and the queue of what needs a person
  function sceneBoard() {
    const pipe = (y, s, to) => L(`M100 ${y}H318`, s, 0.08, 'dm') + [0, 1, 2, 3, 4, 5].map((i) => C(100 + i * 43.6, y, 5, 'ik pop', f2(s + 0.02 + i * 0.015), 0.05)).join('') + L(`M100 ${y}H${to}`, s + 0.1, 0.14, 'lv');
    const events = [118, 160, 214, 250, 312, 368, 430].map((x, i) => C(x, 198, 5.5, (i === 4 ? 'am' : 'ik') + ' pop', f2(0.5 + i * 0.025), 0.05)).join('');
    const rows = [150, 126, 160, 138].map((w, i) => { const y = 240 + i * 28; return R(100, y - 4, w, 8, 4, 'fl grow', f2(0.62 + i * 0.03), 0.06) + (i === 2 ? P(`M285 ${y - 5}l10 10M295 ${y - 5}l-10 10`, 'ln lv draw', 0.84, 0.06) : P(tick(290, y, 0.9), 'ln okl draw', f2(0.74 + i * 0.04), 0.06)); }).join('');
    const queue = [0, 1].map((i) => { const y = 238 + i * 50; return `<g class="b rise"${st(f2(0.78 + i * 0.07), 0.08)}><rect class="bg" x="340" y="${y}" width="112" height="40" rx="9"/><circle class="sd" cx="357" cy="${y + 14}" r="5"/><path class="sd" d="M347 ${y + 31}a10 9 0 0 1 20 0z"/><rect class="fl" x="376" y="${y + 11}" width="58" height="7" rx="3.5"/><rect class="fl" x="376" y="${y + 23}" width="38" height="6" rx="3"/></g>`; }).join('');
    return svg('board', `${L('M40 36H460a18 18 0 0 1 18 18V346a18 18 0 0 1 -18 18H40a18 18 0 0 1 -18 -18V54a18 18 0 0 1 18 -18z', 0, 0.16)}${L('M22 70H478', 0.06, 0.08, 'dm th')}${C(42, 53, 4, 'ik pop', 0.08)}${C(56, 53, 4, 'fl pop', 0.1)}${C(70, 53, 4, 'fl pop', 0.12)}
      ${L('M82 70V364', 0.1, 0.08, 'dm th')}${[0, 1, 2, 3].map((i) => R(40, 88 + i * 34, 26, 22, 6, (i === 1 ? 'am' : 'fl') + ' pop', f2(0.12 + i * 0.02), 0.06)).join('')}
      ${R(100, 84, 46, 7, 3.5, 'sd fade', 0.2, 0.05)}${pipe(110, 0.2, 274)}${pipe(142, 0.26, 187)}
      ${R(336, 84, 126, 72, 10, 'fl fade', 0.3, 0.06)}${L('M346 138l14-10 12 6 14-20 12 10 14-16 12 8 14-12', 0.34, 0.2, 'okl')}
      ${R(100, 174, 58, 7, 3.5, 'sd fade', 0.44, 0.05)}${L('M100 198H462', 0.44, 0.1, 'dm')}${events}${rows}
      ${R(330, 222, 132, 124, 12, 'fl fade', 0.66, 0.06)}${queue}<g class="bl" style="--at:4.2">${C(456, 226, 7, 'am pop', 0.94, 0.05)}</g>
      ${run('M100 110H318', 0, 'q sm')}${run('M100 142H318', 0.9, 'q sm')}${run('M100 198H462', 1.8, 'q sm')}`);
  }

  // ELOKA: one service (the frame) and its 18 modules, which come in and lock into place; a partner's journey then
  // runs through eight of them, the eight things the text names; privacy is on the frame itself
  function sceneEloka() {
    let mods = '';
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const i = r * 6 + c, x = f2(58 + c * 65.6), y = 62 + r * 98, on = i < 6 || i === 11 || i === 10;
      mods += `<g${on ? ` class="pu" style="--at:${f2(0.25 + [0, 1, 2, 3, 4, 5, , , , , 7, 6][i] * 0.42)}"` : ''}>` + R(x, y, 56, 80, 12, 'bk fly', f2(0.12 + i * 0.03), 0.22, `;--x:${Math.round((c - 2.5) * 46)}px;--y:${(r - 1) * 70 + (c % 2 ? 26 : -26)}px;--r:${c % 2 ? 16 : -16}deg`) + R(x + 10, y + 12, 22, 5, 2.5, 'ik fade', f2(0.36 + i * 0.03), 0.05) + '</g>';
    }
    const stops = [[86, 102], [151.6, 102], [217.2, 102], [282.8, 102], [348.4, 102], [414, 102], [414, 200], [348.4, 200]];
    return svg('eloka', `${L('M60 40H440a24 24 0 0 1 24 24V336a24 24 0 0 1 -24 24H60a24 24 0 0 1 -24 -24V64a24 24 0 0 1 24 -24z', 0, 0.2)}${mods}
      ${L('M86 102H414V200H348.4', 0.7, 0.2, 'lv')}${stops.map(([x, y], i) => C(x, y, 7, 'am pop', f2(0.72 + i * 0.026), 0.05)).join('')}
      <g class="b pop"${st(0.92, 0.07)}><circle class="bg" cx="452" cy="52" r="19"/><path class="ln th okl" d="M452 40l11 4v8c0 7-5 11-11 13-6-2-11-6-11-13v-8z"/><path class="ln th okl" d="M447 52l4 4 6-7"/></g>
      ${run('M86 102H414V200H348.4', 0, 's sm')}`);
  }
  const SCENES = [sceneBank, sceneCreds, sceneReply, sceneBoard, sceneEloka]; // in the order of STORIES in content.js

  // ===== 2 SHARED =====
  let sec = null, sticky = null, box = null, side = null, view = null, bar = null, barItems = [], barLine = null, slots = [], parts = [];
  let fitReport = null; // deck: for each sheet, what its words need and what they have (for the measuring tool)
  let ok = false, look = 'current', mode = '', H = 1, lead = 0, tail = 0, n = 0, cur = -2, stickTop = 0, lastBar = '';
  const two = (v) => String(v).padStart(2, '0');
  const on = () => ok && look !== 'current';

  // once: each story gets its tag, its screen and a veil (appended, so the story's own children keep their places);
  // the section gets the slots of A and the monitor of B. In the approved look none of it shows.
  function setup() {
    try {
      sec = document.getElementById('experience'); sticky = sec.querySelector('.exp-sticky'); box = document.getElementById('stories');
      n = STORIES.length;
      parts = Array.from(box.querySelectorAll('.story')).map((el, i) => {
        el.insertAdjacentHTML('beforeend', `<span class="xp-tag" aria-hidden="true"><b>${two(i + 1)}</b><i></i><span>${STORIES[i].gate}</span></span><div class="xp-screen" aria-hidden="true">${SCENES[i] ? SCENES[i]() : ''}</div><i class="xp-veil" aria-hidden="true"></i>`);
        return { el, screen: el.querySelector('.xp-screen'), veil: el.querySelector('.xp-veil'), k: -1, live: false, tf: '', op: '', dim: -1, z: '', out: false, sy: '', h: 1, top: 0, slot: null };
      });
      sticky.insertAdjacentHTML('beforeend', `<ol class="xp-slots" aria-hidden="true">${STORIES.map((s, i) => `<li><b>${two(i + 1)}</b><span>${s.gate}</span><svg viewBox="0 0 16 16"><path d="M2.8 8.6 6.3 12 13.2 4.6"/></svg></li>`).join('')}</ol>
        <div class="xp-side" aria-hidden="true"><div class="xp-mon"><div class="xp-view"></div><ol class="xp-bar">${STORIES.map((s, i) => `<li><b>${two(i + 1)}</b> <span>${s.gate}</span></li>`).join('')}<i></i></ol></div></div>`);
      slots = Array.from(sticky.querySelectorAll('.xp-slots li')).map((el) => ({ el, done: -1, cls: '', u: -1 }));
      side = sticky.querySelector('.xp-side'); view = side.querySelector('.xp-view'); bar = side.querySelector('.xp-bar');
      barItems = Array.from(bar.querySelectorAll('li')); barLine = bar.querySelector('i');
      ok = true;
    } catch (e) { ok = false; console.warn('experience look: setup failed, the approved look stays', e); }
  }

  // one story's picture: k = how far it is built (0..1), live = its loop runs
  function put(c, k, live) {
    k = Math.round(k * 400) / 400;
    if (k !== c.k) { c.k = k; c.screen.style.setProperty('--k', k); }
    if (live !== c.live) { c.live = live; c.screen.classList.toggle('xp-live', live); }
  }
  function setTf(c, tf, op, dim, z) {
    if (tf !== c.tf) { c.tf = tf; c.el.style.transform = tf; }
    if (op !== c.op) { c.op = op; c.el.style.opacity = op; } // a sheet that is not shown stays in the page for screen readers and find-in-page, as the stories of the approved track do
    dim = Math.round(dim * 100) / 100;
    if (dim !== c.dim) { c.dim = dim; c.veil.style.opacity = dim; }
    if (z !== c.z) { c.z = z; c.el.style.zIndex = z; }
  }

  // which layout runs, and everything a frame may have set is put back. Called by app.js's measure() (load, resize,
  // Demo controls) and by refresh().
  function measure() {
    if (!ok) return;
    look = ['a', 'b'].includes(state.expLook) ? state.expLook : 'current';
    const rm = state.motion === 'reduced', pinned = document.body.classList.contains('pinned'), wide = matchMedia('(min-width: 901px)').matches;
    H = innerHeight;
    sec.style.height = ''; sec.classList.remove('xp-nofit'); cur = -2; lastBar = '';
    box.style.removeProperty('--peek'); sticky.style.removeProperty('--side-h');
    for (const c of parts) {
      c.el.style.transform = ''; c.el.style.opacity = ''; c.el.style.visibility = ''; c.el.style.zIndex = ''; c.el.style.removeProperty('--xp-top'); c.veil.style.opacity = '';
      c.el.classList.remove('xp-on', 'xp-out'); c.tf = c.op = c.z = ''; c.dim = -1; c.out = false;
      if (c.screen.parentElement !== c.el) c.el.insertBefore(c.screen, c.veil); // back from B's monitor
      c.screen.style.transform = ''; c.sy = '';
    }
    for (const s of slots) { s.el.style.removeProperty('--done'); s.el.style.removeProperty('--u'); s.el.className = ''; s.done = -1; s.cls = ''; s.u = -1; }
    if (look === 'current') { delete sec.dataset.look; delete sec.dataset.xp; mode = ''; for (const c of parts) put(c, 1, false); return; }
    sec.dataset.look = look;
    mode = rm ? 'list' : look === 'a' ? (pinned ? 'deck' : 'pile') : (wide ? 'mon' : 'strip');
    sec.dataset.xp = mode;
    if (mode === 'deck') {
      lookA.peek = Math.round(Math.max(20, Math.min(30, H * 0.034))); box.style.setProperty('--peek', lookA.peek + 'px'); // how much of a waiting sheet shows above the one in front
      // every sheet's words must fit inside it; on a window too short for that the still list is shown instead
      fitReport = parts.map((c) => { const cs = getComputedStyle(c.el); return [c.el.querySelector('h3').offsetHeight + c.el.querySelector('.story-panel').offsetHeight, Math.floor(c.el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom))]; }); // [what the words need, what the sheet has]
      if (fitReport.some(([need, room]) => need > room + 1)) { mode = 'list'; sec.dataset.xp = mode; sec.classList.add('xp-nofit'); }
    }
    if (mode === 'list') { for (const c of parts) put(c, 1, false); return; }
    if (mode === 'deck') lookA.measure();
    else if (mode === 'pile') lookA.measurePile();
    else lookB.measure();
  }

  // once a frame, from app.js. Returns true when a new look runs the section (app.js then leaves its track alone).
  function frame() {
    if (!on()) return false;
    if (mode === 'deck') lookA.frame();
    else if (mode === 'pile') lookA.framePile();
    else if (mode === 'mon' || mode === 'strip') lookB.frame();
    return true;
  }

  // ===== 3 LOOK A: "Deck" =====
  // deck: f runs 0..n over the section. Story i rests in front while u (the part of its stretch) is under HOLD, and its
  // picture is built by u; from HOLD to 1 it shrinks into slot i (its veil turns to the slot's colour, the slot fills
  // and is ticked) while the pile behind steps forward. The last sheet stays; its slot is ticked as the section lets go.
  const lookA = {
    measure() {
      lead = H * 0.1; tail = H * 0.22;
      sec.style.height = Math.round(H + lead + n * STEP * H + tail) + 'px';
      const b = parts[0].el.getBoundingClientRect();
      parts.forEach((c, i) => { const s = slots[i].el.getBoundingClientRect(); c.slot = { x: s.left + s.width / 2 - (b.left + b.width / 2), y: s.top - b.top, sx: s.width / b.width, sy: s.height / b.height }; });
    },
    frame() {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -H || r.top > 2 * H) return;
      const span = r.height - H, p = clamp01((-r.top - lead) / Math.max(1, span - lead - tail)), enter = clamp01((H - r.top) / H);
      const f = Math.min(n - 1e-4, p * n), i = Math.floor(f), u = f - i;
      const F = i < n - 1 ? i + smooth(HOLD, 1, u) : i, fan = smooth(0.35, 1, enter), end = smooth(0.2, 0.8, clamp01((-r.top - (span - tail)) / Math.max(1, tail)));
      for (let j = 0; j < n; j++) {
        const c = parts[j], d = j - F, s = slots[j];
        let done = j < i ? 1 : 0;
        if (d <= -1) setTf(c, c.tf, '0', 0, '1');
        else if (d < 0) {
          const e = -d, g = c.slot, ex = smooth(0, 1, e), ey = 1 - (1 - e) * (1 - e);
          setTf(c, `translate3d(${(g.x * ex).toFixed(1)}px, ${(g.y * ey).toFixed(1)}px, 0) rotate(${(-5 * Math.sin(Math.PI * e)).toFixed(2)}deg) scale(${lerp(1, g.sx, ex).toFixed(4)}, ${lerp(1, g.sy, ex).toFixed(4)})`, (1 - smooth(0.86, 1, e)).toFixed(2), smooth(0.72, 0.95, e), '20'); // it stays a small copy of itself until it is nearly in its slot
          done = smooth(0.82, 1, e);
        } else {
          setTf(c, `translate3d(0, ${(-this.peek * d * fan).toFixed(1)}px, 0) scale(${(1 - 0.06 * d).toFixed(4)})`, d > 2.6 ? '0' : d > 1.6 ? (2.6 - d).toFixed(2) : '1', Math.min(0.8, d * 0.36), String(10 - j));
        }
        if ((d < 0) !== c.out) { c.out = d < 0; c.el.classList.toggle('xp-out', c.out); }
        if (j === n - 1) done = end;
        done = Math.round(done * 50) / 50;
        if (done !== s.done) { s.done = done; s.el.style.setProperty('--done', done); }
        const cls = done > 0.5 ? 'done' : j === Math.round(F) ? 'cur' : '';
        if (cls !== s.cls) { s.cls = cls; s.el.className = cls; }
        const prog = j === i ? Math.round(clamp01(i === n - 1 ? u / 0.9 : u / HOLD) * 100) / 100 : 0; // the line along the current slot's foot
        if (prog !== s.u) { s.u = prog; s.el.style.setProperty('--u', prog); }
        // the picture: built while its sheet is in front (the first one starts as the section comes up the screen)
        // (the first one starts as the section comes up the screen, the others as their sheet comes forward, so a screen is never empty in front)
        put(c, j < i ? 1 : j > i + 1 ? 0 : j === i + 1 ? smooth(HOLD, 1, u) * PRE : Math.max(clamp01((u - 0.03) / 0.5), j ? PRE : smooth(0.5, 1, enter) * 0.3), j === i && u >= 0.53 && (u < HOLD + 0.06 || i === n - 1));
      }
    },
    // pile: a sheet taller than the screen sticks a little higher, so its last line can be read before the next covers it
    measurePile() {
      const base = Math.min(84, Math.max(56, H * 0.09));
      parts.forEach((c, i) => { c.h = c.el.offsetHeight; c.top = Math.min(base + i * 9, H - c.h - 14); c.el.style.setProperty('--xp-top', c.top + 'px'); });
    },
    framePile() {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -H || r.top > 2 * H) return;
      const tops = parts.map((c) => c.el.getBoundingClientRect().top);
      for (let j = 0; j < n; j++) {
        const c = parts[j], cover = j < n - 1 ? clamp01((c.top + c.h - tops[j + 1]) / (c.h * 0.9)) : 0, sc = 1 - 0.05 * smooth(0, 1, cover);
        setTf(c, sc < 0.9995 ? `scale(${sc.toFixed(4)})` : '', '1', cover * 0.55, '');
        const k = clamp01((H * 0.96 - tops[j]) / (H * 0.5));
        put(c, k, k >= 1 && cover < 0.3 && tops[j] + c.h > H * 0.3);
      }
    },
  };

  // ===== 4 LOOK B: "Monitor" =====
  // Nothing is held. F (0..n-1) says which story is at the reading line: it steps from i to i+1 while the line between
  // two stories crosses that line. The screens in the monitor slide by F; a story's picture is built while its first
  // lines come up to the reading line; the amber mark on the bar of names follows F. One frame(), three layouts
  // (experience.css part 4):
  //   mon           the monitor stays beside the text: 901 px and wider, and (picked in measure() below) any window lying on its side from 620 px
  //   strip         phones: the monitor stays on top; its bar writes out the current name only, and the scroll closes
  //                 one name and opens the next
  //   strip + list  tablets held upright (680 px and wider): the five names are a list beside the screen, the mark runs down it
  const lookB = {
    measure() {
      // B's own pick of the layout: beside the text also in a window lying on its side from 620 px (a phone held sideways, a small browser window)
      if (mode === 'strip' && matchMedia('(min-width: 620px) and (orientation: landscape)').matches) { mode = 'mon'; sec.dataset.xp = mode; }
      for (const c of parts) view.appendChild(c.screen); // the five screens live in the monitor
      const names = this.names || (this.names = barItems.map((li) => li.querySelector('span')));
      this.mon = side.querySelector('.xp-mon');
      barItems.forEach((li) => { li.className = ''; });
      names.forEach((s) => { s.style.removeProperty('--w'); s.style.removeProperty('--nw'); });
      bar.classList.remove('xp-tight'); this.mon.classList.remove('xp-run'); this.run = false;
      this.list = getComputedStyle(bar).flexDirection === 'column'; // the names are a list beside the screen
      this.tight = !this.list && bar.scrollWidth > bar.clientWidth + 1; // no room for five names in a row
      if (this.tight) names.forEach((s) => { s.style.setProperty('--nw', (s.offsetWidth + 1) + 'px'); s.style.setProperty('--w', 0); }); // each name's own width: the scroll opens it to that
      bar.classList.toggle('xp-tight', this.tight);
      this.open = names.map(() => -1);
      this.box = this.boxes();
      // the strip steps down below the header while the header shows (frame() does it, by exactly as much as is needed)
      const head = document.querySelector('.top');
      this.head = mode === 'strip' && head ? Math.round(head.getBoundingClientRect().height) : 0; this.drop = 0; this.t = 0;
      side.style.removeProperty('--xp-drop');
      // line: the reading line, where a story takes over the monitor; w: half the length of a hand-over; k0..k1: the
      // stretch in which a picture is built (its story's top at k0: nothing yet; at k1: complete, and it runs).
      // k1 is where a story's first lines are when a reader stops to read it, so a story being read has its whole picture
      if (mode === 'mon') { sticky.style.setProperty('--side-h', side.offsetHeight + 'px'); this.line = H * 0.5; this.w = H * 0.16; this.k0 = H * 0.62; this.k1 = H * 0.24; }
      else { stickTop = side.offsetHeight; this.line = stickTop + (H - stickTop) * 0.42; this.w = H * 0.12; this.k0 = this.line + H * 0.12; this.k1 = stickTop + (H - stickTop) * 0.12; }
    },
    // where each name is on the bar: [start, length] along the bar (across it, or down the list)
    boxes() { return barItems.map((li) => (this.list ? [li.offsetTop, li.offsetHeight] : [li.offsetLeft, li.offsetWidth])); },
    frame() {
      const r = sec.getBoundingClientRect();
      if (r.bottom < -H || r.top > 2 * H) return;
      const Y = this.line, W = this.w, tops = parts.map((c) => c.el.getBoundingClientRect().top), sideTop = side.getBoundingClientRect().top;
      let F = 0;
      for (let j = 1; j < n; j++) F += smooth(Y + W, Y - W, tops[j]);
      const a = Math.round(F), pre = mode === 'mon' ? smooth(H * 0.95, H * 0.5, sideTop) * 0.42 : 0.34; // the first picture is part-built when the monitor comes up the screen
      if (a !== cur) {
        cur = a;
        parts.forEach((c, j) => c.el.classList.toggle('xp-on', j === a));
        barItems.forEach((li, j) => { li.className = j === a ? 'cur' : j < a ? 'past' : ''; });
      }
      // the tight bar: a name is open while its story is at the line; over the first half of a hand-over the old name
      // closes, over the second half the new one opens (the only layout read after a write, and only during a hand-over)
      if (this.tight) {
        let moved = false;
        for (let j = 0; j < n; j++) {
          const w = Math.round(smooth(0.5, 0.1, Math.abs(F - j)) * 40) / 40;
          if (w !== this.open[j]) { this.open[j] = w; this.names[j].style.setProperty('--w', w); moved = true; }
        }
        if (moved) this.box = this.boxes();
      }
      let run = false;
      for (let j = 0; j < n; j++) {
        const c = parts[j], sy = ((j - F) * 102).toFixed(2);
        if (sy !== c.sy) { c.sy = sy; c.screen.style.transform = `translate3d(0, ${sy}%, 0)`; }
        const k = Math.abs(j - F) > 1.2 ? (j < F ? 1 : 0) : Math.max(j ? 0 : pre, clamp01((this.k0 - tops[j]) / (this.k0 - this.k1)));
        const live = j === a && k >= 1;
        put(c, k, live);
        if (live) run = true;
      }
      if (run !== this.run) { this.run = run; this.mon.classList.toggle('xp-run', run); } // the light in the screen's corner: the system runs
      // the amber mark: its front edge leaves first and its back edge follows, so it stretches between two names
      const i0 = Math.min(n - 2, Math.floor(F)), q = F - i0, b = this.box;
      const l = lerp(b[i0][0], b[i0 + 1][0], smooth(0.3, 1, q)), rt = lerp(b[i0][0] + b[i0][1], b[i0 + 1][0] + b[i0 + 1][1], smooth(0, 0.7, q));
      const key = l.toFixed(1) + ' ' + rt.toFixed(1);
      if (key !== lastBar) { lastBar = key; barLine.style.transform = this.list ? `translate3d(0, ${l.toFixed(1)}px, 0) scaleY(${((rt - l) / 100).toFixed(4)})` : `translate3d(${l.toFixed(1)}px, 0, 0) scaleX(${((rt - l) / 100).toFixed(4)})`; }
      // strip: while the header shows (any scroll up) the strip steps down, only as far as it must to stay clear of it
      if (this.head) {
        const now = performance.now(), dt = Math.min(0.05, (now - (this.t || now)) / 1000); this.t = now;
        const want = document.body.classList.contains('header-away') ? 0 : Math.max(0, Math.min(this.head, this.head - (sideTop - this.drop)));
        let d = this.drop + (want - this.drop) * (1 - Math.exp(-dt * 13));
        if (Math.abs(want - d) < 0.4) d = want;
        if (d !== this.drop) { this.drop = d; side.style.setProperty('--xp-drop', d.toFixed(1) + 'px'); }
      }
    },
  };
  window.__expB = lookB; // for the picture and measuring tools (design/shots/tools/experience-b.mjs)

  // Demo controls changed the look, the motion setting or the 3D tier
  function refresh() { measure(); storyIdx = -1; }
  return { setup, measure, frame, refresh, get mode() { return mode; }, get fit() { return fitReport; } };
})();

window.__exp = expLook; // EXPERIENCE LOOK: for the picture and measuring tools
