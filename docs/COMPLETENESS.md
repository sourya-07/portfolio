# Completeness list (phase 9d)

Written 6 Dec 2026, evening; updated the same night with the final results. Read from files only: no build, browser or test was run to update this list. Repo: `site/` at `4491fff` (fixes after the final check), on top of 9b round 2 `e29c2a1` and the start scripts `054a88f`.

## The easy part

- **Almost everything in the plan is built and has proof** (a commit, a test name, a measured number or a picture). Counts are at the bottom of this part.
- **The phone and accessibility work (9b round 2) is committed** (`e29c2a1`) with a CI run and a CodeRabbit run (1 minor finding, fixed). Full CI is green on `4491fff`: 806 tests (205 + 528 + 15 + 6 + 52), CodeRabbit 0 findings. `docs/GOING-LIVE.md` was brought up to date on 6 Dec.
- **The final demo-vs-site check is done:** 246 pairs (1440, 768 and 390, light and dark). 226 same, 8 better, 12 worse. All 12 worse were fixed in `4491fff` and re-taken in `compare/final-fix/` (Still tier: run at 1440, 768 and 390; hero and contact at 768; no-JavaScript full page at 1440), and the light map panels in `compare/final-fix/panels/`. The Medium tier has no final pairs.
- **Dark loop speed is settled:** the 81.4 fps in `final/fps.json` was a glitch from a busy Mac. Measured again with nothing else running (headed Chrome, 1440x900, 3 rounds each): About, What I do and Skills, light 120.1-120.3 fps, dark 120.1-122.0 fps; p95 8.7-9.3 ms; no frame over 20 ms.
- **Not done yet, by design:** going live, the real mailbox, a test on your own phone.

**Counts (rows in the tables below):** done **126**, partly **10**, not done **2**, unverified **3**. Total 141.

How to read the evidence column:
- `abc1234` = a commit in `site/` (`git show abc1234`).
- A file name plus "quoted words" = a test and its exact name.
- `compare/...` = a picture or page under `design/shots/compare/`.
- `final/<size>-<theme>-<id> (verdict)` = the final pair in `design/shots/compare/final/` (`pairs.json`) with its verdict from `verdicts-1440.json`, `verdicts-768.json`, `verdicts-390.json`. Fixes for the 12 worse pairs: `compare/final-fix/`.
- `speed-9a` = the measured table in `compare/picks/speed-9a/index.html` (Lighthouse and Playwright, measured at `b02e5c5`).
- `final/fps.json` = frame rates measured today at 18:29, 1440x900, headed Chrome, 3 s of frames per spot. Its 81.4 dark-loop number is superseded by the quiet re-measure (row D9).

---

## Work sheet

### A. Sections and pages

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| A1 | Hello: name, statement, buttons, rounded 3D window, avatar, 10 tokens | done | `147e01f`; `lib/scenes.test.ts` "has 10 tokens on High and on Medium (no-downgrade rule)"; draw calls 84 = demo, fps 120.3 vs 120.5 (NOTES 6a row); `compare/6a/index.html`; final/1440-light-hero (same) |
| A2 | About: statement, four numbers, ribbon | done | `fdefe09`, `7cca943`; `verify/build-output.test.ts` "contains every content string"; `lib/ideas.test.ts` "counting numbers: every run of digits rolls…"; `compare/6b/site/1440-a-ribbon-*.png`; final/1440-light-about (same) |
| A3 | What I do: owner pick B "On the arc", moved by scroll; list on phones, touch, reduced motion, no-JS | done | `2269a24`; `lib/areasArc.test.ts` "paces by the card: about 4 screens for five cards, with the approved rests"; `lib/areas.client.test.ts` "with reduced motion every drawing is complete and still: no loop, no frame work"; fps 120.1 vs demo 119.8 (NOTES picks row); `compare/picks/areas-arc/`; final/1440-light-areas-1..3 (same) |
| A4 | Experience: owner pick A "Deck", light panel; pile on touch; list under reduced motion | done | `611ee5a`; `lib/deck.test.ts` "picks list under reduced motion, deck where held, pile elsewhere"; `lib/deck.client.test.ts` "phones and touch: the pile…"; fps site 119.9 vs demo 120.2, 0 frames over 20 ms (`compare/dark-exp/e1/numbers.json`); `compare/dark-exp/e1/index.html`; final/1440-light-exp-1..5 (same) |
| A5 | Projects: three projects, owner pick B "Chapters", ELOKA not a project | done | `e340f54`, `9cb744b`; `components/sections/Projects.test.tsx` "renders the three projects as cards and chapters in the built HTML…" and "there is no ELOKA project page…"; `compare/6i/index.html`; final/1440-light-projects-1..3 (same) |
| A6 | Skills, education, certificates: owner pick "Web", light tone | done | `9b2d478`; `lib/skillsWeb.test.ts` "one hub per group on an oval…"; `lib/skillsTone.test.ts` "meets AA: text 4.5:1, lines, edges and fills 3:1"; `compare/picks/skills/`; final/1440-light-skills-hub, final/1440-light-study (same) |
| A7 | The run: laptop zoom, float, three lines, tunnel, glass B | done | `48a87d8`, `4da2efc`; 28 of 33 pairs same, draw calls 43/76 = demo (NOTES 6d row); `final/fps.json` run-glass 120.1 light, 119.5 dark; final/1440-light-run-1..3, final/1440-light-glass-1..4 (same) |
| A8 | Contact: heading, form, tracker, links, privacy line, avatar | done | `258e424`, `18b0f22`; `compare/6e/measure.json` (avatar clears heading, links and form at 5 sizes); `compare/8/index.html`; final/1440-light-contact (same) |
| A9 | Footer with links and back to top | done | `bb27b2d`; `compare/4b/site/*-footer.png`; `lib/ideas.test.ts` "footer fill: 0 when the footer arrives…"; final/1440-light-footer (same) |
| A10 | Menu: small drop card, 8 numbered links, Escape closes | done | `bb27b2d`; `components/Header.test.tsx` "has eight numbered links…" and "closes on Escape and returns focus to the button"; `compare/4b/site/*-menu-open.png`; final/1440-light-menu-open (same) |
| A11 | Loader that never hides text | done | `components/Loader.test.tsx` "marks the wipe start…"; `routes/home.test.tsx` "hides the loader without JavaScript and under reduced motion or noload" |
| A12 | Project pages `/work/<slug>`: problem, build, stack, links, map; no 3D code | done | `verify/build-output.test.ts` "/work/${slug} has its title, text, stack and links" and "/work/${slug} loads no scene or loader code"; `verify/preview.test.ts`; `compare/6b/site/1440-f-direct-landing.png`; final/390-light-project-page-top (same) |
| A13 | 404 page | done | `verify/build-output.test.ts` "writes a 404 page and the SPA fallback"; `verify/seo.test.ts` "is noindex, with no canonical link" |
| A14 | Header hides on scroll down, back on scroll up | done | `50cb8d6`; `lib/headerHide.test.ts` "hides while scrolling down past the first 120 px, and not before"; `lib/headerHide.client.test.ts` "hides on scroll down and comes back on a small scroll up" |

