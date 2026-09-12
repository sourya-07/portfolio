# Phase 6g — The picked reference ideas and the Daylight background (builder: Opus, high)

Runs after phases 8 and 6f are committed. The owner tried the ideas demo (5 Dec) and picked **all seven ideas, the full step rail (rail line, dots, token, labels and the 03 / 08 numbers), the header hide (already built in 6f) and background A "Daylight"**, with the designer's words as written. The reference is the demo snapshot taken right after the owner's picks: `/private/tmp/claude-501/s/913023209051/scratchpad/ideas-picked/` (`Portfolio-demo.html`, `src/{app.js,styles.css,body.html}`) — the live `design/demo/` is being changed again by a designer (tunnel icons and background loops, not approved yet), so do not use it (all under `/Users/souryagupta/Desktop/Portfolio/`). Read `PLAN.md` rules 0.1–0.12 and section 8, then the designer's notes in `design/ideas/reference-ideas.md` and the pictures page `design/shots/ideas-demo/index.html` ("what to look for" lines). Read the current site code before changing it. Work inside `site/apps/web/` and `site/content/`. Do not commit.

## What ships (the demo's "All on" state with background A, minus the switches)

The demo's switches and URL params are NOT ported: each picked idea is simply on. Keep the demo's numbers, words, timings and reduced-motion / phone / Still behaviour for each.

1. **Job log** (demo `app.js` ~463–506 and the run frame ~761–764; styles for the log card): the forest-black card bottom-left of the tunnel; the current gate word types with the scroll and un-types on the way back; amber tick when done; phones one line; reduced motion and Still: all four shown ticked. Screen-reader name "Gates". It replaces the gate-word display the run shows today exactly as the demo does (`gi = -1` when the log is on).
2. **Area names with the sliding pill** (What I do): the five card titles on the heading's line, the mint pill stretching between two names between cards and closing on the next; replaces the thin accent bar from 6f; under ~1150 px wide the row drops under the heading. Wire it to the 6f areas progress (no second scroll reader).
3. **Step rail** (demo ~507–556 and the rail styles; `#rail`, `#railDots`, `#railToken`, `#railLabel`, `#topLine`): right-margin line, 8 dots, job token moving dot to dot per section, the label sliding out for 1.5 s at each new section, the light/dark switch over the laptop frame (~769–770), "03 / 08" above every heading (hero number in the hero's bottom line), menu rows numbered with `aria-current="location"` on the current one plus the new first row **"Hello"** for step 01; phones: the 3 px amber line along the top; short windows (< 840 px tall): numbers above Experience and The run fade while the header shows. Build the dots in JSX (not innerHTML). Use the frame loop (`registerTick`) and existing section positions; no new scroll listeners.
4. **Footer name fills in**: SOURYA dim → lit left to right with a thin amber edge, the amber ticked token lands at the page end.
5. **Markers and counting numbers** (About): the mint stroke grows behind "full-stack products", "retrieval and LLM-backed tools", "keep running with nobody watching", one after another; the four numbers roll up once. Put the phrases in `content/` (marked ranges, not hard-coded HTML).
6. **Copy email**: one press copies; "Copied" + tick for 2 s; Enter and Space; screen reader hears "Email address copied"; wide screens show "Email" with a copy sign (address as the tooltip), phones the full address; a `mailto:` fallback if the Clipboard API is missing or refused.
7. **Small touches**, all five: Esc hint on the Back pill (project pages), Skills rows 70 ms apart, "India · HH:MM IST" in the footer (Asia/Kolkata via `Intl`, updated each minute, rendered client-side only so prerender does not freeze a time), "01 / 03" on project cards, the hero scroll hint (slides three times, then rests; not on small phones; not under reduced motion).
8. **Background A "Daylight"** (demo `bg` code and styles): the large very soft warm and mint fields moving slower than the page and a little sideways, from About to Skills, fading to the flat ground at both ends; hero ground stays flat so the 3D window and laptop masks are unchanged; phones show every second field; reduced motion and phones: still. CSS gradients and transform/opacity only. Contrast AA at the worst spot (designer measured 7.23:1 soft text, 13.65:1 main) — measure again on the site.

## Hold back (owner, 5 Dec: Projects and "Skills and study" are being redesigned in the demo)

- Do NOT build the two small touches that live in those sections: "01 / 03" on project cards and the Skills rows arriving 70 ms apart. Everything else in item 7 is built.
- The step rail and the "05 / 08" / "06 / 08" numbers above the Projects and Skills headings ARE built (they sit outside the cards).
- Also change the ELOKA story `text` in `site/content/src/stories.ts` (and its exact-text test in `content.test.ts`) to the new paragraph in `/Users/souryagupta/Desktop/Portfolio/docs/eloka-content.md` (section "Experience story card"). Check the longer text still fits the Experience card at 1440×900, 1280×720, 1100×800 and 390; report any overflow, never cut words. Do not add the ELOKA project yet.

## Rules

- Nothing worse than the demo's All-on + A state side by side; nothing heavier: no new libraries, no canvas, no images; transform/opacity animation only; styles written only when values change; everything driven by the existing frame loop and store.
- Keep the 6f header hide and the 6f areas numbers (PACE 0.72 etc.).
- CSP: no new inline scripts; avoid new inline `style` attributes where a CSS variable on a class works (9c will move the existing ones).
- Prerender: no `window` at import; anything time- or size-dependent renders after mount without layout shift.

## Checks you run

- `npm run ci` green, with unit tests for the pure parts (log typing by progress, pill position by progress, rail index and label timing, footer fill, count-up, IST formatter, copy fallback).
- **Do not run the root CI or anything that uses `portfolio_test`** — the orchestrator runs it. Use `npm run typecheck`, `npm run lint`, `npm test -w @portfolio/web`, `npm run build -w @portfolio/web` and the web verify tests.
- Pictures (`design/shots/compare/6g/`, headed Chrome, one heavy job at a time, check `vm_stat` first): demo (All on, `?bg=a`) vs site at 1440, 1100, 390, 375 at the same points the ideas-demo pictures use; reduced motion and Still at 1440 and 390; fps in the hero and while scrolling Projects, before vs after (must not drop).
- Stop servers and browsers when done.

## Report back (short)

What was built per item; differences seen; fps numbers; contrast numbers; path of `design/shots/compare/6g/index.html`.

## Lockfile warning

Keep `site/package-lock.json` add-only (`npm install` prunes `@rolldown/binding-*`; restore from `git show HEAD:package-lock.json` if so).
