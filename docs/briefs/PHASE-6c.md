# Phase 6c — Experience track, and the token that unfolds into it (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, section 1.1 row M8, section 2.3 row 3, section 2.7. Reference: `design/demo/src/app.js` `tick()` lines 247–260 and the `.exp`, `.track`, `.gate`, `.token-dot`, `.story` rules in `design/demo/src/styles.css` (already ported to `site/apps/web/app/styles/sections.css`). All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first (`components/sections/Experience.tsx`, `lib/loop.client.ts`, `lib/store.ts`). Work only inside `site/`. Do not commit.

## Build

1. **Pinned track (as the demo)**: when layout is `pinned` (body class from 4b), `.exp` is 560vh and `.exp-sticky` sticks. A registered tick computes `prog = clamp01(-expTop / (expHeight - H))`, `idx = min(n-1, floor(prog*n*0.999))`; `.track-fill` `scaleX(prog)`; `.token-dot` `translate3d(prog*(trackWidth-28)px,0,0) rotate(prog*540deg)`; story `idx` gets `on`, gates `< idx` get `passed`, gate `idx` gets `on`. Update classes only when `idx` changes.
2. **Stacked** (phones, touch, reduced motion): the track is hidden and the five stories flow as a list (CSS from the demo). All stories readable; no pinning.
3. **Keyboard and screen readers**: in pinned mode the stories are visually stacked with `opacity:0` except the active one. Make sure: every story's text is in the accessibility tree (do not use `display:none`/`aria-hidden` on inactive stories; `opacity` is fine), and keyboard users can reach each story — make each gate a real `button` (still styled as `.gate`) that scrolls the page to the scroll position of that story (`expTop + (i + 0.5)/n * (expHeight - H)`), with `aria-controls` the story and `aria-current="step"` on the active one. The track container must then not be `aria-hidden`; keep `.token-dot` and the bar `aria-hidden`.
4. **M8, our version: the token unfolds into the track** (the demo does not have this; the plan requires it). Pinned layout, motion on, during the approach to the pin (from the moment `.exp` top is at `H` until it reaches `0`; let `a = clamp01(1 - expTop / H)`):
   - the `.token-dot` starts at the horizontal centre of the track, scaled 2.6 and rotated 45°, and moves to the track start while scaling to 1 and rotating to 0 (ease `smooth(0, 1, a)`, the `smooth` helper from `three/math` or a DOM copy of it);
   - the `.track-bar` unfolds outward from the token's centre: `clip-path: inset(0 calc((1 - u) * 50%) 0 calc((1 - u) * 50%) round 99px)` with `u = smooth(0.25, 0.85, a)`;
   - the gates appear left to right: gate `i` opacity and `translateY` from 12 px to 0 with `smooth(0.45 + i*0.08, 0.6 + i*0.08, a)`;
   - after `a = 1` everything is in the step-1 state of item 1 — no jump at the hand-over (check the frame at the boundary).
   - Under reduced motion or stacked layout: no unfolding (static). (Amended after the check: M8 is DOM-only and runs on every 3D tier, Still included, so it never waits for the 3D stage.)
   Keep it within the look: accent colour, the existing token shape, the two easing curves.
5. No layout shift: nothing in this phase changes section heights.

## Checks you run

- `npm run ci` green; unit tests for the index maths and the M8 progress functions at a = 0, 0.5, 1 (pure functions).
- Playwright (headed Chrome, one-off script under `design/shots/tools/`): at 1440 pinned: scroll by wheel through the section and assert each story becomes `on` in order; Tab to each gate and press Enter → that story becomes active; at 390 the stories are a list and all visible.
- Pictures (`design/shots/compare/6c/`): demo vs site at 1440: five positions in the pinned track (one per story) using `y` offsets computed from `#experience` top in each page; site only: three frames of the M8 approach (a = 0.2, 0.6, 0.95) and the hand-over frame. At 390: the stacked list (both).
- Stop servers and browsers.

## Rules

One heavy command at a time; no commit; keep the demo's numbers.

## Report back (short)

What was built; how keyboard access works; test results; differences seen; path of `design/shots/compare/6c/index.html`.
