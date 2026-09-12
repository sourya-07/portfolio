# Phase 6b — Ribbon, project cards and the card-to-page move (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, section 1.1 rows M6, M7, M9, M10, M11, section 2.7. Reference: `design/demo/src/app.js` — `measure()` (ribbon length), `tick()` (ribbon draw and card lean, lines 242–264), `openOverlay`/`closeOverlay`/card click (lines 119–156). All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first (`site/apps/web/app/lib/loop.client.ts` and `registerTick`, `components/sections/About.tsx`, `Projects.tsx`, `routes/work.tsx`). Work only inside `site/`. Do not commit.

## Build

1. **Ribbon (M7)**: a registered tick ports the demo exactly: `strokeDasharray = length` (measured on load and resize), `strokeDashoffset = length * (1 - rp)` with `rp = clamp01((H*0.85 - aboutTop) / (aboutHeight*0.95))`; reduced motion → fully drawn. In the built HTML (no JS) the ribbon is fully drawn. The ribbon stays behind the text (z-index 1 vs 2), as in the demo; at 390 it is the soft `--field-soft` 34 px stroke (phone CSS already ported).
2. **Card lean (M9)**: only when tier is High, layout `pinned` and not reduced motion: `skewY(±lean)` alternating by index with `lean = clamp(vel * 0.09, -4.5, 4.5)` using the store's smoothed `vel`; otherwise no transform. Cards settle flat when scrolling stops (vel decays to 0 — make sure the smoothed velocity actually reaches 0 when the page is still; snap to 0 below 0.05).
3. **Card hover (M10)**: already in CSS (arrow slides in, picture zooms 1.045). Check it works with the mask arrow.
4. **Card to project page (M11)**: clicking a card (not with a modifier key or middle click — those keep normal link behaviour) does the demo's move, then navigates with React Router to `/work/<slug>`:
   - clone the card's picture into a fixed `.fly` element at the card's rect; animate to full screen over 800 ms (`cubic-bezier(0.4, 0, 0.1, 1)`, border radius 20 → 0) with the added tilt (0 → −2.5° → 0, 800 ms, `composite: 'add'`), exactly as `openOverlay`;
   - at the end, navigate; the project page fades in (0.45 s like `.overlay`'s transition) while the fly element fades away over 480 ms and is removed;
   - the 3D stage pauses and is disposed on leaving `/` (phase 4c behaviour), but must not flash or jump during the fly;
   - focus goes to the "Back" pill on arrival (as the demo focuses `#backBtn`), and "Back" / browser Back returns to `/#projects` with focus on the card that was opened when possible;
   - reduced motion: no fly, a plain cross-fade.
   - Direct landing on `/work/<slug>` (no fly) must look the same as after the fly.
5. Loader must not replay when coming back to `/` (phase 4b behaviour; check it).

## Checks you run

- `npm run ci` green; unit test for the lean clamp and the snap-to-zero; a Playwright test (headed Chrome, can live in `design/shots/tools/` as a one-off script) that clicks the first card, waits 1.5 s, asserts the URL is `/work/social/` and focus is on Back; presses Back and asserts it lands on `#projects`.
- Pictures (`design/shots/compare/6b/`): demo vs site at 1440 and 390: ribbon at three scroll points through About (use `vh` offsets from the top of `#about`; same offsets for both), cards mid-scroll on High (take the shot during a wheel scroll in both: add a `wheel: dy` option to `capture.mjs` if needed), card hover at 1440, the fly at ~400 ms into the animation (both), and the arrived project page.
- Stop servers and browsers.

## Rules

One heavy command at a time; no commit; keep the demo's numbers; read React Router 8 docs for `useNavigate`, view transitions (do not use the View Transition API unless it reproduces the demo exactly in Chrome and degrades cleanly elsewhere — default to the Web Animations API like the demo).

## Report back (short)

What was built; test results; differences seen in the pictures; path of `design/shots/compare/6b/index.html`.

## Added after the phase 4d check

- **"← Back" parity**: the demo closed the overlay at the exact spot and put focus back on the card. So the card link passes `state: { fromHome: true }` (plus the card's slug), and the project page's Back pill calls `navigate(-1)` when that state is set (ScrollRestoration restores the exact spot), else goes to `/#projects`. On return, focus the card that was opened.
- The 4d loop exports `resetVelocity()`; the lean must not spike on arrival back at `/`.
