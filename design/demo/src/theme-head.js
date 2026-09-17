// DARK MODE (demo, 6 Dec; K1a): the theme is decided here, in <head>, before any style is read, so the page is never
// painted in the wrong one. Order: ?theme=light|dark (this view only, nothing saved), then the visitor's saved choice
// (localStorage "theme", written only when the sun/moon pill is pressed), then the device (prefers-color-scheme).
// Dark exists for the Mint look only: with ?look=night or ?look=signal the theme stays light.
// build.mjs puts this file in a plain script before the stylesheet. dark.js does the flips later.
(function () {
  var d = document.documentElement, q = location.search, t = null;
  try { t = localStorage.getItem('theme'); } catch (e) { /* storage is blocked: follow the device */ }
  var m = (q.match(/[?&]theme=(light|dark)(?:&|$)/) || [])[1];
  if (m) t = m;
  if (t !== 'light' && t !== 'dark') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  var look = (q.match(/[?&]look=([a-z]+)/) || [])[1];
  if (look && look !== 'mint') t = 'light';
  d.setAttribute('data-theme', t);
  // the browser's own bar (phones): the ground of the theme. dark.js keeps it in step on a flip.
  var c = document.createElement('meta'); c.name = 'theme-color'; c.content = t === 'dark' ? '#0c1512' : '#f2f4ef';
  document.head.appendChild(c);
})();
