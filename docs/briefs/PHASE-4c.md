# Phase 4c — The 3D stage (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, sections 2.7 (tiers, layout mode, reduced motion), 5.1, 7. Reference code: `design/demo/src/scene.js` (whole file), `design/demo/src/app.js` lines 7–20, 52–60, 218–312. All paths under `/Users/souryagupta/Desktop/Portfolio/`. Phases 4a, 4b and 5 are committed in `site/` (note: `npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `package-lock.json`, which breaks the build; after installing, check `git diff package-lock.json` only adds entries, and restore the binding entries from `git show HEAD:package-lock.json` if any were removed) (React Router 8 prerendered site, the demo's stylesheet, all content). Work only inside `site/`. Do not commit.

## Decision already made (by the orchestrator, recorded in NOTES.md): plain three.js, not React Three Fiber

The demo's 3D is imperative three.js: one renderer on a fixed full-screen canvas behind the page, two scenes (hero and dark), drawn each frame into page rectangles with viewport + scissor. The page itself masks the rounded hero window and the laptop screen (`box-shadow: 0 0 0 200vmax var(--ground)` on a transparent box). This works, is proven, and porting it unchanged is the surest way to "no downgrade". So: **port it as TypeScript modules using `three` directly; do not add `@react-three/fiber` or `drei`.** React only mounts and unmounts the stage. (This also keeps the 3D bundle smaller.)

## Goal of this phase

The infrastructure only: a client-only stage that can be mounted after hydration, with tiers, a frame monitor, an error boundary and a Still fallback. Scenes are filled in later phases; here the stage draws the hero scene and dark scene **as ported from the demo, unchanged**, because they are the test content. (Later phases refine each scene against the demo; if the full port works here already, later phases become checks and small fixes. That is fine.)

## Build

