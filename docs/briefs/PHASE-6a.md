# Phase 6a — Hero window, avatar and tokens (builder: Opus, high)

Covers PLAN rows 6a-1 and 6a-2 in one run, because phase 4c already ported the demo's whole hero scene; this phase makes it match the demo exactly and proves it. Read first: `PLAN.md` Part 2 rules 0.1–0.12, sections 1.1 (rows M1–M3), 2.6, 2.7, 7. Reference: `design/demo/src/scene.js` (`buildAvatar`, `buildToken`, `wobble`, `buildHero`), `design/demo/src/app.js` (state, pointer listeners, `tick` hero part). All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code in `site/apps/web/app/three/` and `app/lib/` first (phases 4c and 4d). Work only inside `site/`. Do not commit.

## Must be true when done (compare with the demo, `?noload=1&bar=0`)

1. **Window**: rounded 20 px window, masked by the page (box-shadow mask), same size and position at 1440, 768 and 390; the 3D sits exactly inside with no edge gap at any scroll position where the window is on screen.
2. **Avatar**: soft clay finish only; same framing as the demo (camera distance from `visH` 3.15 wide / 4.3 narrow, look target y 0.2); idle breathing; head and torso follow the pointer inside the window with the demo's smoothing (0.09) and limits; outside the window the head drifts `sin(t*0.4)*0.25`. Glasses silver, lens opacity 0.16.
3. **Tokens**: 10 on every tier (orchestrator decision, no-downgrade rule); kinds in the demo's order; seeded `rnd(7)` (overridable `?seed=`), home layout wide and narrow exactly as `layout()`, spring to home, pointer push within 1.25 and pull beyond, pair separation, keep-away from the avatar column, damping `0.05^dt`, `wobble` with energy. Same visual result as the demo for the same seed after 2 s.
4. **Pointer**: only reacts when the pointer is inside the window and not frozen; touch: a tap-and-drag inside the window moves tokens like a mouse (the demo uses pointer events; keep `pointermove` passive; do not block page scrolling on touch).
5. **Reduced motion / Still**: reduced motion → frozen (time does not advance; one frame drawn); Still tier → no canvas, the `html:not(.scene)` window colour shows.
6. **Loading screen hand-off (M1, our version)**: the loader's bar "turns into the first job token" is in the plan; the demo does not do it. Implement it simply and only if it does not delay reading: when the loader's wipe starts, the first token in the hero starts from the window centre-left at scale 0 and springs to its home over ~0.6 s. If this cannot be done cleanly, skip it and say so — do not delay the page.
7. **Budgets**: High ≤ 150 draw calls (report `renderer.info.render.calls` for the hero), 60 fps on the owner's M3 at 1440 (report measured fps, site vs demo, 5 s each, same machine state); Medium tier (`?tier=medium`) at 390 wide also measured. Note the tier policy from 4d: every device starts at High; the frame monitor steps down only on slow frames.

## Checks you run

- `npm run ci` green.
- Pictures with `design/shots/tools/` (headed Chrome): demo vs site at 1440, 768, 390 with `?noload=1&tier=high&seed=7` (demo has no seed param; it always uses 7): (a) top of page after 2.5 s with the pointer outside; (b) pointer moved to the window centre and held 1.5 s (use `page.mouse.move` in a shot — add a `move: [x, y]` option to `capture.mjs` if needed, it is a planning-side tool you may edit); (c) pointer near the left tokens; (d) scrolled 400 px. Write `design/shots/compare/6a/` and run `compare.mjs`. Tokens are moving, so exact positions will differ slightly between runs; judge layout, sizes, colours, framing and lighting.
- Draw calls and fps numbers as above.
- Stop servers and browsers.

## Rules

One heavy command at a time; no commit; exact pins; keep every number from the demo (report any you think is wrong instead of changing it).

## Report back (short)

What changed vs 4c; draw calls; fps site vs demo (High 1440, Medium 390); whether the M1 hand-off was done; differences you see in the pictures; path of `design/shots/compare/6a/index.html`.
