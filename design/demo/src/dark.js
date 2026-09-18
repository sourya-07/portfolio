// ---------- DARK MODE (demo, 6 Dec; K1a) ----------
// A plain dark mode for the Mint look. No clock and no hours: the first visit follows the device, and the sun/moon pill
// in the header flips light and dark with one press. The pressed choice is kept in this browser (localStorage "theme",
// value "light" or "dark"); nothing is written until the pill, or the same switch in Demo controls, is pressed.
// build.mjs adds this file after extras.js; it shares app.js's scope ($, root, qs, state, stage, dirty, DB, drawBar,
// dbPanel, openOverlay, overlay). The theme itself is set before the first paint by theme-head.js, in <head>.
// The colours are all in dark.css. The 3D side reads the same tokens: design/shots/dark/TOKENS.md is the contract.
const theme = (() => {
  const KEY = 'theme', FADE = 600; // FADE matches "6 FADE" in dark.css
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const btn = $('#themeBtn'), meta = $('meta[name="theme-color"]');
  const ok = (v) => (v === 'light' || v === 'dark' ? v : null);
  const saved = () => { try { return ok(localStorage.getItem(KEY)); } catch (err) { return null; } };
  const save = (v) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (err) { /* storage is blocked: the choice lasts for this visit */ } };
  let forced = ok(qs.get('theme')); // ?theme=: this view only, never saved
  let picked = null;                // the choice made in this view (it is also saved, where the browser allows)
  let run = 0, fadeTimer = 0;

  // what the page should show now: Mint only; then the URL, the choice, and last the device
  const wanted = () => (state.look !== 'mint' ? 'light' : forced || picked || saved() || (mq.matches ? 'dark' : 'light'));
  const mode = () => forced || picked || saved() || 'device'; // the row in Demo controls

  // the pill's name says what a press does; the browser's own bar takes the ground's colour
  function sync() {
    const next = state.theme === 'dark' ? 'light' : 'dark', name = `Switch to ${next} mode`;
    btn.setAttribute('aria-label', name); btn.title = name;
    if (meta) meta.content = cssVar('--ground');
    if (state.themeMode !== mode()) { state.themeMode = mode(); drawBar(); }
  }

  // show a theme. fade: the 600 ms cross-fade (never with reduced motion)
  function show(t, fade) {
    if (t === root.dataset.theme) { sync(); return; }
    const swap = () => {
      root.dataset.theme = t; state.theme = t; sync();
      // the 3D follows in place if the stage can (K1b's applyPalette); until then it is built again with the new tokens
      if (stage) { if (stage.applyPalette) stage.applyPalette(); else stage.rebuild(); }
      dirty = true;
      document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: t } }));
    };
    if (!fade || state.motion === 'reduced') { swap(); return; }
    const id = ++run;
    if (document.startViewTransition) {
      // the browser keeps a picture of the old page, 3D included, and fades it into the live new one
      root.classList.add('theme-vt');
      const vt = document.startViewTransition(swap);
      vt.finished.catch(() => {}).then(() => { if (id === run) root.classList.remove('theme-vt'); });
    } else {
      root.classList.add('theme-fade'); swap();
      clearTimeout(fadeTimer); fadeTimer = setTimeout(() => root.classList.remove('theme-fade'), FADE + 60);
    }
  }

  // a choice: from the pill, or from Demo controls ("device" forgets the choice and follows the device again)
  function choose(v, fade) {
    forced = null; picked = ok(v); save(picked);
    show(wanted(), fade);
  }

  btn.addEventListener('click', () => choose(state.theme === 'dark' ? 'light' : 'dark', true));
  // the device changes its own setting while the page is open: follow it, unless a choice was made
  mq.addEventListener('change', () => show(wanted(), true));
  // the choice was changed in another tab of this browser
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { picked = null; show(wanted(), true); } });
  // the page comes back from the browser's back/forward store
  window.addEventListener('pageshow', (e) => { if (e.persisted) show(wanted(), false); });

  // Demo controls: "Theme" (Device / Light / Dark), and "Look": the other two looks have no dark mode
  state.themeMode = mode();
  DB.splice(1, 0, ['themeMode', 'Theme', [['device', 'Device'], ['light', 'Light'], ['dark', 'Dark']]]);
  drawBar();
  dbPanel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    if (b.dataset.k === 'themeMode') choose(b.dataset.v, true);
    if (b.dataset.k === 'look') show(wanted(), false);
  });

  sync();
  return { show, choose, wanted };
})();

// ---------- the site's 404 page, so it can be seen in both themes (the demo had none): #/404 ----------
// The words are the site's own (site/apps/web/app/components/NotFound.tsx). It uses the project page's overlay.
{
  const NOT_FOUND = '<div class="nf"><h2 class="h-xl">This page does not exist.</h2><div class="pp-links"><a class="pill pill-ink" href="#hello">Back home <span class="dot"></span></a></div></div>';
  const route404 = () => { if (location.hash === '#/404') openOverlay(NOT_FOUND, null); };
  // only on hashchange, and after app.js's own listener (it was added first): app.js closes the overlay for a hash it
  // does not know and then takes the hash away, so opening on popstate, which comes first, would be undone at once
  window.addEventListener('hashchange', route404);
  route404();
}
// ---------- end DARK MODE ----------