### B. Motion (PLAN section 1.1, "our version")

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| B1 | M1 loader: bar turns into the first job token | done | `147e01f`; `lib/scenes.test.ts` "waits INTRO_DELAY_S after the wipe, then grows the first token…"; `compare/6a/handoff/1440-handoff-*.jpg` |
| B2 | M2 masked line rise below the fold; hero text never hidden | done | `routes/home.test.tsx` "hides entrances only under html.js:not(.rm)"; `verify/build-output.test.ts` "contains every content string" |
| B3 | M3 tokens pushed by the pointer; head follows the pointer | done | `lib/scenes.test.ts` "moves the same way for the same seed"; `lib/mount.test.ts` "touch: a drag moves the pointer…"; `compare/6a/index.html` |
| B4 | M4 button hover timings | done | `compare/4b/site/*-menu-hover.png` vs `compare/4b/demo/` (Fable: same); final/1440-light-menu-hover (same) |
| B5 | M5 menu drop card with tilt-and-fall close | done | `bb27b2d`; `components/Header.test.tsx` "opens and closes with the button…"; `compare/4b/index.html` |
| B6 | M6 headline rise | done | `routes/home.test.tsx` "hides entrances only under html.js:not(.rm)"; `compare/6b/index.html` |
| B7 | M7 ribbon drawn by scroll | done | `lib/motion.test.ts` "draws the ribbon as clamp01((H * 0.85 - top) / (height * 0.95))"; `compare/6b/site/1440-a-ribbon-1..3.png` |
| B8 | M8 hero token unfolds into Experience (now: lands in Deck slot 1) | done | `611ee5a`; `lib/deck.test.ts` "lands in the first slot (the recommended answer; one constant to change)"; `lib/deck.client.test.ts` "M8: the token flies in during the approach and is gone once the section is held"; `compare/dark-exp/e1/site/light-1440-1-enter.png` |
| B9 | M9 card lean with scroll speed (High, mouse) | done | `lib/motion.test.ts` "leans cards by vel * 0.09, clamped to ±4.5 degrees"; `lib/cardLean.test.ts` "never leans on Medium, in the stacked layout, or under reduced motion"; `compare/6b/site/1440-b-cards-mid-wheel.png` |
| B10 | M10 card hover: arrow, title shift, slight zoom | done | `compare/6b/site/1440-c-card-hover.png`, `390-c-card-hover.png` |
| B11 | M11 card grows into the project page; cross-fade under reduced motion | done | `7cca943`; `lib/cardFly.test.ts` "flies the picture from the card's rect to the full window…" and "under reduced motion: no fly…"; `compare/6b/site/1440-d-fly-400ms.png`, `1440-g-back-veil-200ms.png` |
| B12 | M12 laptop zoom, light to dark | done | `lib/run.test.ts` "z = 1 (p >= 0.1): the screen covers the window with 5 % to spare…"; `compare/6d/site/1440-p0.03.png` .. `1440-p0.1.png` |
| B13 | M13 avatar floats with a ring | done | `48a87d8`; `compare/6d/site/1440-p0.2.png`, `1440-p0.33.png` |
| B14 | M14 three lines, then spread and pass | done | `lib/run.test.ts` "the three lines: hidden, fade in over 0.3–0.36, hold, then spread…"; `compare/9a/lines/*.png` |
| B15 | M15 tunnel of gates that light in order | done | `lib/scenes.test.ts` "has 46 gates and 420 blocks on High, 26 and 150 on Medium"; fps 119.9 vs 119.9 over p 0.9-0.99 (NOTES 6d row); `compare/6d/site/1440-p0.62.png` .. `1440-p0.99.png` |
| B16 | M16 closing scene: avatar waves, tokens drift | done | `258e424`; `lib/mount.test.ts` "cheer() reaches the stage once per call…"; `compare/6e/index.html` |
| B17 | M17 next-page strip: not used (plan says so) | done | Nothing to build: PLAN 1.1 row M17 "Not used" |
| B18 | M18 phone: same story, stacked | done | `compare/9b/index.html` (5 sizes x 2 themes); final/390-light-* (38 same, 2 better; `still-run` was worse and is fixed in `4491fff`, `compare/final-fix/`) |

