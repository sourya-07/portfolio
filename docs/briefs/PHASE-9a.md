# Phase 9a — Speed: measure, then fix the three biggest problems (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, **section 7 (every speed row)**, section 8 "Speed", section 2.7 (tiers; the built HTML starts in the Still state). All under `/Users/souryagupta/Desktop/Portfolio/`. Phases 4–8 are committed in `site/`. Read `apps/web/vite.config.ts`, `react-router.config.ts`, `app/root.tsx`, `app/three/mount.client.ts`, `verify/build-output.test.ts` (it already checks the two bundle budgets) first. Work only inside `site/` (and one-off scripts under `design/shots/tools/`). Do not commit.

## Measure first (production build, `npx vite preview --port 5180 --strictPort`, never the dev server)

Write `design/shots/tools/speed-9a.mjs` (Playwright, headed Google Chrome, `channel: 'chrome'`) plus Lighthouse (pin an exact version as a dev dependency of the web app; run it against the preview with Chrome's own binary, phone preset and desktop preset, 3 runs each, report the median). Record for `/` and for `/work/social`:

| Row of section 7 | How |
| --- | --- |
| First readable text < 1.5 s on a laptop; text never waits for 3D or fonts | Lighthouse desktop FCP; also a Playwright trace: time the hero heading is painted with the 3D chunk and the font blocked (route them to a 5 s delay) |
| LCP (phone, Lighthouse) ≤ 2.5 s | Lighthouse mobile |
| Layout shift ≤ 0.05 | Lighthouse CLS (mobile and desktop) and a `PerformanceObserver('layout-shift')` sum over a full scroll at 1440 and 390 |
| JS before any 3D ≤ 250 KB gz; 3D code ≤ 350 KB gz, loaded after first paint | Existing verify test numbers; plus the network log: the 3D chunk request starts after first paint |
| First 3D frame within 3 s of first paint | Playwright: time from FCP to the stage's first drawn frame (`renderer.info.render.frame` ≥ 1 via the `VITE_PROBE` build) |
| No model files; textures ≤ 1 MB | Network log: list every request with type and size |
| 60 fps on the M3 at High | Reuse `fps-6d.mjs` style: hero 5 s, run p 0.5→1.0, contact 5 s |
| Draw calls ≤ 150 | Reuse the probe |
| Third-party requests at runtime: none | Network log: every request's origin must be the preview origin (or the API origin) |

Write the table of measured numbers to `design/shots/compare/9a/speed.md` before changing anything.

## Then fix

Fix the **three largest problems** you find (largest = furthest over its target, or, if all targets pass, the three biggest wins you can show with numbers — e.g. preload of the font file used above the fold, deferring the 3D chunk until idle after first paint, trimming unused CSS, image sizes). Measure again after each fix. If a budget is still missed after the three fixes, do one more round of three and stop. Never trade away the demo's look or behaviour (rule 0.12): a fix that changes what a visitor sees must be reported, not done.

## Checks you run

- `npm run ci` green.
- `speed.md` with before and after numbers for every row, and which three fixes were made and why.
- Stop servers and browsers.

## Report back (short)

The table before and after; the fixes; any row still missed with its number and the reason.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`, which breaks the web build. After installing, check that `git diff package-lock.json` only adds entries; if binding entries were removed, restore them from `git show HEAD:package-lock.json`. Then run the root `npm run ci`.