1. Install `three` **0.187.0** exactly and `@types/three` matching 0.187 (check npm; exact pin). `zustand` 5.x exact.
2. `apps/web/app/three/` — every file name ends in `.client.ts` (React Router never bundles these for the server render):
   - `math.client.ts`: `clamp01`, `lerp`, `smooth`, `rnd` (the seeded LCG), `cssVar`.
   - `materials.client.ts`: `matFactory` for the **soft clay** finish only (owner's choice: `MeshStandardMaterial`, roughness default 0.82, metalness 0, smooth shading; the `opacity` option). Drop toon and blocky.
   - `avatar.client.ts`: `buildAvatar()` ported line for line from `scene.js` (all geometry numbers, colours `C`, `POSES`, and the `pose(w, t, lx, ly)` logic including `fall` → float, breathing, look smoothing). Same return shape `{ root, body, head, pose }`.
   - `tokens.client.ts`: `buildToken(kind, pal)`, `TOKEN_KINDS`, `wobble`, `disposeTree`.
   - `hero.client.ts`: `buildHero(pal, opts)` — the demo's `buildHero` with its solver, token count 10 on High and 6 on Medium, `rnd(7)` seed (overridable with `?seed=`).
   - `dark.client.ts`: `buildDark(pal, opts)` — the demo's `buildDark` (halo, tunnel with instanced gates and blocks, `rnd(21)`, drifting tokens `rnd(5)`, `cheer`). Mint phase colours only: `['#b6cbca', accent, '#f2f4ef']`. Gate count 46/26 and blocks 420/150 by tier, as the demo.
   - `stage.client.ts`: `createStage(canvas, store)` — the demo's renderer setup, `palette()` reading CSS variables (paper `#fbfbf8`), `lights`, `rebuild`, `resize` (pixel-ratio cap: **High 2, Medium 1.5** per PLAN 2.7; the demo used 1.25 for Medium — use 1.5 and report the frame rate), `draw(view, scene, camera, clear)` with viewport + scissor, and `frame(dt, heroRect, darkRect, p, c, fx, fy)` and `cheer()` exactly as the demo. Add `dispose()` (dispose scenes, renderer, `forceContextLoss`).
3. `apps/web/app/lib/store.ts` (not client-only; no window access at import): a zustand vanilla store with `tier: 'high'|'medium'|'still'`, `layout: 'pinned'|'stacked'`, `reducedMotion`, `pointer {x,y}`, `frozen` (= reduced motion or still), and scroll fields filled by phase 4d. React components never subscribe per frame; the render loop reads `store.getState()`.
4. **Tier choice** (`apps/web/app/three/tier.client.ts`): `?tier=` wins. Else Still if no WebGL2 context can be created, or `navigator.connection?.saveData`. Else Medium when `(pointer: coarse)` or width < 901 or `navigator.hardwareConcurrency <= 4`; else High. **Frame monitor**: rolling average over 2 s; if under 45 fps for 3 consecutive windows, step High → Medium (rebuild scenes with the lower counts); if under 24 fps for 3 windows on Medium, step to Still (dispose the stage, remove the canvas). A tier change never changes page height or layout. Never step back up during a visit. Log tier changes with `console.info` only when `?debug=1`.
5. **Mounting** (`apps/web/app/components/Stage.tsx`, rendered only by the home route, not by `root.tsx` `Layout`): after hydration, inside `useEffect`, `import('../three/mount.client')` dynamically; that module creates `<canvas id="gl" aria-hidden="true">` as the first child of `body` (styles exist from 4b: `#gl { position: fixed; inset: 0; z-index: 0 }`), creates the stage, and returns an `unmount()` that stops the loop and disposes everything. Wrap in an error boundary **and** a try/catch around stage creation and around each frame: any error → log once, dispose, set tier `still`, add `body.no3d`. The page must stay fully readable.
6. **Still state**: the built HTML has no canvas and `body` has no 3D classes. In the Still tier nothing 3D is created. (Still pictures of the avatar per section come in phase 9b; leave a clearly named placeholder hook.) Phase 5 already added interim rules in `styles/sections.css`: `html:not(.scene) .hero { background: var(--ground) }` and `html:not(.scene) .hero-window { background: var(--window) }`. **Add `html.scene` when the canvas is mounted and drawing, and remove it when the stage is disposed (Still tier, error).** Keep those two rules (they are the correct Still/no-JS look); check that with `html.scene` the demo's box-shadow mask look is unchanged.
7. **The loop** (temporary until 4d): a single `requestAnimationFrame` loop in `mount.client.ts` that, each frame, reads `#heroWindow`'s rect and calls `stage.frame(dt, heroRect, null, 0, 0, 1, 1)` only when the hero window is on screen; stops entirely when `document.hidden` and resumes on `visibilitychange`; does not draw when no 3D section is visible. `dt` clamped to 0.05 as the demo. Pointer position stored from a passive `pointermove`, reset on `pointerleave`, exactly as the demo.
8. Route change: when leaving `/` (to `/work/*`), the stage unmounts (dispose) — the canvas fades out over 0.3 s first if easy; otherwise unmount is fine.

## Checks you run (report output)

1. `npm run ci` green; no `three` import outside `*.client.ts` files (add a lint rule or a test that greps the built server bundle and the `/work/*` route chunks for `three`).
2. Built `build/client/index.html` contains all the page text and **no** `<canvas`.
3. Bundle sizes: report gzipped sizes of the entry JS (budget ≤ 250 KB gz before any 3D) and of the lazily loaded 3D chunk (budget ≤ 350 KB gz).
4. A test that forces an error inside stage creation (e.g. `?tier=high&debug=throw` handled only when `import.meta.env.DEV` or a test flag) leaves the page text visible and adds `body.no3d`.
5. In a real headed Chrome (`design/shots/tools/`, Playwright with `channel: 'chrome'`, headless false), open the preview build at 1440×900 `?noload=1`, wait 2 s, take a screenshot of the hero, then repeat for the demo `file:///Users/souryagupta/Desktop/Portfolio/design/demo/Portfolio-demo.html?noload=1&bar=0`. Save both under `design/shots/compare/4c/` (`demo/1440-hero.png`, `site/1440-hero.png`) and also at 390×844. Measure the frame rate on `/` for 5 s at 1440 (count rAF in the page) for site and demo, and report both numbers. Run `node compare.mjs ../compare/4c`. Stop the server.
6. Look at the pictures: does the site's hero window show the avatar and tokens like the demo's? List any difference.

## Rules

One heavy command at a time (8 GB Mac); stop servers; no commit; no third-party requests; exact pins; read the three.js r187 docs/changelog for anything you are unsure of (e.g. `CapsuleGeometry` signature, colour management defaults) instead of trusting memory. **Keep every number from the demo.** If you think a number should change, do not change it: report it.

## Report back (short)

Files created; versions; bundle sizes (gz); the two frame-rate numbers; tier logic summary; the error test result; your list of visible differences against the demo; path of `design/shots/compare/4c/index.html`.
