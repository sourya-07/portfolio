# Phase 9d — Final comparison and the completeness list (Fable, high; captures by Opus, high)

Read first: `PLAN.md` Part 2 rule 0.12 and **section 8 "Side by side with the demo" and "Completeness list"**, sections 1.1, 2, 5.2, 7. All under `/Users/souryagupta/Desktop/Portfolio/`. Everything up to 9c is committed in `site/`.

## Captures (Opus builder, one run)

Using `design/shots/tools/capture.mjs` (headed Google Chrome; fixed scroll positions taken only after Lenis settles; pointer outside the hero unless the shot needs it), take demo vs site pairs at 1440, 768 and 390 for **every section and every state**: each of the nine sections at its key scroll points; hover states (menu links, cards, areas, gates, buttons); menu open; each project page; the card-to-page fly at 400 ms and the closing fade; the Experience track at each story and M8 frames; the run at the 6d p values; contact at rest and the cheer; the form empty, with errors, and the tracker on sent, delayed and saved; reduced motion; Medium tier (`?tier=medium`); Still tier (`?tier=still`). Write `design/shots/compare/final/index.html` grouped by section, plus the measured numbers from 9a.

## The completeness list (Fable)

Write `docs/COMPLETENESS.md`: one line per promised item — the nine sections; every row of section 1.1 that names "our version" (including M1 hand-off, M8 unfolding token, the sent message as a 3D token); the five tracker states; the three tiers; the two layout modes; reduced motion; no JavaScript; every endpoint and every worker rule of section 5.2 (save, claim, caps, send timeouts, finish, each failure class, sweep, tools, health, shutdown, retention, emails); every row of section 7. Each line is ticked **only with evidence**: a picture path, a test name, or a measured number. Owner decisions (from `NOTES.md` "For the owner to look at") are listed separately with their status.

## Verdicts (Fable)

Open every pair and write same / better / worse with a reason. Any "worse" goes back to an Opus fix run (at most two rounds, then the owner is asked). The build is finished only when no pair is "worse" and no line is open. Then the owner sees both files (rule 0.12).

## Report back (short)

Counts (pairs same / better / worse; lines ticked / open); the list of anything open; the paths of `final/index.html` and `docs/COMPLETENESS.md`.