### C. Owner's picks and later additions

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| C1 | Background loop "Pipeline" behind every section | done | `e340f54`; `final/fps.json` loop-behind-section 120.2 light (demo 118.1); speed-9a "the Pipeline loop runs behind every section on both" |
| C2 | Tunnel icon tiles | done | `lib/scene3d.test.ts` "has the demo's 35 one-tone marks…"; `compare/6h/index.html` |
| C3 | Glass break B "Through the last gate", reversible by scroll | done | `4da2efc`; `lib/scene3d.test.ts` "is driven by the scroll both ways…"; fps 120.3 vs demo 120.0 (NOTES picks row); `compare/picks/glassb-demo-*.jpg` vs `glassb-site-*.jpg` (6 pairs) |
| C4 | Companion avatar in the margin | done | `lib/scene3d.test.ts` "fits only with a mouse, a 64 px margin (1280 px wide) and never in the Still tier", "acts out each section as the demo…"; `compare/6h/index.html` |
| C5 | Custom cursor (dot + ring, desktop only) | done | `lib/cursor.test.ts` "a project (data-cursor=view) is 'view'…", "moves 1 - e^(-15 dt) of the way each frame…"; `compare/6j/index.html` |
| C6 | Visitor count + like (no cookies, undo) | done | `d392609`, `f35d33f`, `222e7a0`; `api/src/counter.test.ts` "counts the caller once ever…", "like and unlike are idempotent…"; `lib/counter.test.ts` "a second press takes the like back (DELETE)"; `components/HeroCount.test.tsx` "phase 9b item 12…" |
| C7 | Module maps on project pages only | done | `lib/moduleMap.test.ts` "the token walks the route with the scroll…"; `Projects.test.tsx` "every project page has its map under “How it’s built”…" |
| C8 | Seven picked ideas, step rail with numbers, Daylight background | done | `d0371cd`; `lib/ideas.test.ts` (job log, area pill, step rail, footer fill, markers, counting numbers, local time) and "Daylight: nine fields…"; `compare/6g/index.html` |
| C9 | ELOKA only in Experience, general words | done | `9cb744b`; `content/src/content.test.ts` (deny list); `lib/skillsWeb.test.ts` "…ELOKA comes from its story only (no longer a project)" |
| C10 | Privacy line; browser name no longer stored | done | `c5eca9e` (migration 004); `api/src/counter.test.ts` "is not in any query parameter, any stored row, or any log line" |
| C11 | Sent message as a 3D token (shown only where clear) | done | `18b0f22`; `lib/contact/mailPath.test.ts` rules (a), (b), (c); `compare/8/site/1440x900-token-1-received.png` .. `token-3-sent-cheer.png` |
| C12 | Hand-built avatar, soft clay | done | `lib/scenes.test.ts` "builds the hand-made avatar and poses it, including fall as float" |
| C13 | Figtree font, self-hosted | done | `bb27b2d`; speed-9a "Third-party requests: none" |

