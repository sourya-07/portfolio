import { THEME_HEAD_SCRIPT } from "./theme";

// The one inline script of every page (app/root.tsx puts it in <head>, after the two fixed theme-color metas and
// before the stylesheets). It runs before the first paint. Same class names as the demo. Without JavaScript none of these
// classes exist, so nothing is hidden. scripts/csp.mjs hashes its exact text at every build (verify/security.test.ts
// checks it), so a change here needs no manual step; never add a second inline script or 'unsafe-inline'.
// It lives in its own module so app/lib/theme.test.ts can run its real text (the head-script parity test).
//
// Phase 6k (dark mode), first: the theme (lib/theme.ts THEME_HEAD_SCRIPT): data-theme, data-theme-choice and its own
// theme-color meta (no media, first in <head>), so the page is never painted in the wrong theme.
// `scroll-js` (CSS smooth scrolling off) is set here, before React Router's restore script runs, so a
// reload at depth jumps back instead of gliding; with JavaScript, app/lib/scroll.client.ts smooths anchors.
// The layout mode (`pinned` or `stacked`, the rule of lib/env.client.ts initEnv()) is set here too, on <html>,
// so the pinned sections already have their pinned heights when the browser restores the scroll of a reload
// at depth (with the list heights it would land far too early, then scroll anchoring would move it again).
// History scroll restoration is set to manual here as well: React Router sets it back to "auto" on pagehide,
// and Chrome's own restore at load then re-places the page by an anchor element that is still moved by
// its entrance (a `.rise.wait` heading line sits 105% lower), landing about 114 px off. React Router's
// restore script (<ScrollRestoration>) does the restoring.
// Phase 6h: `data-glass="on"` (the run is a full screen longer for the glass break, styles/loop.css) is set here too,
// where a 3D tier is expected, for the same reason. The rule is three/tier.client.ts decideTier(): ?tier= wins, else a
// WebGL2 context must really open (the test context is released at once) and save-data must be off.
// three/mount.client.ts takes it back if the visit starts without 3D after all (lib/glass.ts dropGlass()).
// Phase 9a: that test context is opened only when a scroll position is about to be restored (a reload, back/forward
// into the page) or a #hash places the page, the cases this flag is set early for. Opening the page's first WebGL
// context costs about 30-50 ms on a laptop (the GPU process sets up its channel), and in <head> it held the first
// paint. A visit that starts at the top only looks WebGL2 up: if no context opens after all, the mount's dropGlass()
// shortens the run at its end, off screen, before anything below it can be reached.
export const FLAGS_SCRIPT = `(function(){var d=document.documentElement,q=location.search;${THEME_HEAD_SCRIPT}d.classList.add("js","scroll-js");try{history.scrollRestoration="manual"}catch(e){}if(matchMedia("(prefers-reduced-motion: reduce)").matches||/[?&]motion=reduced(&|$)/.test(q))d.classList.add("rm");d.classList.add(!d.classList.contains("rm")&&matchMedia("(min-width: 901px) and (pointer: fine)").matches?"pinned":"stacked");if(/[?&]noload=1(&|$)/.test(q))d.classList.add("noload");var n=navigator.connection,t=(q.match(/[?&]tier=(high|medium|still)(&|$)/)||[])[1];function w(){try{var g=document.createElement("canvas").getContext("webgl2");if(!g)return!1;var x=g.getExtension("WEBGL_lose_context");x&&x.loseContext();return!0}catch(e){return!1}}function r(){if(location.hash)return!0;try{var v=performance.getEntriesByType("navigation")[0];return!v||v.type!=="navigate"}catch(e){return!0}}if(t?t!=="still":!(n&&n.saveData)&&typeof WebGL2RenderingContext=="function"&&(!r()||w()))d.setAttribute("data-glass","on")})();`;
