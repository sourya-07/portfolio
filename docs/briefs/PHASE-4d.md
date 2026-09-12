# Phase 4d — Scroll and views (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, sections 2.5, 2.7, 5.1. Reference: `design/demo/src/app.js` lines 218–312 (`measure`, listeners, `tick`, `loop`). Phase 4c built the plain-three.js stage in `site/apps/web/app/three/` with a temporary loop in `mount.client.ts`, and a zustand store in `app/lib/store.ts`. All paths under `/Users/souryagupta/Desktop/Portfolio/`. Work only inside `site/`. Do not commit.

## Build

1. **One scroll module** `app/lib/scroll.client.ts`:
   - Lenis (`lenis` 1.3.x, exact pin; read its current docs) **only** when layout is `pinned` (wide screen + fine pointer) and reduced motion is off. Touch/narrow/reduced motion: native scroll, no smoothing.
   - Lenis must not break: `position: sticky` sections (`.exp-sticky`, `.stage`), in-page anchor links (menu card links, "See my work", "Let's talk", "Back to top", the skip link — they should glide with Lenis and jump under reduced motion; focus moves to the target for keyboard users), keyboard scrolling (Space, Page Down, arrows, Home/End), and the browser's scrollbar. Lenis must be stopped while the menu is open only if scrolling the page behind it would be confusing (the demo does not lock; keep the demo's behaviour: no lock).
   - The demo sets `html { scroll-behavior: smooth }`; with Lenis active, set `scroll-behavior: auto` on `html` to avoid double smoothing (Lenis docs say so). Under reduced motion `html.rm` already sets auto.
   - React Router: one owner of scroll on route changes. Going to `/work/<slug>` starts at the top; coming back with "← Back" (`/#projects`) lands on the projects section; browser Back restores the previous position. Make Lenis and `ScrollRestoration` not fight (read the React Router 8 docs on `ScrollRestoration` and `getKey`).
2. **One frame loop** `app/lib/loop.client.ts` that owns `requestAnimationFrame`: drives Lenis's `raf`, updates the store's scroll fields (`y`, `vel` smoothed exactly as the demo: `vel += ((y - lastY) - vel) * 0.25`), then calls registered tick functions in a fixed order (DOM effects first, 3D draw last). The 4c temporary loop moves into this. Pauses on `document.hidden`. Exposes `registerTick(fn)` returning an unregister function, so phases 6b–6e add their DOM and 3D parts without touching the loop.
3. **Views**: `app/three/views.client.ts` — helper that returns an element's on-screen rect `{x, y, w, h}` or `null` when off screen (the demo's `heroRect` rule: `bottom > 0 && top < H`). Measure in the tick (rects are read once per frame per element, never in scroll handlers). Window resize → `stage.resize()` and remeasure (debounced to one rAF).
4. The stage draws the hero scene into `#heroWindow`'s rect through `views`. (The dark scene's rect is computed in phase 6d-1 from the laptop transform; leave a typed hook for it.)
5. The `body.dark-top` header rule from 4b moves into a registered tick (same rule for now).

## Checks you run (report output)

1. `npm run ci` green.
2. **Glued test**: in headed Chrome (tools in `design/shots/tools/`, `channel: 'chrome'`), at 1440×900 on the preview build `?noload=1`, scroll so the hero window is half off the top (scroll to 400 px, and to 700 px), wait 600 ms, screenshot; resize the viewport to 1100×800 and screenshot again. The 3D must sit exactly inside the rounded window with no gap or offset (compare with the demo at the same scroll positions: `design/demo/Portfolio-demo.html?noload=1&bar=0&at=400`). Save pairs under `design/shots/compare/4d/` and run `compare.mjs`.
3. Keyboard: Tab to the menu, open it, choose "Projects": the page scrolls to `#projects` and focus lands there. Space and Page Down scroll the page. Under `?motion=reduced`, no Lenis instance is created (check `window.lenis` or a data attribute you set) and anchors jump.
4. Route test: click a project card, then "← Back": lands at `#projects`. Browser back from a project page restores the earlier position.
5. Frame rate on `/` at 1440 for 5 s while scrolling with the mouse wheel (Playwright `mouse.wheel` steps), site vs demo; report both.
6. Stop the server.

## Rules

One heavy command at a time; stop servers; no commit; exact pins; read the Lenis and React Router docs, not memory. Keep the demo's numbers.

## Report back (short)

Files; Lenis version and options; how scroll restoration and Lenis are kept apart; check results with numbers; differences seen in the pictures; path of `design/shots/compare/4d/index.html`.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`, which breaks the web build. After installing, check that `git diff package-lock.json` only adds entries; if binding entries were removed, restore them from `git show HEAD:package-lock.json`. Then run the root `npm run ci`.

## Carried over from the phase 4c check (fix these here, since this phase replaces the 4c loop)

From the Fable checker (`mount.client.ts`):
1. **Hero re-entry blink / stuck case**: the 4c loop stops when the hero is off screen and restarts only from an IntersectionObserver callback (one frame late; and a rest with the window's bottom exactly at 0 never restarts). In the new loop, decide what to draw **every frame from the measured rects** (like the demo's `tick`), with no observer gating. Keep the loop running while the tab is visible; skip the draw call (not the loop) when nothing 3D is on screen.
2. **Reduced motion redraw**: the demo redraws every frame when frozen (it only skips for tier `still`). Redraw when frozen at least whenever any drawn rect changed since the last draw (font swap moves the hero window without a scroll), or simply every frame like the demo.
3. Wrap tier-step rebuild/resize and the resize handler's `stage.resize()` in the same try → `fail(err)` as the frame, so an error there drops to Still with `body.no3d`.
4. On a tier step, rebuild only what changes (the hero no longer changes between tiers, so its tokens must not snap back to home).

From CodeRabbit:
5. `mount.client.ts` ~line 32: record the initial tier in `visitFloor` (so "never step back up" also holds for the tier chosen at load).
6. `verify/build-output.test.ts` ~line 75: the server-output check must also fail if the server build has an **external** import of `three` (e.g. `from "three"`), not only bundled three.js code.

**Tier policy change (orchestrator, no-downgrade rule):** the demo never auto-picked a tier and showed High everywhere. So:
- Initial tier: **High** whenever WebGL2 works and save-data is off — phones included. `?tier=` still wins.
- The frame monitor degrades in steps instead: step 1 pixel ratio 2 → 1.5 (still "high"); step 2 → tier `medium` (pixel ratio 1.25, tunnel 26 gates / 150 blocks); step 3 → `still`. Same windows and thresholds as 4c (2 s windows, 3 slow windows; < 45 fps for steps 1–2, < 24 fps for step 3). Never steps back up.
- Card lean stays desktop-only (it needs `pinned` layout anyway).
- Update `tier.client.ts`, its tests and the comments; PLAN 2.7's "phones start at Medium" is superseded (recorded in NOTES.md).