### D. Dark mode

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| D1 | First visit follows the device; choice saved in `theme`; no clock | done | `61fd47f`; `e2e/theme.e2e.test.ts` "device ${device}, saved ${saved} -> ${want}, no flash, clean console" (4 cases); `lib/theme.client.test.ts` "follows the device when nothing is saved, and writes nothing" |
| D2 | Sun/moon toggle shows what a press gives; 600 ms fade; instant under reduced motion | done | `components/ThemeToggle.test.tsx` "is a plain button with both icons, named by what a press does"; `e2e/theme.e2e.test.ts` "reduced motion: the flip is instant…", "without reduced motion the flip arrives within the 600 ms fade" |
| D3 | No flash of the wrong theme; no hydration warning | done | `e2e/theme.e2e.test.ts` "start: one theme from first paint"; `ThemeToggle.test.tsx` "prerenders as light and hydrates over a dark page without a mismatch" |
| D4 | AA contrast in both themes (text 4.5:1, UI 3:1) | partly | `lib/tokens.test.ts` "${fg} on ${bg} is 4.5:1 or 3:1 or more" (worked out from tokens). Missing: contrast measured from pictures, as the quality bar asks |
| D5 | Deeper amber for thin marks in light; focus ring outer line | done | `lib/tokens.test.ts` "keeps bright amber for fills and uses the deeper one only for thin marks in light"; final/1440-light-toggle-focus, final/390-dark-link-focus (same) |
| D6 | Readability fixes (contact text at 768, run text under reduced motion, Back pill, amber "02") | done | `compare/dark-exp/k4/*.jpg` (contact 390/768/900, project-back, run-rm, both themes); `lib/tokens.test.ts` "the card of What I do carries the live number at 3:1…" |
| D7 | No-JS dark block; print always light | done | `lib/tokens.test.ts` "the no-JavaScript block applies on a dark screen and nowhere else…"; `e2e/theme.e2e.test.ts` "is always light, even when the page is dark" |
| D8 | 3D in dark: every scene follows the theme in place | done | `60e1993`; `lib/theme3d.test.ts` "a flip to dark and back makes nothing…"; `compare/dark-exp/k5/index.html` (19 moments light/dark; a page pressed to dark equals one opened dark) |
| D9 | Dark fps within 2 fps of light; draw calls equal | done | `final/fps.json` first run: hero 120.1 dark vs 119.0 light, run-glass 119.5 vs 120.1, contact 120.2 vs 120.1. Re-measured with nothing else running (the 81.4 was a busy-Mac glitch): About, What I do, Skills light 120.1-120.3, dark 120.1-122.0, 3 rounds, p95 8.7-9.3 ms, no frame over 20 ms. Draw calls equal: NOTES S2 line for `60e1993`, no number file |
| D10 | Glass B in dark: flash held to 45 % | done | `lib/theme3d.test.ts` "the flash at the break: light untouched; dark held to 45 %…"; `compare/dark-exp/k5/site-glass-*-dark.jpg` |
| D11 | Light page has no near-black panels (owner rule) | done | `lib/skillsTone.test.ts` "keeps no dark-window colour in the web rules"; `compare/dark-exp/e1/site/light-1440-*.png` |

### E. Tiers, layout, reduced motion, no JavaScript

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| E1 | High tier (every device starts here) | done | `lib/tier.test.ts` "is High otherwise, phones included…"; `final/fps.json` |
| E2 | Medium tier (ratio 1.25, 26 gates, 150 blocks, full tokens) | done | `lib/tier.test.ts` "step High 2 → High 1.5 → Medium 1.25 → Still"; `lib/scenes.test.ts` "…26 and 150 on Medium"; `compare/dark-exp/k5/site-medium-*.jpg`; no final Medium pairs were taken (only the earlier k5 pictures) |
| E3 | Still tier: no canvas, a still picture per scene, form works | done | `components/Stage.test.tsx` "without WebGL2 the tier is Still: no canvas, no 3D classes" (committed); the stills (`lib/stillPictures.test.ts`, `public/stills/`) are committed in `e29c2a1`; `compare/9b-3d/still-*.png`; final/390-light-still-hero (same); the worse Still-tier pairs are fixed in `4491fff` |
| E4 | A tier change never moves the layout; a 3D error drops to Still | done | `lib/mount.test.ts` "steps 2 → 1.5 (resize only), → Medium…, → Still (teardown); never back up", "an error in resize drops to Still with body.no3d"; `Stage.test.tsx` "a forced error in stage creation… keeps the page text" |
| E5 | Render loop stops when the tab is hidden or no 3D is on screen | done | `lib/loop.test.ts` "gives dt capped at 0.05 s, ms 0 on the first frame, and pauses while the tab is hidden"; `lib/mount.test.ts` "…skips only the draw while the hero is off screen"; footer alone draws 0 frames (NOTES 6e row) |
| E6 | Two layout modes, pinned and stacked, fixed at load | done | `lib/deck.test.ts` "picks list under reduced motion, deck where held, pile elsewhere"; `lib/chapters.client.test.ts` "the stacked layout (phones, touch, reduced motion): does nothing"; `lib/areas.client.test.ts` "in the stacked layout only builds the drawings…" |
| E7 | Reduced motion: nothing keeps moving, all content there | done | `lib/run.client.test.ts` "reduced motion: writes nothing…"; `lib/mount.test.ts` "frozen (reduced motion): the cheer pose is one still redraw…"; `compare/9b/pass.json` runningAnims [] after 3 s; `compare/dark-exp/k5/*-rm-*.jpg`. The menu and tracker fixes (9b item 7) are committed in `e29c2a1`. final/390-light-rm-* (same) |
| E8 | No JavaScript: name, statement, experience, projects, links, email readable | done | `verify/build-output.test.ts` "contains every content string"; `verify/security.test.ts` "the built form posts to # and its Send button is disabled until the script is ready; a noscript line points to email"; `compare/dark-exp/e1/site/nojs-*.png`; final/390-light-nojs-full (same) |
| E9 | `?tier=` override and fixed seed for captures | done | `lib/tier.test.ts` "lets ?tier= win over everything"; `lib/scenes.test.ts` "is the demo's LCG: same seed, same sequence" |

