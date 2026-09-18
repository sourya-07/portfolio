// ---------- AREAS LOOK (demo, 6 Dec): "What I do", two new looks beside the approved one ----------
//   ?areasLook=current|a|b      Demo controls row "What I do look". Default current = the approved cards, untouched.
// The approved mechanism stays: the section holds the screen, the five cards pass from right to left as the page
// scrolls down, the pill on the heading's line follows them (app.js, the `areas` module, still owns all of that).
// This file only adds to it, in four parts that port one by one:
//   1 AREA SCENES   five small line drawings, one per area, as SVG text (no words in them, so no new claims)
//   2 AREAS SHARED  what is added to each card (number, drawing, technology marks) and how a drawing is built by the scroll
//   3 AREAS A       "Windows": a flat row of dark windows; the one in focus is full size, the others step back and dim
//   4 AREAS B       "Arc": paper cards on a drum that turns with the scroll; the one in front faces the visitor
// Styles: areas.css, same four parts. The words on the cards are still written by build.mjs from content.js.
// Expects TECH (tech.js), clamp01 and smooth (scene.js) in scope; reads `state` (app.js) only inside functions.
const areasLook = (() => {
  const STEP = 0.66;  // screens of scrolling for each card: 4 steps + the rests = about 4 screens, as approved
  const TURN = 38;    // B: degrees between two cards on the drum

  // ===== 1 AREA SCENES =====
  // Each drawing is laid out in a 440 x 380 box and shown through a slightly tighter window (the viewBox).
  // Every piece must be complete when the drawing is (k = 1): --s + --d is never more than 1. Two kinds of motion, both in areas.css:
  //   built by the scroll  class "b" + fade | pop | draw | fly | grow, with --s (where in 0..1 it starts) and --d (how long)
  //   alive while current  class run (a dot riding a path), pu (pulse), tk (a tick that pops), ty (a line being typed),
  //                        rg (a ring), each with --at = the second of the 6 s loop at which it happens
  const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const st = (s, d, more = '') => ` style="--s:${s};--d:${d}${more}"`;
  const line = (d, s, dur = 0.14, cls = '') => `<path class="ln b draw ${cls}" pathLength="1" d="${d}"${st(s, dur)}/>`;
  const blk = (x, y, w, h, r, cls, s, dur = 0.16, more = '') => `<rect class="b ${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${st(s, dur, more)}/>`;
  const dot = (x, y, r, cls, s, dur = 0.1, more = '') => `<circle class="b ${cls}" cx="${x}" cy="${y}" r="${r}"${st(s, dur, more)}/>`;
  const run = (d, at, cls = '') => `<path class="run ${cls}" pathLength="100" d="${d}" style="--at:${at}"/>`;
  const svg = (name, body) => `<svg class="vz vz-${name}" viewBox="12 16 416 348" focusable="false">${body}</svg>`;
  const CURSOR = 'M0 0v17l4.6-4.2 3 7 2.9-1.3-3-6.8h6.1z';

  // Frontend: the blocks of a page fly in and settle into a browser and a phone; a press in one shows up in the other
  function sceneFrontend() {
    const fly = (x, y, w, h, r, cls, s, fx, fy, fr, more = '') => blk(x, y, w, h, r, 'fly ' + cls, s, 0.3, `;--x:${fx}px;--y:${fy}px;--r:${fr}deg${more}`);
    return svg('fe', `<g transform="translate(0 -8)">
      ${line(rr(28, 50, 280, 228, 18), 0, 0.3)}${line('M28 82H308', 0.08, 0.16, 'dm')}
      ${dot(48, 66, 4, 'ik pop', 0.14)}${dot(62, 66, 4, 'fl pop', 0.16)}${dot(76, 66, 4, 'fl pop', 0.18)}
      ${fly(46, 98, 60, 12, 6, 'ik', 0.14, -70, -60, -18)}${fly(224, 98, 30, 12, 6, 'fl', 0.18, 50, -70, 14)}${fly(260, 98, 30, 12, 6, 'fl', 0.2, 90, -44, 22)}
      ${fly(46, 124, 146, 84, 12, 'fl', 0.22, -110, 30, -10)}
      ${fly(206, 128, 84, 12, 6, 'ik', 0.28, 80, -24, 12)}${fly(206, 150, 70, 8, 4, 'fl', 0.31, 100, 10, -8)}${fly(206, 166, 80, 8, 4, 'fl', 0.34, 90, 34, 10)}
      ${fly(206, 186, 62, 22, 11, 'lv pu', 0.4, 70, 70, -16, ';--at:.78')}
      ${fly(46, 222, 74, 40, 10, 'fl', 0.38, -80, 80, 12)}${fly(130, 222, 74, 40, 10, 'fl pu', 0.42, -10, 100, -10, ';--at:3.54')}${fly(214, 222, 76, 40, 10, 'fl', 0.46, 60, 100, 16)}
      <path class="ln sd b pop" d="${rr(296, 132, 116, 214, 22)}"${st(0.5, 0.2)}/>${blk(340, 143, 28, 6, 3, 'ik fade', 0.6, 0.1)}
      ${fly(308, 160, 92, 56, 10, 'fl', 0.58, 50, -30, 10)}${fly(308, 226, 66, 8, 4, 'ik', 0.6, 60, 0, -8)}${fly(308, 242, 92, 6, 3, 'fl', 0.62, 60, 10, 6)}${fly(308, 254, 74, 6, 3, 'fl', 0.64, 60, 20, -6)}
      ${fly(308, 270, 92, 28, 8, 'fl pu', 0.66, 50, 40, 8, ';--at:3.9')}${fly(308, 308, 92, 22, 11, 'lv pu', 0.7, 40, 60, -10, ';--at:1.15')}
      <rect class="rg" x="308" y="308" width="92" height="22" rx="11" style="--at:1.15"/>
      <g transform="translate(246 198)"><path class="cur b fade" d="${CURSOR}"${st(0.88, 0.1)}/></g>
    </g>`);
  }

  // Backend: a request goes through the lock and the service to the database and back; a job drops into the queue
  // for the worker; the tests tick
  function sceneBackend() {
    const tests = [232, 258, 284].map((y, i) => blk(66, y - 4, 66, 8, 4, 'fl fade', 0.8 + i * 0.04, 0.1)
      + `<path class="ln lvs b draw tk" pathLength="1" d="M42 ${y}l5 5 9-10"${st(0.84 + i * 0.04, 0.08, `;--at:${3 + i * 0.4}`)}/>`).join('');
    const cells = [194, 222, 250, 278].map((x, i) => blk(x, 222, 22, 24, 6, (i === 3 ? 'lv' : 'fl') + ' pop pu', 0.72 + i * 0.03, 0.1, `;--at:${1.9 + i * 0.1}`)).join('');
    return svg('be', `<g transform="translate(4 -7)">
      ${line(rr(28, 92, 64, 56, 12), 0, 0.2)}${blk(40, 104, 40, 7, 3.5, 'fl fade', 0.08)}${blk(40, 117, 28, 7, 3.5, 'fl fade', 0.1)}${blk(40, 131, 22, 9, 4.5, 'lv pop pu', 0.12, 0.1, ';--at:3.95')}
      ${line('M92 120H126', 0.14, 0.08)}${line('M150 96a24 24 0 1 0 .01 0z', 0.18, 0.18)}
      <g class="pu" style="--at:.5">${blk(141, 117, 18, 14, 3, 'ik pop', 0.3, 0.1)}${line('M144.5 117v-4.5a5.5 5.5 0 0 1 11 0v4.5', 0.32, 0.08, 'th')}</g>
      ${line('M174 120H206', 0.34, 0.08)}${line(rr(206, 88, 84, 64, 14), 0.38, 0.2)}
      ${blk(218, 101, 60, 15, 5, 'fl fade', 0.46)}${blk(218, 124, 60, 15, 5, 'fl fade', 0.48)}${dot(227, 108.5, 2.8, 'lv pop pu', 0.5, 0.1, ';--at:1.05')}${dot(227, 131.5, 2.8, 'ik pop', 0.52)}
      ${line('M290 120H340', 0.54, 0.08)}
      <g class="pu" style="--at:1.75">${line('M340 97a32 11 0 0 1 64 0a32 11 0 0 1 -64 0', 0.58, 0.14)}${line('M340 97v46a32 11 0 0 0 64 0v-46', 0.62, 0.16)}${line('M340 120a32 11 0 0 0 64 0', 0.7, 0.1, 'dm')}</g>
      ${line('M248 152V214', 0.56, 0.12)}${line(rr(186, 214, 124, 40, 12), 0.64, 0.18, 'dm')}${cells}
      ${line('M310 234H346', 0.84, 0.06)}${line('M370 212a22 22 0 1 0 .01 0z', 0.86, 0.12)}
      <g class="spin"><circle cx="370" cy="234" r="12" fill="none"/><path class="ln lvs b draw" pathLength="1" d="M370 222a12 12 0 0 1 12 12"${st(0.94, 0.06)}/></g>
      <path class="ln dm dash b fade" d="M212 148C178 170 122 172 96 206"${st(0.6, 0.12)}/>${line(rr(28, 206, 120, 104, 14), 0.64, 0.2, 'dm')}${tests}
      ${run('M92 120H340', 0)}${run('M248 152V214', 1.2, 'q')}${run('M310 234H346', 2.3, 'q')}${run('M340 120H92', 2.2, 'ink')}
    </g>`);
  }

  // AI and machine learning: a question picks its nearest documents, they are ranked again, the best two feed an
  // answer that carries its sources and is ticked as checked
  function sceneAI() {
    const far = [[52, 84], [96, 66], [150, 88], [190, 126], [36, 142], [192, 200], [34, 262], [88, 290], [150, 294], [190, 256], [176, 58]];
    const near = [[140, 150], [84, 128], [126, 232], [60, 206]], Q = [112, 188];
    const doc = ([x, y], cls, s, more = '') => blk(x - 5.5, y - 7, 11, 14, 3, cls, s, 0.1, more);
    const curves = ['M146 150C192 150 204 136 250 136', 'M90 128C150 112 196 166 250 166', 'M132 232C184 232 204 196 250 196', 'M66 206C124 256 196 226 250 226'];
    const bars = [70, 54, 40, 26].map((w, i) => blk(250, 128 + i * 30, w, 16, 8, (i < 2 ? 'lv' : 'fl') + ' grow pu', 0.64 + i * 0.03, 0.1, `;--at:${2.8 + i * 0.15}`)).join('');
    const text = [[128, 60, 'ik'], [146, 48, 'fl'], [164, 56, 'fl'], [182, 36, 'fl']].map(([y, w, c], i) => blk(352, y, w, 8, 4, c + ' grow ty', 0.86 + i * 0.02, 0.08, `;--at:${3.8 + i * 0.2}`)).join('');
    return svg('ai', `<g transform="translate(-13 0)">
      ${far.map((p, i) => doc(p, 'fl fade', (i * 0.021).toFixed(3))).join('')}${near.map((p, i) => doc(p, 'fl fade', (0.1 + i * 0.03).toFixed(2))).join('')}
      <circle class="ln lvs th dash b fade" cx="${Q[0]}" cy="${Q[1]}" r="70"${st(0.32, 0.12)}/><circle class="rg" cx="${Q[0]}" cy="${Q[1]}" r="46" style="--at:0"/>
      ${near.map(([x, y], i) => line(`M${Q[0]} ${Q[1]}L${x} ${y}`, 0.38 + i * 0.02, 0.1, 'lvs th')).join('')}
      ${near.map((p, i) => doc(p, 'lv pop pu', 0.48 + i * 0.02, ';--at:.9')).join('')}${dot(Q[0], Q[1], 7.5, 'lv pop', 0.28)}
      ${curves.map((d, i) => line(d, 0.54 + i * 0.02, 0.14, 'dm th')).join('')}${bars}
      ${line('M322 136C333 136 329 160 340 160', 0.76, 0.08, 'lvs th')}${line('M306 166C324 166 324 178 340 178', 0.78, 0.08, 'lvs th')}
      ${line(rr(340, 112, 84, 140, 14), 0.8, 0.16)}${text}
      ${blk(404, 144, 8, 11, 2.5, 'lv pop tk', 0.9, 0.06, ';--at:4.1')}${blk(392, 180, 8, 11, 2.5, 'lv pop tk', 0.92, 0.06, ';--at:4.5')}
      <path class="ln lvs th b fade" d="${rr(352, 214, 26, 24, 6)}"${st(0.92, 0.06)}/><path class="ln lvs th b fade" d="${rr(384, 214, 26, 24, 6)}"${st(0.94, 0.06)}/>
      <circle class="ln sd b pop" cx="420" cy="114" r="13"${st(0.94, 0.06)}/><path class="ln lvs b draw tk" pathLength="1" d="M414 114l4.5 4.5 8-9"${st(0.96, 0.04, ';--at:4.9')}/>
      ${near.map(([x, y], i) => run(`M${Q[0]} ${Q[1]}L${x} ${y}`, 0.2 + i * 0.05, 'q sm')).join('')}${curves.map((d, i) => run(d, 1 + i * 0.1, 'sm')).join('')}
      ${run('M322 136C333 136 329 160 340 160', 3.3, 'q sm')}${run('M306 166C324 166 324 178 340 178', 3.4, 'q sm')}
    </g>`);
  }

  // System design: the boxes and arrows of a blueprint: API, queue, three workers, cache, database, a small state
  // machine and the trail every step leaves
  function sceneSystem() {
    const cells = [0, 1, 2, 3, 4].map((i) => blk(184 + i * 28, 76, 22, 24, 6, (i === 2 ? 'lv' : 'fl') + ' pop pu', 0.2 + i * 0.02, 0.08, `;--at:${0.5 + i * 0.1}`)).join('');
    const workers = [196, 248, 300].map((x, i) => `<g${i === 1 ? ' class="pu" style="--at:1.7"' : ''}>${line(rr(x, 160, 36, 36, 10), 0.4 + i * 0.03, 0.14)}${dot(x + 18, 178, 4.5, (i === 1 ? 'lv' : 'ik') + ' pop', 0.5 + i * 0.03)}</g>`).join('');
    const trail = [52, 88, 124, 160].map((x, i) => dot(x, 318, 4, 'ik pop tk', 0.88 + i * 0.02, 0.06, `;--at:${2.7 + i * 0.2}`)).join('');
    return svg('sd', `<g transform="translate(-9 -4)">
      ${line(rr(36, 64, 96, 48, 12), 0, 0.16)}${blk(48, 78, 46, 7, 3.5, 'fl fade', 0.08)}${blk(48, 91, 30, 7, 3.5, 'fl fade', 0.1)}
      ${line('M132 88H170', 0.1, 0.06)}${line('M164 82l6 6-6 6', 0.14, 0.04)}${line(rr(176, 68, 150, 40, 12), 0.14, 0.16, 'dm')}${cells}
      ${line('M251 108V134H214V160', 0.3, 0.1)}${line('M266 134V160', 0.34, 0.06)}${line('M251 134H318V160', 0.32, 0.1)}${workers}
      ${line('M214 196V222H318V196', 0.56, 0.12)}${line('M266 222V246', 0.62, 0.06)}${line('M260 240l6 6 6-6', 0.66, 0.04)}
      <g class="pu" style="--at:2.5">${line('M226 258a40 12 0 0 1 80 0a40 12 0 0 1 -80 0', 0.66, 0.12)}${line('M226 258v46a40 12 0 0 0 80 0v-46', 0.7, 0.14)}${line('M226 281a40 12 0 0 0 80 0', 0.76, 0.08, 'dm')}</g>
      ${line('M84 112V148', 0.16, 0.06)}${line('M84 148l30 30-30 30-30-30z', 0.2, 0.16)}${dot(84, 178, 5.5, 'lv pop pu', 0.3, 0.08, ';--at:.75')}
      ${line('M84 208V281H220', 0.5, 0.16, 'dm')}${line('M214 275l6 6-6 6', 0.64, 0.04, 'dm')}
      ${line('M336 178H392V200', 0.6, 0.1, 'dm')}${line('M386 219L367 257', 0.76, 0.06, 'dm')}${line('M370 266H414', 0.79, 0.06, 'dm')}${line('M418 257L398 219', 0.82, 0.06, 'dm')}
      <circle class="ln sd b pop" cx="392" cy="210" r="10"${st(0.7, 0.08)}/><circle class="ln sd b pop" cx="360" cy="266" r="10"${st(0.74, 0.08)}/><circle class="ln sd b pop" cx="424" cy="266" r="10"${st(0.78, 0.08)}/>
      ${dot(392, 210, 5, 'lv pop hop', 0.86, 0.06)}
      ${line('M226 298C208 298 212 318 196 318H40', 0.84, 0.14, 'dm')}${trail}
      ${run('M132 88H184', 0, 'q')}${run('M84 112V148', 0.1, 'q')}${run('M251 108V134H266V160', 1, 'q')}${run('M266 196V246', 1.9, 'q')}
    </g>`);
  }

  // Automation: the clock starts a run, the browser is driven by itself, and the job passes four gates that tick one
  // by one (the last, in amber, is the step that cannot be undone), leaving a trail under each
  function sceneAutomation() {
    const gx = [84, 172, 260, 348], at = [3.51, 3.89, 4.27, 4.66];
    const gates = gx.map((x, i) => `<path class="ln sd ${i === 3 ? 'lvs ' : ''}b pop" d="${rr(x - 22, 240, 44, 44, 13)}"${st(0.66 + i * 0.05, 0.1)}/>`
      + `<path class="ln ${i === 3 ? 'lvs ' : ''}b draw tk" pathLength="1" d="M${x - 9} 262l6 6.5 12-13.5"${st(0.72 + i * 0.05, 0.08, `;--at:${at[i]}`)}/>`
      + blk(x - 16, 298, 32, 6, 3, 'fl grow ty', 0.76 + i * 0.05, 0.08, `;--at:${(at[i] + 0.1).toFixed(2)}`)).join('');
    const rows = [[98, 112, 80], [118, 84, 52], [138, 98, 70]].map(([y, w, v], i) => blk(222, y, w, 12, 6, 'fl fade', 0.3 + i * 0.03) + blk(222, y, v, 12, 6, 'ik grow ty', 0.36 + i * 0.03, 0.08, `;--at:${0.55 + i * 0.45}`)).join('');
    return svg('au', `<g transform="translate(-9 9)">
      ${line('M92 60a52 52 0 1 0 .01 0z', 0, 0.22)}<circle class="tks b fade" cx="92" cy="112" r="43"${st(0.1, 0.1)}/>
      ${line('M92 112H110', 0.16, 0.06)}<g class="hand"><circle cx="92" cy="112" r="34" fill="none"/>${line('M92 112V80', 0.18, 0.08)}</g>${dot(92, 112, 4.5, 'lv pop', 0.2)}
      ${line('M144 112H200', 0.2, 0.08)}${line('M194 106l6 6-6 6', 0.26, 0.04)}
      ${line(rr(206, 58, 196, 128, 14), 0.22, 0.22)}${line('M206 84H402', 0.3, 0.1, 'dm')}${dot(222, 71, 3, 'ik pop', 0.3)}${dot(235, 71, 3, 'fl pop', 0.32)}${dot(248, 71, 3, 'fl pop', 0.34)}
      ${rows}${blk(222, 158, 56, 17, 8.5, 'lv pop pu', 0.42, 0.08, ';--at:2.1')}
      ${line('M250 186V204Q250 214 240 214H52Q36 214 36 230V246Q36 262 52 262H404', 0.44, 0.34)}${gates}${dot(416, 262, 5, 'lv pop pu', 0.94, 0.06, ';--at:4.9')}
      <g transform="translate(262 168)"><path class="cur b fade" d="${CURSOR}"${st(0.5, 0.1)}/></g>
      ${run('M144 112H206', 0, 'q')}${run('M250 186V204Q250 214 240 214H52Q36 214 36 230V246Q36 262 52 262H404', 2.2, 's')}
    </g>`);
  }
  const SCENES = [sceneFrontend, sceneBackend, sceneAI, sceneSystem, sceneAutomation]; // in the order of AREAS in content.js

  // ===== 2 AREAS SHARED =====
  let sec = null, sticky = null, row = null, parts = [], look = 'current', pinned = false, ok = false, R = 0;
  const on = () => ok && look !== 'current';
  const two = (n) => String(n).padStart(2, '0');

  // once: each card gets a number with a thin rule, its drawing, a veil for the dimming, and the one-tone mark on
  // every technology that has one in tech.js. The words are not touched. In the approved look none of it shows.
  function setup(secEl, rowEl, cardEls) {
    try {
      const tech = new Map((typeof TECH !== 'undefined' ? TECH : []).map(([name, d]) => [name.toLowerCase(), d]));
      const mark = (t) => { const k = t.toLowerCase(), inside = (k.match(/\(([^)]+)\)/) || [])[1]; return tech.get(k) || tech.get(k.replace(/\.js$/, '')) || (inside && tech.get(inside)) || ''; };
      sec = secEl; row = rowEl; sticky = sec.querySelector('.areas-sticky');
      parts = cardEls.map((el, i) => {
        el.insertAdjacentHTML('afterbegin', `<span class="area-no" aria-hidden="true"><b>${two(i + 1)}</b><i><u></u></i></span>`);
        el.insertAdjacentHTML('beforeend', `<span class="area-viz" aria-hidden="true">${SCENES[i] ? SCENES[i]() : ''}</span><i class="area-veil" aria-hidden="true"></i>`);
        for (const chip of el.querySelectorAll('.chip')) { const d = mark(chip.textContent); if (d) chip.insertAdjacentHTML('afterbegin', `<svg class="chip-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`); }
        return { el, text: el.querySelector(':scope > div'), viz: el.querySelector('.area-viz'), veil: el.querySelector('.area-veil'), fill: el.querySelector('.area-no u'), k: -1, p: -1, dim: -1, tf: '', on: false, top: 0, h: 1 };
      });
      ok = true;
    } catch (e) { ok = false; console.warn('areas look: setup failed, the approved look stays', e); }
  }

  // start of app.js's measure(): mark the look on the section and put back everything a frame may have set
  function begin() {
    if (!ok) return;
    look = ['a', 'b'].includes(state.areasLook) ? state.areasLook : 'current';
    if (look === 'current') delete sec.dataset.look; else sec.dataset.look = look;
    row.parentElement.style.perspectiveOrigin = '';
    for (const c of parts) {
      c.el.style.transform = ''; c.el.style.zIndex = ''; c.veil.style.opacity = ''; c.viz.style.removeProperty('--k'); c.fill.style.transform = '';
      c.el.classList.remove('on'); c.k = c.p = c.dim = -1; c.tf = ''; c.on = false;
    }
  }
  // held on the screen: does every card's text fit inside its window? If not, app.js shows the look's list instead
  const fits = () => parts.every((c) => c.text.scrollHeight <= c.text.clientHeight + 1 && c.el.scrollWidth <= c.el.clientWidth + 1);
  // how far the page scrolls while the five cards pass (px)
  const span = (h) => (parts.length - 1) * STEP * h;
  // end of app.js's measure(): `held` says whether the section holds the screen
  function measure(held) {
    if (!on()) return;
    pinned = held;
    if (pinned && look === 'b') lookB.measure();
    if (!pinned) {
      const top = sec.getBoundingClientRect().top;
      for (const c of parts) { const b = c.viz.getBoundingClientRect(), e = c.el.getBoundingClientRect(); c.top = b.top - top; c.h = b.height; c.cardTop = e.top - top; c.cardH = e.height; }
      if (state.motion === 'reduced') for (const c of parts) put(c, 1, 1, false); // nothing moves: every drawing complete and still
    }
  }
  // one card's drawing: k = how far it is built (0..1), p = how far its rule is filled, live = its loop runs
  function put(c, k, p, live) {
    k = Math.round(k * 400) / 400; p = Math.round(p * 200) / 200;
    if (k !== c.k) { c.k = k; c.viz.style.setProperty('--k', k); }
    if (p !== c.p) { c.p = p; c.fill.style.transform = `scaleX(${p})`; }
    if (live !== c.on) { c.on = live; c.el.classList.toggle('on', live); }
  }
  // the list (phones, touch, a short window, "List" in Demo controls): a drawing is built as it comes up the screen
  function frameList() {
    if (state.motion === 'reduced') return;
    const top = sec.getBoundingClientRect().top, H = innerHeight;
    if (top > H || top + sec.offsetHeight < 0) return;
    let best = -1, bestD = 1e9;
    for (let i = 0; i < parts.length; i++) {
      const c = parts[i], y = top + c.top, mid = y + c.h / 2;
      c.want = clamp01((H * 0.98 - y) / (H * 0.45));
      const off = Math.abs(mid - H * 0.42);
      if (c.want >= 1 && mid > 0 && mid < H && off < bestD) { best = i; bestD = off; }
    }
    parts.forEach((c, i) => put(c, c.want, clamp01((H * 0.6 - (top + c.cardTop)) / c.cardH), i === best));
  }
  // once a frame, from app.js: t = how far the row has come (0..1), or -1 when the section is not holding the screen;
  // lean = the approved small lean with scroll speed, in degrees. Returns true when the look has placed the row
  // itself (B), so app.js leaves the row alone.
  function frame(t, lean = 0) {
    if (!on()) return false;
    if (t < 0 || !pinned) { frameList(); return false; }
    return look === 'a' ? lookA.frame(t) : lookB.frame(t, lean);
  }

  // ===== 3 AREAS A: "Windows" =====
  // The row moves exactly as approved (app.js). Each window's distance from the focus, d = its index - 4t, gives its
  // size, its dimming, how far its drawing is built and whether its loop runs. d = 0 is where the pill sits on its name.
  const lookA = {
    frame(t) {
      const f = t * (parts.length - 1);
      for (let i = 0; i < parts.length; i++) {
        const c = parts[i], d = i - f, near = 1 - smooth(0.1, 0.9, Math.abs(d));
        const tf = `scale(${(0.93 + 0.07 * near).toFixed(4)})`;
        if (tf !== c.tf) { c.tf = tf; c.el.style.transform = tf; }
        const dim = Math.round((1 - near) * 62) / 100;
        if (dim !== c.dim) { c.dim = dim; c.veil.style.opacity = dim; }
        const k = clamp01((0.78 - d) / 0.62);
        put(c, k, clamp01(0.5 - d), k >= 1 && d > -0.5);
      }
      return false;
    },
  };

  // ===== 4 AREAS B: "Arc" =====
  // The cards stand on a drum (TURN degrees apart, radius R so that neighbours just touch). The scroll turns the drum:
  // one transform on the row each frame (the approved lean is a skew in front of it). The turning rests a little at
  // each card, like the pill does on each name, so the card in front is flat and sharp while it is read. Cards
  // further round fade into the ground colour.
  const lookB = {
    measure() {
      const w = parts[0].el.offsetWidth, pad = row.parentElement, box = row.getBoundingClientRect(); // read before the cards are placed
      R = (w + 16) / (TURN * Math.PI / 180);
      // the eye is level with the middle of the cards, so the far cards shrink evenly above and below
      pad.style.perspectiveOrigin = `50% ${Math.round(box.top - pad.getBoundingClientRect().top + box.height / 2)}px`;
      parts.forEach((c, i) => { c.el.style.transform = `rotateY(${i * TURN}deg) translateZ(${R.toFixed(1)}px)`; });
    },
    frame(t, lean) {
      const n = parts.length - 1, fl = t * n, i0 = Math.min(n - 1, Math.floor(fl)), f = i0 + smooth(0.16, 0.84, fl - i0);
      row.style.transform = (lean ? `skewX(${lean.toFixed(2)}deg) ` : '') + `translateZ(${(-R).toFixed(1)}px) rotateY(${(-f * TURN).toFixed(3)}deg)`;
      for (let i = 0; i <= n; i++) {
        const c = parts[i], d = i - f, a = Math.abs(d);
        const dim = Math.round(Math.min(0.62, smooth(0.15, 1.6, a) * 0.8) * 100) / 100;
        if (dim !== c.dim) { c.dim = dim; c.veil.style.opacity = dim; }
        const k = clamp01((0.72 - d) / 0.6);
        put(c, k, clamp01(0.5 - (i - fl)), k >= 1 && d > -0.4);
      }
      return true;
    },
  };

  return { setup, begin, on, fits, span, measure, frame };
})();
