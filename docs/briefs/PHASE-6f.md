# Phase 6f — "What I do" moves sideways with the scroll, and the header hides on scroll down (builder: Opus, high)

Added on 5 Dec after the owner reviewed a new demo version and said yes (answers in `NOTES.md`: scroll version, pace as in the demo, keep the lean, header hides on scroll down). Read first: `PLAN.md` Part 2 rules 0.1–0.12 and section 2.7 (layout modes, reduced motion). Reference: the updated demo `design/demo/src/` — `app.js` the `areas` module (lines ~76–130: PACE 0.72, the rests before and after, the section height formula, the `.wait` entrance, the lean, `refresh`, the `nofit` fallback, the focus handling) and `frame()` call at ~305; `styles.css` lines ~197–212 (`.areas-bar`, `body.pinned .areas[data-view="scroll"]…`, `overflow: clip`); `body.html` and `build.mjs` (the five areas written into the page at build time). Pictures of the approved look: `design/shots/whatido-cards/` (open `index.html`). All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first: `components/sections/Areas.tsx`, `styles/sections.css`, `lib/loop.client.ts` (registerTick, smoothed velocity), `lib/cardLean.client.ts` (the lean you reuse), `lib/motion.ts`, `lib/track.client.ts` (the pinned Experience track right below), `components/Header.tsx`, `lib/darkTop.client.ts`, `lib/run.client.ts`. Work only inside `site/`. Do not commit. The demo controls switch does not go into the site (Scroll is the only version; the stacked list stays for phones, touch, reduced motion and no JS).

## Build

1. **"What I do" sideways scroll (port the demo exactly)**, pinned layout only: the section pins, scroll progress moves the row of five cards right to left with PACE 0.72, the short rests before and after, the section height from the demo's formula, card sizes and type as in the demo's CSS, the thin accent progress bar, the once-only slide-in entrance (`.wait`), the lean from scroll speed (about 1° at a normal wheel speed, capped at 3°, flat when still; High tier only like the project cards; never under reduced motion), focus inside an off-screen card scrolls it into view, the `nofit` fallback to the list on wide-but-short windows, `overflow: clip` on the pinned panel. Stacked layout, reduced motion and no JS: the existing list, unchanged. Measure from what is on screen; write styles only when values change; no layout shift at hydration.
2. **Header hides on scroll down (new; not in the demo)**: on all pages, the fixed header (wordmark, "Let's talk", "Menu") slides up out of view while the visitor scrolls down (after the first ~120 px), and slides back as soon as they scroll up by a few pixels, with the site's easing (~0.35 s). It always shows at the very top, while the menu is open, while focus is inside the header (keyboard users), and under reduced motion it fades instead of sliding. It must not fight the dark-top colour change, the project page's fixed Back pill, the Experience and run pins, or anchor jumps (a menu link jump hides it until the visitor scrolls up — fine — but focus must still land on the target). Touch: same rule on phones.
3. Check the Experience track still pins and unfolds (M8) correctly right after "What I do", and that menu links to `#experience`, `#projects` etc. land on the right spot with the longer section above.

## Checks you run

- `npm run ci` green; unit tests for the sideways progress maths (start, rests, end, height) and the header hide rule (direction, threshold, top, menu open, focus inside, reduced motion).
- Pictures (`design/shots/compare/6f/`), demo vs site at 1440 (and 1920×1080, 1100×800): entering, first card, third card, fifth card, leaving — same scroll positions relative to `#areas`; 390: the stacked list. Site only: the header hidden mid-scroll and shown after a small scroll up, at 1440 and 390.
- The SOURYA wordmark no longer sits over any heading or card while scrolling down (show three frames).
- Stop servers and browsers.

## Rules

One heavy command at a time; no commit; keep the demo's numbers.

## Report back (short)

What was built; test results; differences seen; path of `design/shots/compare/6f/index.html`.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`. Keep the diff add-only; restore from `git show HEAD:package-lock.json` if needed; then run the root `npm run ci`.