### F. Phones and accessibility

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| F1 | Phone sizes 390x844, 360x800, 375x667, 768x1024, 844x390, both themes: no overflow, no target under 44 px | done | `compare/9b/pass.json` (10 runs: issues 0, small targets 0, overflow 0); `compare/9b/index.html`. The fixes are committed in `e29c2a1` |
| F2 | Safe areas (`viewport-fit=cover`, insets) | partly | 9b audit item 1 committed in `e29c2a1`. Real inset values need a real phone |
| F3 | Canvas fits the visible screen (100dvh); toolbar moves do not rebuild | done | `lib/steadyHeight.test.ts` "with touch the scroll height holds still through toolbar steps" (committed in `e29c2a1`); `compare/9b-3d/checks-toolbar.json` (builds 1, canvas = innerHeight); `compare/9b-3d/toolbar-*.png` |
| F4 | Menu scrolls in landscape | done | `compare/9b/pass.json` 844x390 lastRow scrollable true (committed in `e29c2a1`) |
| F5 | Keyboard: skip link, focus order, menu keeps focus inside, Escape | done | `Header.test.tsx` "traps Tab inside the button and the rows while the menu is open (brief 9b item 5)" (committed in `e29c2a1`); `compare/9b/pass.json` firstTab "Skip to content", afterSkip "inside main: See my work", menuTrapEscaped false; `compare/dark-exp/e1/site/check-1440-keyboard-slot3.png` |
| F6 | Visible focus | done | `compare/9b/pass.json` ring "solid 3px" at every size and theme; final/1440-light-toggle-focus (same) |
| F7 | Headings in order (project pages h1 then h2) | done | `compare/9b/pass.json` headings list; project page h2 change is committed in `e29c2a1` |
| F8 | Screen-reader names and announcements (like, form errors, Deck slots) | done | `HeroCount.test.tsx` "the like count is silent on load and announced after a press, both ways"; `222e7a0` (form errors `role="alert"`); `deck.client.test.ts` "a slot press scrolls to where its story rests and announces it once it is in front" |
| F9 | axe: no serious issue | unverified | Last axe run was phase 5 (`fdefe09`, NOTES). None since dark mode, Deck or 9b |
| F10 | Landscape phones wider than 900 px (932x430) | not done | 9b audit item 9: "not changed; 932x430 not in the pass list, needs a look" |
| F11 | Test on a real Android phone and iPhone | not done | Needs the owner's phone (PLAN 2, Q8) |

### G. Budgets (PLAN section 7)

Accessibility, reduced motion and no-JavaScript rows of section 7 are F, E7 and E8 above.

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| G1 | First readable text under 1.5 s on a laptop | partly | speed-9a: Lighthouse desktop FCP 247 ms, Playwright 60-68 ms. Measured at `b02e5c5`, before dark mode, Deck and 9b |
| G2 | Phone LCP 2.5 s or less | partly | speed-9a: 908 ms (score 99). Same caveat as G1 |
| G3 | Layout shift 0.05 or less | partly | speed-9a: 0.0001 at 1440 and 390, Lighthouse 0. Same caveat as G1 |
| G4 | JS before any 3D 250 KB gz or less | done | `verify/build-output.test.ts` "stays within the budgets: up-front JS <= 250 KB gz, 3D chunk <= 350 KB gz" (runs in every CI); 164.6 KB at `b02e5c5` |
| G5 | 3D code 350 KB gz or less, after first paint | done | Same test; "three.js is in one lazily loaded chunk…"; 181.0 KB gz (speed-9a) |
| G6 | First 3D frame within 3 s of first paint | partly | speed-9a: desk 132-140 ms, phone preset 1828-1857 ms. Same caveat as G1 |
| G7 | 3D assets: no model files, textures 1 MB or less | done | speed-9a "no model files, no texture files"; stills 1.4-12 KB each (9b audit item 11) |
| G8 | 60 fps on the Mac at High | done | `final/fps.json` and the quiet re-measure: light 119.0-120.3, dark 119.5-122.0 (all above 60) |
| G9 | 30 fps on the owner's phone at Medium | unverified | Not measurable here (speed-9a: "needs the owner's phone") |
| G10 | Draw calls 150 or fewer | done | speed-9a: max 89 (hero 89, sections 44, run 87, contact 73-75) |
| G11 | No third-party requests at runtime | done | speed-9a "none"; `verify/security.test.ts` "allows nothing looser: no unsafe-inline, unsafe-eval or strict-dynamic…" |

