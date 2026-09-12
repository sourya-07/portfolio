# Phase 6e — Contact scene (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, section 1.1 row M16, section 2.3 row 7. Reference: `design/demo/src/scene.js` `buildDark` (the `c`/`cc` contact logic: avatar steps aside, rest position/scale for narrow and wide, drifting tokens `rnd(5)`, `cheer`), `design/demo/src/app.js` `tick()` (`c = clamp01(1 - contactTop/H)`), and the `.contact` rules. All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first. Work only inside `site/`. Do not commit.

## Must be true

1. As the contact section scrolls in, the avatar waves in the middle, then steps aside (wide: to the left, below the heading; narrow: above the form at the top) exactly as the demo's `restX/restY/restS` formulas; tokens drift in (8 High / 5 Medium).
2. **The avatar never overlaps the heading, the links or the form** at 1440, 768 and 390 (and check 1280×720 and 375×667 too). If the demo's numbers overlap at one of those sizes, report it with a picture and propose the smallest change — do not change the numbers without saying so.
3. A `cheer()` hook is exposed on the stage for phase 8 (avatar cheers and tokens wobble fast for 4 s).
4. The render loop stops drawing when neither the hero nor the run/contact area is on screen (the footer alone draws nothing; check with `renderer.info.render.frame` not increasing).

## Checks you run

- `npm run ci` green.
- Pictures (`design/shots/compare/6e/`), demo vs site at 1440, 768, 390, 1280×720, 375×667: contact at c = 0.3, 0.7, 1.0 and the footer. A site-only picture 1 s after calling `cheer()` from the console.
- Stop servers and browsers.

## Report back (short)

What changed; overlap results per size; differences seen; path of `design/shots/compare/6e/index.html`.