### H. API and email worker (PLAN 5.2)

All test files are under `site/apps/api/src/`.

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| H1 | `GET /api/contact/ticket` | done | `app.test.ts` "returns a signed timestamp from the clock"; `security.test.ts` "are valid from 3 seconds to 2 hours old, inclusive" |
| H2 | `POST /api/contact`: limits, 400, 413, 429, no-store | done | `a0045a2`; `app.test.ts` "returns 400 with field names and short messages only", "returns 413 with a JSON body when the body is over 10 KB", "rate limit: the 6th request in an hour from one address gets 429 JSON" |
| H3 | Trap rules: fake 202, nothing stored | done | `app.test.ts` "trap rules: a hit looks like success and stores nothing" (8 tests); browser run: 0 rows, 0 mail files (`compare/8/report-cases.json`) |
| H4 | `GET /api/contact/:id/status`: stage only, header token, same 404, 120/min | done | `app.test.ts` "returns only the stage, with no-store", "wrong token, unknown id, malformed id, missing token and expired token all give the same 404", "has its own limit of 120 a minute" |
| H5 | `GET /api/health`: ok / degraded only | done | `app.test.ts` "degraded when an owner_notify row died in the last 7 days; ok again after 7 days", "degraded while the worker has paused sending" |
| H6 | Counter routes: `POST /api/visit`, `GET /api/stats`, `PUT`/`DELETE /api/like` | done | `counter.test.ts` "a like without a visit is 409…", "like and unlike without the web's Origin are 403…" |
| H7 | Status token: 32 bytes, SHA-256 stored, 15 min | done | `security.test.ts` "tokens are 32 random bytes in base64url, stored as SHA-256 hex" |
| H8 | Address stored only as an HMAC | done | `security.test.ts` "the address HMAC depends on the secret and does not contain the address" |
| H9 | Save: message + owner_notify in one transaction, then NOTIFY; ack row only when the switch is on | done | `app.test.ts` "stores the message and one owner_notify row in one go…", "sends NOTIFY email_outbox after the commit", "adds a visitor_ack row only when the switch is on" |
| H10 | Claim: LISTEN + 30 s timer, SKIP LOCKED, owner first | done | `a3515f6`; `worker/send.test.ts` "takes owner_notify first, then the oldest…", "two claims at once on separate connections never take the same row"; `worker/loop.test.ts` "POST /api/contact wakes the worker without waiting for the 30-second timer", "the timer still drains when LISTEN cannot connect" |
| H11 | Caps 50 / 20 over a rolling 24 h, inside the claim | done | `98e5747`; `worker/caps.test.ts` "with 50 owner_notify sent in the last 24 h, a new pending one is not claimed and keeps attempts 0", "a row sent 25 hours ago does not count (rolling window)" |
| H12 | Send with Nodemailer, timeouts 30 s or less | done | `worker/errors.test.ts` "connection, greeting, DNS and socket timeouts are all 30 s or less…", "a working server: the send resolves with the Message-ID" (local test SMTP server) |
| H13 | Conditional finish | done | `worker/send.test.ts` "a success after the row was taken back updates nothing and logs it", "matches the lock time to the microsecond…" |
| H14 | Failure: login or config error pauses, no attempt used, retry every 5 min, degraded | done | `worker/send.test.ts` "auth failure → pending with attempts unchanged, sending paused, health degraded…"; `worker/loop.test.ts` "while paused, nothing is claimed until the 5-minute retry…" |
| H15 | Failure: owner temporary, 1 min … 24 h, then dead | done | `worker/send.test.ts` "owner_notify waits 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h; the failure after the 24 h wait (the 9th attempt) → dead" |
| H16 | Failure: visitor ack retried only before DATA, at most 3 | done | `worker/send.test.ts` "visitor_ack: a failure before DATA is retried, three attempts at most"; `worker/errors.test.ts` "visitor_ack: before DATA up to three attempts; after DATA never again" |
| H17 | Failure: permanent rejection → dead | done | `worker/errors.test.ts` "config: back to pending in 5 minutes without using the attempt; permanent: dead" |
| H18 | Sweep: stuck over 2 min; owner back to pending, ack dead; acks cancelled when off | done | `worker/maintenance.test.ts` "a stuck visitor_ack → dead, even on its first attempt…", "pending acks are cancelled when the switch is off…" |
| H19 | Tools: `outbox:list`, `outbox:requeue` | done | `tools/outbox.test.ts` "prints counts by status and kind and the dead rows' ids, with no @…", "--all-dead: every dead owner_notify row, and nothing else…" |
| H20 | Shutdown on SIGTERM finishes the send | done | `worker/loop.test.ts` "SIGTERM during a send: the worker process finishes the send, then exits 0" |
| H21 | Retention: messages older than 12 months deleted daily | done | `worker/maintenance.test.ts` "deletes a 13-month-old message with its outbox rows and keeps an 11-month-old one", "runs at most once per 24 hours" |
| H22 | Emails: owner mail with Reply-To only; ack off by default, no visitor words | done | `worker/send.test.ts` "header-like text and %0d%0a… cannot add a header; only Reply-To carries visitor text", "visitor_ack: To is the address only, a fixed subject and text…"; `worker/caps.test.ts` "with VISITOR_ACK off the worker never claims an ack…" |
| H23 | Logs never hold name, email, message or token | done | `app.test.ts` "never contain the visitor's name, email, message, company or status token"; `worker/send.test.ts` "never carry the visitor's address, name or words…" |
| H24 | helmet, CORS allow-list, trust proxy refused as `true` | done | `app.test.ts` "CORS: the web origin gets the headers; another origin does not", "helmet headers are set and the framework is not named"; `config.test.ts` "refuses TRUST_PROXY=true…" |
| H25 | Migrations runner; config refuses missing values | done | `db/migrate.test.ts` "are recorded once and a second run applies nothing"; `config.test.ts` "refuses to start on a missing value and names it, never the values" |
| H26 | Dev and test mail written to local files | done | `worker/send.test.ts` "writes each sent message to MAIL_OUT_DIR/<timestamp>-<outboxId>.json" |
| H27 | End to end: form post → worker → one mail file → sent | done | `e2e.test.ts` "POST /api/contact → worker drains → exactly one mail file → status sent" |

### I. Contact form and tracker (web)

Test files under `site/apps/web/app/`.

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| I1 | Validation, errors shown and announced | done | `sections/Contact.test.tsx` "bad fields: red border, the demo's error lines, focus on the first, and nothing sent"; `compare/8/site/*-2-errors.png` |
| I2 | Tracker state: received | done | `lib/contact/queue.test.ts` "shows Received at once on the 202"; `compare/8/site/1440x900-token-1-received.png` |
| I3 | Tracker state: sending | done | `queue.test.ts` "a fast send still plays Received, Sending, Sent, each for at least 700 ms"; `compare/8/site/1440x900-token-2-sending.png` |
| I4 | Tracker state: sent (and the avatar cheers) | done | `Contact.test.tsx` "sends and plays Received, Sending, Sent; the token stays in memory; Sent cheers once"; real API runs at 390 and 375: 1 mail file, 1 cheer each (`compare/8/report-sizes.json`); `compare/8/site/*-3-tracker-sent.png` |
| I5 | Tracker state: delayed | done | `queue.test.ts` "received for more than 20 s shows the delayed text"; real run: delayed at 20.0 s (`compare/8/report-compare_delayed_saved.json`); `compare/8/site/*-4-tracker-delayed.png` |
| I6 | Tracker state: saved, with the mailto link | done | `Contact.test.tsx` "saved: Sending, then the saved line with the mailto link; no cheer"; real run (`report-compare_delayed_saved.json`); `compare/8/site/*-5-tracker-saved.png` |
| I7 | Client rules: poll 1 s up to 30 s, 8 s POST limit, mailto fallback | done | `lib/contact/session.test.ts` "polls once a second and stops at Sent", "the 8 s timeout on the send is a plain failure"; `Contact.test.tsx` "a failed send keeps the form filled and offers the filled-in mailto link"; `compare/8/site/*-6-mailto-line.png` |
| I8 | Fresh ticket after 90 min, one resend on a ticket 400 | done | `session.test.ts` "fetches a new ticket when the kept one is older than 90 minutes", "a 400 on the ticket: a new ticket and one silent resend" |

### J. Security, search, going live

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| J1 | Strict CSP per page (hashes, no unsafe-inline, no style attributes) | done | `verify/security.test.ts` "every inline script of every built page (JSON-LD included) has its hash in that page's own policy", "no page has a style attribute or an on… event attribute (F10…)" |
| J2 | Shared headers: nosniff, Referrer, Permissions, X-Frame DENY, COOP, CORP | done | `apps/web/scripts/csp.mjs` lines 105-111 at `63fecc6`; `verify/security.test.ts` "/* comes first with the shared headers…" |
| J3 | HSTS header | done | Added to `csp.mjs`, committed in `e29c2a1` |
| J4 | 9c fixes F1-F10 | done | F1 `Contact.test.tsx` "phase 9c F1…"; F2 `verify/security.test.ts`; F3 "every outside link… has rel noopener noreferrer"; F4 `packages/shared/src/index.test.ts` "refuses line breaks, separators, bidi and control characters…"; F5, F8 `config.test.ts`; F6 `app.test.ts` "…never cached"; F7, F9 `c5eca9e` |
| J5 | 9c F11 release check (no debug probe, `VITE_API_URL` set) | partly | `apps/web/scripts/release-check.mjs` exists; no recorded run or test |
| J6 | 9c live probes (header injection, rate-limit bypass, big bodies, token guessing) | partly | Covered by unit tests (H2, H4, H22, `counter.test.ts` "X-Forwarded-For with TRUST_PROXY off"); the live run in `compare/9c/security.md` section 7 is not recorded |
| J7 | Dependency audit and secrets scan | partly | 0 advisories, secrets clean on 5 Dec at `98e5747` (`compare/9c/security.md`); not re-run since (13 commits) |
| J8 | Search basics: titles, canonical, JSON-LD, sitemap, robots | done | `e340f54`; `verify/seo.test.ts` "is one data block with the name, job title and public profile links, and no email", "the sitemap lists every page and nothing else" |
| J9 | Favicon and 1200x630 share pictures | done | `verify/seo.test.ts` "links the favicon set from every page", "has a 1200×630 share picture for every page" |
| J10 | Deploy files (Dockerfile, fly.toml, .dockerignore, README) | partly | `63fecc6` (files in `site/deploy/`); never built or tried |
| J11 | `docs/GOING-LIVE.md` | done | Written (prices with URL and date). The stale lines (deploy/ missing, `_headers` not generated, Dockerfile to write, headers script "to be written") are fixed: updated 6 Dec |
| J12 | `docs/HOSTING-OPTIONS.md` | done | File present, prices with source and date |
| J13 | Nothing pushed, deployed or bought | done | `git remote -v` in `site/` is empty; GOING-LIVE.md "Nothing has been bought, signed up for, deployed or uploaded" |

### K. Quality bar and process

| # | Item | Status | Evidence |
| --- | --- | --- | --- |
| K1 | Final side by side: every section and state, 1440/768/390, light and dark, with verdicts | done | All 246 pairs: 1440, 768 and 390, light and dark, with verdicts (226 same, 8 better, 12 worse). The 12 worse are fixed and re-taken in `compare/final-fix/` (`4491fff`). No Medium-tier pairs |
| K2 | CI green on the final tree | done | Full CI green on `4491fff`: 806 tests (205 + 528 + 15 + 6 + 52) |
| K3 | CodeRabbit on the 9b round 2 work | done | 9b round 2 `e29c2a1`: CodeRabbit 1 minor finding, fixed; `4491fff`: 0 findings |
| K4 | Owner looks at the running site after 6a and 6d (Mac and phone) | unverified | NOTES: "he looks in the morning"; no record that he did |
| K5 | One canvas, one render loop, everything disposed on route change | done | `lib/loop.test.ts` "runs dom ticks before draw ticks…"; `lib/deck.client.test.ts` "undoes everything on a route change"; `lib/scene3d.test.ts` "frees every geometry and material it made…" |
| K6 | Motion driven by scroll only (clock only for shake, flash, sparkle) | done | `lib/scene3d.test.ts` "only the beat runs on the clock: the same scroll at another time shakes the camera only right after the hit" |

---

## Open / unverified (what is missing)

Settled on 6 Dec night: the 9b round 2 commit (`e29c2a1`), the dark loop speed, the final pairs and verdicts, CI and CodeRabbit, GOING-LIVE.md. Still open:

1. **Speed numbers on the final build** (G1, G2, G3, G6): last measured at `b02e5c5`. Re-run Lighthouse and the CLS scroll on `4491fff`.
2. **axe** (F9): run on `/` and `/work/*`, light and dark, phone and desktop.
3. **Contrast from pictures** (D4): only token maths so far.
4. **Landscape phones over 900 px** (F10): look at 932x430 before any media-query change.
5. **Security re-checks** (J5, J6, J7): run the release check, the live probes, `npm audit` and a secrets scan before going live.
6. **Deploy files** (J10): a local `docker build` would prove the Dockerfile (heavy; needs the lock).
7. **Owner's phone** (F2, F11, G9, K4): 30 fps at Medium, safe areas on a notch, the toolbar fix.
8. **Medium tier** has no final demo-vs-site pairs.

## Decisions for the owner

| # | Decision | Status now |
| --- | --- | --- |
| O1 | Where the hero token lands in the Deck | Built: **slot 1** (top right), recommended. Other choice ready behind one constant: `TOKEN_LANDS_IN = "sheet"` (tested). Waiting for his pick |
| O2 | Go live (Stop 4) | Not asked yet. Plan: Cloudflare pages + Fly.io Singapore API + Fly Postgres, about $3.70-5 a month (`docs/GOING-LIVE.md`) |
| O3 | Domain | Open: none, or one (about $8-11 a year) |
| O4 | Mail account | Open: Gmail app password (no domain) or Resend (needs a domain) |
| O5 | Visitor "I got your message" mail | Off by default (abuse risk). His call |
| O6 | Challenge widget on the form | Not built (PLAN 11 "to ask later"). His call |
| O7 | How long messages are kept | 12 months by default. His call |
| O8 | A faded letter crosses the avatar's face in the run (p 0.5-0.56) | Kept as in the demo. His call (fade lines out earlier) |
| O9 | Avatar passes behind the contact text while scrolling, wide screens | Kept as in the demo. His call |
| O10 | Project screenshots | Drawn placeholders until he sends screenshots |
| O11 | Demo still opens on the old Experience track | Deck is `?expLook=a`; one line to make it the demo default if he wants |
| O12 | Resume download, CGPA | Off (his earlier answer); waits for a fixed resume |
