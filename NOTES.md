# Portfolio — progress notes

Read `PLAN.md` first, then this file. Newest entry on top.

## When the owner says "continue"

A new chat remembers nothing from the old one. Everything it needs is in this folder. Do this, in order:

1. Read `PLAN.md` (Part 1, then rules 0.1 to 0.12 and section 9), then this whole file.
2. Find the next step in the table below. Do not skip ahead.
3. Follow the rules that matter most: Fable plans and checks, Opus builds, Sonnet builds the easy steps; effort is only medium or high; one builder at a time (8 GB Mac); nothing may be worse than the demo; no website code before the owner approves the demo; no push, no deploy, no spending without his yes; ask him questions as multiple choice.
4. After each step: run its checks, add an entry to this file, and tell him in a few plain lines what was done.

| # | Step | Status |
| --- | --- | --- |
| A | Plan | Done |
| B | Clickable demo (`design/demo/Portfolio-demo.html`) | Done |
| C | Demo changes | None asked: approved as is |
| D | He approves the demo (Stop 3) | **Done 5 Dec 2026** |
| E | Build, PLAN.md section 9, starting at 4a (Sonnet, medium) | **Done 6 Dec 2026** (S3 `e29c2a1`, S4 `4491fff`, S5 GOING-LIVE.md) |
| F | Stop 4: owner decides about going live | **Next** |

**So "continue" now means:** the build is finished; ask the owner the Stop 4 going-live questions (`docs/GOING-LIVE.md`).

## 6 Dec 2026, night — build finished; next is Stop 4

S3 to S5 of the end-to-end prompt are done. The owner now decides about going live (Stop 4). Nothing is pushed, deployed or bought.

- **S3 9b round 2** committed `e29c2a1`: CI + CodeRabbit (1 minor finding, fixed).
- **Local start scripts** committed `054a88f`.
- **S4 9d final check** done: 246 pairs (1440, 768, 390, light and dark): 226 same, 8 better, 12 worse. All 12 worse fixed in `4491fff` and re-taken in `design/shots/compare/final-fix/`. Full CI green on `4491fff` (806 tests), CodeRabbit 0. Dark loop fps re-measured quiet: 120.1-122.0 (the 81.4 was a busy-Mac glitch).
- **S5** `docs/GOING-LIVE.md` updated (6 Dec).
- `docs/COMPLETENESS.md` refreshed: done 126, partly 10, not done 2, unverified 3 (of 141).
- **Next step = Stop 4:** the owner decides about going live (domain, mail account, hosting, his phone test). Still open before then: speed re-run, axe, contrast from pictures, 932x430, security re-checks, a Docker build, Medium-tier pairs.

## 5 Dec 2026 — Stop 3 approved; build starts

Owner, in the question dialog after "continue, some changes are done in the plan, so accordingly start implementing this project with their respective models":
- **Demo approved as is** (Stop 3). The two ideas the demo lacks (hero token unfolding into the Experience track, M8; the sent message as a 3D token) are built straight into the site: M8 in phase 6c, the 3D token in phase 8.
- **Font: Figtree** (open licence, self-hosted, downloaded in 4b).
- **Avatar finish: soft clay** (only finish shipped).
- Words: the demo's text is the approved copy. `design/copy-deck.md` is not written separately; `site/content/` (phase 5) is the copy, ported from `design/demo/src/content.js` and `body.html`.

Overnight 5–6 Dec, owner going to sleep (question dialog):
- **Build as far as it goes**, phase by phase, each checked and committed locally; stop only at going live (Stop 4) or if something needs him.
- **"What I do" moves sideways with the scroll** (owner, 5 Dec, after trying it in the demo): yes to the scroll version as in the demo (Demo controls "What I do: Scroll / List"), pace as it is (PACE 0.72, about 4 screens), keep the small lean. Phones, touch, reduced motion and no JS keep the list. Two earlier tries were rejected: Skills as a pinned track, and swipe cards with ‹ › buttons and drag ("the user experience gets worse when I have to move the cursor"). Built in phase 6f.
- **Header hides on scroll down** (owner, 5 Dec): the fixed header (SOURYA, Let's talk, Menu) slides away while scrolling down and comes back on any scroll up, so it never sits over headings or cards. New (not in the demo). Built in phase 6f.
- **Model and effort by the job** (owner, 5 Dec, replaces "only medium and high"): pick the model and effort from the work's difficulty and quality need, anywhere from low to xhigh; never max, never ultracode. Working map:
  - Fable xhigh: new design ideas and hard design judgement (demo design, the final comparison verdicts).
  - Fable high: checks of hard pieces (3D, backend, security). Fable medium: checks of smaller pieces.
  - Opus high: hard builds (3D, scroll engine, backend, contact). Opus medium: middle builds (porting a finished demo piece with its numbers).
  - Sonnet medium: easy builds (phones, meta tags, docs). Sonnet low or Haiku: mechanical runs (re-taking pictures, renaming, small text edits).
  - Lower effort never means lower quality (memory rule): if a cheaper run's result is weaker than the reference, it is redone one level up.
- **Privacy line** (owner, 5 Dec, after the 9c code review): stop storing the visitor's browser name (user agent) and reword the form's privacy line so it mentions the scrambled address (ip_hmac) kept only to stop spam. Done in the 9c fix run.
- **Scroll background** (owner, 5 Dec): "while scrolling the website background is very simple, design it as well". Added to the ideas demo: three background options behind a "Background" switch (Plain = approved flat ground). Owner picks after trying it.
- **Lesson (5 Dec, running jobs side by side):** the root CI runs the API tests on `portfolio_test`; two jobs running CI or e2e at the same time truncate each other's rows and fail at random (6f's CI failed while the phase 8 builder ran e2e). Only one job at a time may touch `portfolio_test`; the orchestrator runs the full CI before each commit when no other job is using it.
- **Ideas picked** (owner, 5 Dec, after trying the ideas demo): all seven ideas, the full step rail with numbers, background A Daylight, words as designed (markers, "India · time IST", step 01 "Hello"). Built in phase 6g (`docs/briefs/PHASE-6g.md`).
- **Tunnel icons + endless background loop** (owner, 5 Dec, demo first): about a third of the tunnel's flying pieces become one-tone 3D tech-logo tiles; plus a background that loops forever behind the whole page, four options to compare (Swarm, Pipeline, Tunnel, Planet) behind a "Loop" switch. Fable xhigh designer. The approved ideas state is snapshotted at the scratchpad `ideas-picked/` for 6g.
- **ELOKA** (owner, 5 Dec): story card text now names the 18 strict modules (Spring Modulith; the owner chose "18 strict modules", not "microservices", which would be wrong); ELOKA becomes a 4th project with its own page listing the 18 modules (words in the scratchpad `eloka-content.md`, to be copied into the docs). Demo first.
- **Projects and "Skills and study" redesign** (owner, 5 Dec): Projects from https://www.journalist-house.com/ (ideas only), Skills and study "looks very simple". Two options each behind switches in the demo; 6g holds back the touches inside those sections.
- **Cursor + companion avatar** (owner, 5 Dec, demo first): custom cursor "dot + trailing ring" (grows on links, "View" on project cards; desktop only) with designer 2; the avatar stays with the visitor all the way down as a "companion in the margin" acting out each section, with designer 1.
- **9c API fixes done, not yet committed** (F4–F9 on the API side; migration 004 drops user_agent; new privacy line: "I keep your name, email, company and message for 12 months so I can reply, and a scrambled form of your IP address, used only to stop spam. Nothing else is stored."). Still owed on the web side: F1 form method, F2 CSP hashes, F3 noreferrer, F4 matching rule in validate.ts, F10 inline styles, F11 release check.
- **Glass break** (owner, 5 Dec): the run now ends like Lusion's tunnel, in a calm room where the avatar breaks through a glass pane that shatters into the contact scene; scroll-driven and reversible. Demo first (designer 1), switch "Glass break".
- **View count + like button** (owner, 5 Dec): in the hero bottom line; unique visitors counted once by scrambled IP, no cookies; one like per visitor, press again to undo. API in phase 7d (`docs/briefs/PHASE-7d.md`); look in the demo (designer 2) first.
- **Module maps** (owner, 5 Dec): a small "how it's built" diagram (core box + 4–6 boxes with tech lines, moving dots) on each project page and, if it fits, each Experience card. Words in `docs/module-maps.md`. Demo first (designer 2).
- **Final demo picks** (owner, 6 Dec): Loop Pipeline + tunnel icons; glass break; companion avatar; Projects B Chapters + Skills B Web; module maps on project pages only; custom cursor; visitor count + like; designer's words approved. Snapshot of that demo: scratchpad `final-picks/`. Built in 6h (3D), 6i (Projects/ELOKA/maps), 6j (Skills/cursor/counter), three builders at once with a browser lock.
- **Models again by the job** (owner, 6 Dec, later the same day): Sonnet, Opus and Fable at low to xhigh, chosen per job (design Fable xhigh, hard checks Fable/Opus high, hard builds Opus high, easy builds Sonnet medium, mechanical runs Sonnet low). Replaces the short fully-Opus rule. Never max or ultracode.
- **Lesson (6 Dec, 02:44): too many parallel builders crashed a test Chrome** (swap 6.8/8 GB). Agents may think in parallel, but every heavy command — build, vitest, typecheck, preview, Playwright — takes the shared lock `scratchpad/browser.lock`, one at a time.
- **Search/share words and the no-JS line approved** (owner, 6 Dec): home title "Sourya | AI, software and systems", project titles "<title> | Sourya", 404 "Page not found | Sourya", JSON-LD jobTitle/worksFor without email, share-card "PROJECTS"; contact noscript line "This form needs JavaScript. Please email me instead."
- **Hosting research done:** docs/HOSTING-OPTIONS.md (Cloudflare Pages + Fly.io Singapore, ~$3.70/month; backup Render + Supabase). Owner decides at Stop 4.
- **ELOKA removed from Projects** (owner, 6 Dec: "Do not include Eloka in the project"): back to 3 projects (intro "Three things I built end to end: a social platform, a food delivery app and an AI knowledge base."); /work/eloka, its share image and module map go; the ELOKA Experience card stays. Site and demo both.
- **Redesign of the glass room and What I do** (owner, 6 Dec: "not looking too good"): two Fable designers (glass / areas) make A and B in the demo (`?glassLook=`, `?areasLook=`), two Opus builders port them into the site in parallel behind GLASS_LOOK / AREAS_LOOK; owner picks from the demo.
- **Dark mode decisions** (owner, 6 Dec): a plain DARK MODE, not a night shift — NO clock or night hours. First visit follows the device (prefers-color-scheme); a sun/moon toggle in the header next to "Let's talk"/"Menu" flips light/dark with one press (soft fade), remembered in localStorage key `theme`; the amber focus ring gets a thin dark outer line in light too. Plan: docs/plans/DARK-MODE.md (clock parts superseded by this line). Demo first.
- **What I do pick** (owner, 6 Dec): the approved scroll + direction B "On the arc" (cards on a wide arc, scale/opacity from distance to the focus line). Only B is ported; A dropped.
- **Overnight 6→7 Dec** (owner, 04:45: "I want the complete design, not the bad design … take your time … tomorrow I will approve"): designers finish glass A/B, dark mode (page + 3D), Experience A/B and light Skills tone to full quality; site ports continue in parallel behind one-line switches; every piece checked, CI, CodeRabbit, local commits. Morning review list goes in "For the owner to look at in the morning". Nothing unapproved becomes final.
- **Site code stopped** (owner, 6 Dec ~04:35: "stop writing the code"): the four site builders (9a speed, What I do B port, glass A/B port, Skills light tone) were stopped mid-work. Their changes stay UNCOMMITTED and UNCHECKED in site/ — do not commit them until the owner says to continue; then check, test and finish each. Designers (demo only) continue unless he says otherwise.
- **Glass pick** (owner, 6 Dec ~04:45): B "Through the last gate" (six-sided amber-lit pane in the last gate, avatar dives through, page flies through the shards; run 720vh). A dropped. In the site: GLASS_LOOK = "b" once site work resumes.
- **Skills tone pick** (owner, 6 Dec ~04:55): LIGHT (soft mint panel, amber active hub). Implementation of the three picks (What I do B, glass B, Skills light) handed to a separate session via docs/briefs/IMPLEMENT-PICKS-PROMPT.md; this session no longer writes site/ code.
- **Experience pick** (owner, 6 Dec ~05:10): A "Deck" (`?expLook=a`). B "Monitor" dropped (its designer stopped). Built later in the second implementation prompt together with dark mode.
- **Dark mode page design done** (K1a, 6 Dec ~05:20): demo dark.css/dark.js/theme-head.js, tokens in design/shots/dark/TOKENS.md, pictures design/shots/dark/index.html. Owner decisions: toggle icon shows what a press gives (moon in light, sun in dark); thin amber marks in LIGHT get a deeper amber (passed gates, filled track, rail dots, menu current square, Skills link hover) — bright amber stays for buttons/fills; fix the both-theme readability issues in the build (contact text over the avatar at 768, glass lines over the run text under reduced motion, project text under the fixed Back pill, amber "02" in What I do B). Site build also needs a no-JS block and print rules. 3D dark (K1b) still finishing.
- **Rule from the owner (6 Dec, twice: Skills web, Experience Deck): no near-black panels on the light Mint page.** In light theme, inner panels and scenes use the soft mint panel and ink/sage lines with amber accents; dark tones only in dark theme.
- **Dark mode 3D design done** (K1b, 6 Dec ~05:35): demo src/dark3d.js (DARK3D table + Theme3D), `// DARK MODE` hooks in scene/loop/companion/glass, tokens in TOKENS.md part 5 (new --obj-mint / --obj-ink for 3D objects). Dark fps = light (~120), same draw calls, light pixel-identical. Bars missed: one 17–50 ms frame at the flip press (browser snapshot; 3D share ~1 ms); avatar lit edge under 3:1 in dark (hair 1.85) — kept. Pictures design/shots/dark/3d/index.html. APPROVED by the owner 6 Dec ~05:40 (page + 3D); avatar edge kept as is.
- **Glass B in dark checked** (K1b, 6 Dec 05:39): five moments light vs dark at 1440/390 in design/shots/dark/3d/index.html; fps ~120 both themes; flash cap lowered 0.5→0.45 and B's glow a step down in dark (DARK3D.glass rows); port these values.
- **Second implementation prompt** (6 Dec ~05:45): docs/briefs/IMPLEMENT-DARK-EXPERIENCE-PROMPT.md — dark mode (page + 3D), Experience Deck, thin-amber + readability fixes; runs after the first prompt's work is committed (same session queues it; a new session checks the gate). Sonnet/Opus only, xhigh only for K5 after two failed high rounds.
- **Build taken over by the coordinator session** (owner, 6 Dec 16:35): the desktop build session stopped after b02e5c5 (9a) with half-done dark mode work (tokens.css + 6 styles, lib/theme.ts, lib/theme.client.ts; backup in wip-backup-2026-12-06/s2-takeover/). The coordinator finishes S2–S5 of docs/briefs/IMPLEMENT-END-TO-END-PROMPT.md with Sonnet/Opus subagents, low–high, xhigh only in rare hard cases; then Stop 4.
- **GOING-LIVE.md written** (6 Dec ~16:55, Sonnet medium): Cloudflare static + Fly.io Singapore API/worker + Fly Managed Postgres Developer + Gmail app password, ~$3.70–5/month (prices with URL + date). Blockers it found, to do before Stop 4: site/deploy/ (Dockerfile, fly.toml), static _headers with CSP hashes (9c F2), style-src 'unsafe-inline' until F10 is fixed; TRUST_PROXY=1 to test after deploy.
- **Deploy files added** (6 Dec ~17:10): site/deploy/ (Dockerfile, fly.toml with placeholder app name, .dockerignore, README). _headers already written by csp.mjs per page; F10 done (0 inline styles, style-src 'self'). TODO after K3: add Strict-Transport-Security to csp.mjs SHARED; fix GOING-LIVE.md's stale 'unsafe-inline' line; rebuild + release-check.
- **S2 committed** (6 Dec ~17:50, coordinator): 61fd47f dark mode page (theme brain, toggle, tokens, readability fixes, e2e 14), 611ee5a Experience Deck (old track removed; hero token lands in slot 1, TOKEN_LANDS_IN), 60e1993 3D dark (~120 fps both themes, equal draw calls), 222e7a0 9b part (like/alerts/card fly), 63fecc6 deploy files. Each piece built (Opus high / Sonnet medium), reviewed by a fresh Opus agent, fixed; CI green (730 unit + 47 verify + api), CodeRabbit 2 minor (1 fixed, 1 probe-only skipped). Next: S3 rest of 9b (two agents), then S4 final check, HSTS in csp.mjs, GOING-LIVE stale CSP line.
- **Reference site study** (owner, 5 Dec): "can we add some good things like https://diegogomes.nl/ does, use Fable xhigh for the design". Fable at xhigh (owner-allowed for this design study) lists ideas in `design/ideas/reference-ideas.md`; ideas and techniques only, never that site's look, words, images or code. The owner picks; picked ideas go into the demo first, then the site.
- **Overlap checks with the next build** (owner, 5 Dec, to save 1.5–2 h): a Fable checker may review phase N while the builder starts N+1, only where N+1 does not depend on N's fixes. While overlapping, the checker only reads (no test or browser runs, so it never shares `portfolio_test` or the Mac's memory with the builder); the orchestrator runs CI before each commit.
- **Look-ins after 6a and 6d:** keep going; save comparison pictures; he looks in the morning.
- **Postgres: yes** to role `portfolio_app` and databases `portfolio_dev`, `portfolio_test` (nothing else touched).
- **Stuck piece** (two failed fix rounds at high): **xhigh allowed for that one piece**, then carry on. Log each use here.

- **Picks built and committed** (orchestrator, 6 Dec morning, from docs/briefs/IMPLEMENT-PICKS-PROMPT.md; owner asleep, "complete all the works"): the stopped builders' work was backed up to `wip-backup-2026-12-06/` (staged.patch, unstaged.patch, untracked/), the speed hunks set aside in `g4-speed.patch`, then What I do B, glass B and Skills light were finished, pictured (`design/shots/compare/picks/index.html`), reviewed by fresh agents and fixed (Opus/Sonnet only, no xhigh used). Each group got its own full CI and CodeRabbit run before its commit.
- **Small departures from the demo, all code-review fixes with no visible change except where the demo was wrong** (orchestrator, 6 Dec): glass B under reduced motion no longer pushes the camera into the landed contact scene (the demo did; normal motion lands with no push, and the old pane never moved the camera); glass B's light discs use ordered smoothstep bounds (same picture, defined GLSL); the pane's glow follows the shaken camera at the hit; What I do's phone list stops a drawing's loop once the whole section is off screen.
- **Known, accepted differences** (fresh reviewers, 6 Dec): the site's Figtree (owner's font) is a little narrower than the demo's Avenir Next, so at 1100x800 the What I do names sit on the heading's line and the card row is 463 px tall instead of 410; the amber "02"-style card number is 2.1:1 on its card exactly as in the demo (the readability fix F1 of the second prompt changes it).

### Phase log

| Phase | Built by | Checked by | Result | Commit |
| --- | --- | --- | --- | --- |
| 4a Setup | Sonnet medium | Orchestrator re-ran `npm run ci` (green) and read the configs; CodeRabbit: 0 findings | React 19.3.1, React Router 8.5.3, Vite 8.4.1, TS 6.0.3, ESLint 10.16.0, typescript-eslint 8.74.0, Vitest 5.1.2. Prerender writes `index.html` + `__spa-fallback.html` | `3b9df7d` |
| 4b Shell | Sonnet medium | Fable medium (pictures + CSS diff + code): FAIL on the menu hover arrow (U+2192 not in Figtree Latin), all else same or better. Fixed by the orchestrator: arrow drawn as a CSS mask in the demo's shape (`--arrow` token); loader no longer replays when a visit starts on a project page. CodeRabbit 0 findings | Tailwind 4.3.5 (no preflight), Figtree variable 5.3.0 self-hosted, fallback metrics computed. Favicon 404 left for 9b | `bb27b2d` |
| 5 Content | Sonnet medium | Fable medium: words 217/217 identical to the demo, markup and a11y pass; FAIL on two visuals (laptop start tilt missing so it cut "the run."; 1 px seam between light sections). Orchestrator fixed: project pages laid out like the demo overlay (no header, fixed Back pill, h1), `.laptop` starts at rotate(-6deg), light sections overlap 1 px; re-shot and confirmed (hero window #10201b, no seams). CodeRabbit: 2 findings, fixed the file-URL one; skipped "form discards submissions" (phase 8 wires the form; nothing is online before then) | Pages: `/`, `/work/{social,food,notebase}`, `/404/` (host must serve it for unknown paths). axe: one false positive on `#runIntro` (ground comes from the laptop box-shadow) | `fdefe09` |
| 4c 3D stage | Opus high | Fable high: port is exact (every number), pictures match, budgets pass (entry ~123 KB gz, 3D ~146 KB gz; fps 119.6 vs demo 119.9). FAIL on loop details (one-frame blink on hero re-entry, rare stuck case, reduced-motion redraw, error paths, tier step snaps tokens) → carried into 4d, which replaces that loop. CodeRabbit: 2 minor, also carried into 4d | three 0.187.0, zustand 5.1.0 | `897b243` |
| 4d Scroll and views | Opus high | Fable high: pictures identical (window boxes match the demo to the pixel at 1440, 1100×800, reduced motion), carried-over items done; FAIL on 7 items (Lenis stale limit after Back, no Back entry for in-page jumps, blank frame at a quality step, velocity spike, reload glide, anchor easing, loop robustness). Fix round 1 by the builder, each verified headed (Back + wheel stays put; See my work → Back returns to y=300; eased anchor glide; reload no glide). Orchestrator re-ran CI; CodeRabbit 0 | Lenis 1.3.30; entry JS ~130 KB gz; fps 120 vs demo 119.6 | `01c1354` |
| 6a Hero and tokens | Opus high | Fable high: code sound; FAIL on evidence (1440 site pictures had a stray real cursor inside the window) plus 5 small items (pointerleave never fired, late hand-off skipped on a cold load, frozen guard, a stuck-touch case, hand-off timing). Fix round 1 done; 1440 pairs retaken and match (checked by the orchestrator); CodeRabbit 0 | Draw calls 84 = demo; fps 120.3 vs 120.5; window rect identical at 3 widths. M1 hand-off: token 0 grows from the window's centre-left 0.1 s after the wipe starts | `147e01f` |
| 6b Ribbon, cards, fly | Opus high | Fable medium: numbers and most pictures same; FAIL on the missing closing fade (demo fades the page out 0.45 s), Escape not closing, a double-fly race, reduced-motion instant cut, ribbon one-frame flash, header click during the fly; mid-wheel pair recaptured (dark band = screenshot-while-scrolling artefact, demo shows it too). Fix round 1 done, headed test 29/29. CodeRabbit 1 minor (reduced-motion path not single-flight) fixed by the orchestrator | Entrances play once per visit (demo never replayed) | `7cca943` |
| 6c Experience track + M8 | Opus high | Fable medium: demo-parity parts same; FAIL on M8 (first third off-screen, gate shown before the bar reached it, focus on invisible gates, track waited for the 3D stage) plus 3 small items. Fix round 1 done; M8 frames checked by the orchestrator; CodeRabbit 0 | Bar opens from the token's centre (accepted, better than the brief's centred inset); gates are buttons with a live-region announcement after a press; M8 runs on every 3D tier (brief amended) | `0833d57` |
| 6d The run (zoom, lines, tunnel) | Opus high | Fable high: PASS on all three parts; 28 of 33 pairs same; draw calls 43/76 = demo (tokens switch on at p 0.905). Follow-ups done: fps over p 0.9-0.99 119.9 vs 119.9 (0 frames over 20 ms); zoom frames retaken at fixed positions (3D vs laptop screen within 0.5 px); dark-top read once per frame. CodeRabbit 0 | Bloom skipped (demo has none). Text crosses the face for a moment at p 0.5-0.56, same as the demo: owner's call (see morning list) | `48a87d8` |
| 6e Contact scene | Opus high | Fable medium: motion line for line the demo, 8 tokens every tier, pictures same; FAIL on cheer skipped under reduced motion (demo holds the pose). Fix round 1: held cheer pose for 4 s (two still redraws), debug probe build-flag only (verify test), cheer kept across a rebuild, 1280x720 form row no longer wraps (card 491 px = demo). CodeRabbit 2 minor fixed by the orchestrator (cheer as a request counter; probe records only drawn frames) | At rest the avatar clears heading, links and form at all 5 sizes; transit crossing at c 0.7 on wide screens = demo (owner's call, morning list). Footer alone draws 0 frames | `258e424` |
| 6p Props | (no separate run) | Covered by checks already done: the job tokens and the tunnel gates were ported line for line in 4c (Fable high: every number) and checked against the demo in 6a (10 tokens, shapes, colours, draw calls 84 = demo) and 6d (gates and blocks, 76 = demo) | No Sonnet run needed; nothing left to build | — |
| 7a Database and API | Opus high | Fable high: PASS (46/46, every 5.2 point met); fixes before commit: shared compiled for `npm start` (runtime TS stripping broke outside the symlink), too-old ticket → 400 (decision), NUL rejected, trap field never named in a 400, CHANGE_ME secrets refused, pool timeouts, health cached 5 s, safer error logs, prod migrate script. CodeRabbit 2 fixed by the orchestrator (migration 002 backfills dead_at before its check; one shared in-flight health query; local checksums updated in portfolio_dev and portfolio_test) | api 55 tests on portfolio_test; CI smoke step imports the built app with shared from dist | `a0045a2` |
| 7b Email worker: claim, send, retry | Opus high | Fable high: matches 5.2; FAIL only on a flaky test (fraction digits) plus one visitor-ack resend risk (EHOSTUNREACH/ENETUNREACH are not 'clearly before DATA'). Fixed; also: a failed try shows `delayed`, a 5xx greeting is a config error, LISTEN keep-alive. CodeRabbit round 1 (json mode no longer blocked by SMTP settings, child test waits for close, a refused DATA command counts as before the body) fixed by the builder; round 2 (a failed probe while paused renews the 5-min gate) fixed by the orchestrator | owner_notify dies on the 9th failure (all 8 waits, about two days: plan wording); requireTLS when not SMTPS; api 127 tests | `a3515f6` |
| 7c Worker: sweep, caps, tools | Opus high | Fable high (read only, overlapped with phase 8): PASS, no blockers; 6 minors fixed (--all-dead requeues owner mail only: a dead visitor ack is never resent; ticks still sweep during a long drain; README rules; two more cap tests; owner cap must be at least 1). Full CI by the orchestrator: api 168. CodeRabbit 0 | Caps count sent in 24 h plus rows in sending; swept owner mail waits its backoff; retention in one transaction (migration 003) | `98e5747` |

Orchestrator decisions on the build (for the owner to see):
- **Plain three.js, not React Three Fiber/drei, and no GSAP**: the demo's 3D and scroll code is imperative three.js plus one rAF tick; porting it unchanged is the surest way to "no downgrade" and keeps the 3D bundle smaller. Lenis is still used for smooth scrolling on desktop (PLAN 2.5).
- **Fewer 3D builder runs, same checks**: 4c ports the demo's whole hero and dark scenes, so 6a-1+6a-2 run as one piece (6a) and 6d-1/2/3 as one run in three parts, each part checked with pictures before the next. Briefs: `docs/briefs/PHASE-6a.md` … `PHASE-6e.md`.
- **Tier policy (no-downgrade)**: every device starts at High (the demo showed High everywhere); the frame monitor steps down only when frames are slow: pixel ratio 2 → 1.5, then Medium (1.25, 26 gates, 150 blocks), then Still. Supersedes PLAN 2.7's "phones start at Medium".
- **Medium tier keeps the full token counts** (hero 10, contact 8): the demo showed 10 on phones, and the no-downgrade rule wins over PLAN 2.7's "fewer tokens". Medium (after slow frames) saves on pixel ratio (1.25) and the tunnel (26 gates, 150 blocks).
- **Too-old form ticket (> 2 h) gets a 400, not the silent fake 202** (orchestrator, after the 7a check): a real visitor who left the form open must not lose the message ("nothing is lost silently"). The web form fetches a fresh ticket after 90 minutes and resends once on that 400. Forged, malformed and too-young tickets still get the fake 202.
- **Outbox `dead_at` column** (migration 002, 7a): when a mail died, for the 7-day health rule; 001 stays exactly as PLAN 5.2.
- **Project page opened directly (fresh load) does not move focus to Back**; the demo's overlay did. On a real page, keeping focus at the start is better for keyboard and screen-reader users. After a card click (in-app) focus does go to Back, as in the demo.
- **M8 (token unfolds into the Experience track)** is designed in `PHASE-6c.md` item 4: the track's token starts big and turned at the centre, moves to the start while the bar unfolds outward from it and the gates appear left to right.

Order change: phase 5 (content) runs before 4c/4d so the 3D phases have the real page to draw into.

Note on checks: the main chat this night runs on Opus 5.5 (the owner switched the session model). Picture-based checks are given to a separate Fable checker; purely mechanical checks (CI green, config read) are done by the orchestrator to save the limit.

Tools: `design/shots/tools/capture.mjs` and `compare.mjs` (Playwright 1.65.2 with the installed Google Chrome, headed, no browser download) write `design/shots/compare/<phase>/index.html`.



## For the owner to look at in the morning

### 6 Dec morning: all designs finished and picked
- **Picked and approved:** What I do B (arc), glass B (gate), light Skills web, dark mode (page + 3D), Experience A "Deck" (light panel). Pictures: `design/shots/redesign-glass-areas/index.html`, `design/shots/skills-tone/index.html`, `design/shots/dark/index.html`, `design/shots/dark/3d/index.html`, `design/shots/experience/index.html`. Demo switches: `?areasLook=b&glassLook=b&skills=b&skillsTone=light&expLook=a&theme=dark|light`.
- **Being built by the other session:** prompt 1 (docs/briefs/IMPLEMENT-PICKS-PROMPT.md), then prompt 2 (docs/briefs/IMPLEMENT-DARK-EXPERIENCE-PROMPT.md). Check its report and localhost:5190.
- **Open question for the owner (builder: use the recommended choice, keep it easy to change, and ask him):** with Deck there is no track for the hero token (M8) to unfold into. Recommended: the token flies into the FIRST SLOT of the Deck (top right) and the first sheet comes forward from it; the five slots also become the keyboard buttons that the old track's gates were. Other choice: the token flies into the first sheet itself.
- **Demo default:** the demo still opens on the old Experience track; Deck is `?expLook=a` (one line in app.js if he wants it default in the demo).

- **Comparison pages:** `design/shots/compare/6a/`, `6b/`, `6c/`, `6d/` (`index.html` in each).
- **Text over the face in the run (6d):** at the moment the three lines fly past (p about 0.5 to 0.56), a faded letter crosses the avatar's face. The demo does exactly the same, so it is kept. If you want it never to touch the face, the lines fade out a little earlier (a small change from the demo). Your call.
- **Contact scene (6e), wide screens:** while the avatar steps aside (only during the scroll), it passes behind the contact heading and links. The text stays on top and readable, and the demo does the same, so it is kept. The other choice is to hold the avatar between the columns until the last moment (a change from the demo). Your call.
- **Phone check later (9b):** on a real phone the 3D canvas uses the full window height while the URL bar is showing; it is fixed when phones are tested.

## 5 Dec 2026 — plan, demo, avatar

**State:** design phase. No website code exists (`site/` is not created). The owner said: "go build the demo only for today, I will let you know."

### What exists

| Thing | Where | Notes |
| --- | --- | --- |
| Plan | `PLAN.md` | Second version; checked by a separate Fable helper (first version 6.5/10, 28 findings, all folded in) |
| Clickable design demo | `design/demo/Portfolio-demo.html` | One file, 3.6 MB, no outside requests. Source in `design/demo/src/`, rebuild with `node build.mjs` from `design/demo/` |
| Avatar test page | `design/avatar-viewer/Avatar-viewer.html` | Built by the same `build.mjs`. Turn the model, switch finish, play movements, compare with the stand-in |
| Lusion study | `reference/lusion/` and `reference/lusion/motion/` | About 400 frames; the 18-row animation table is PLAN.md section 1.1 |
| Avatar files (private) | `assets-src/avatar/` | `source/` photo, `pictures/` three drawings, `models/` raw downloads, `web/` what the pages embed, `tools/` glTF tool and two scripts |

Demo URL switches for checks: `?noload=1&bar=0&look=mint|night|signal&finish=clay|blocky|toon&tier=high|medium|still&motion=reduced&result=sent|delayed|saved&avatar=real|standin`.

### The owner's answers (all from 5 Dec)

- Name on the site: **Sourya**.
- Email shown: **souryagupta2005@gmail.com**. No phone. CGPA off.
- Monthly reports may be used. **ELOKA: general description only** (white-label portal for services like DMT and BBPS, plus his onboarding work). Never copy from `ELOKAA/docs/requirements/`; I read only its README.
- Show him across **frontend (React, React Native), backend, AI and ML, system design (Redis, queues), automation**. Redis and queues are his statement, not on the resume.
- GitHub contributions: **1,500+** (resume says 500+).
- Look: **Mint**. Design for **both Android and iPhone**.
- Backend: **Postgres only**, no Redis in this project.
- Glasses: **silver**.
- Project screenshots: he sends them **after the whole build**; drawn placeholders until then.
- **No resume download** for now (the PDF has visible defects).
- Avatar: yes to the photo upload; budget **150 Higgsfield credits**.
- **Effort rule (his latest, replaces the two earlier ones):** only medium and high, for Fable and Opus alike. Easy = medium, everything else = high. Hard phases are split into small pieces and ported from the demo's code (PLAN.md rule 0.2 and section 9). Two failed fix rounds at high on one piece: stop and ask him; only he may allow xhigh for that piece.
- **Sonnet for the easy steps only** (his pick in the question dialog): 4a setup, 4b shell, 5 content, 6p props, 9b phones and accessibility, 10 going live, all at medium. Opus builds everything else at high. A Sonnet piece marked worse in the comparison is redone by Opus.
- **No downgrade:** "I want the result same, there should be no downner anywhere when we compare, according plan comple". The demo is the reference; every piece is compared side by side; everything in the plan gets built; quality wins over saving effort (PLAN.md rule 0.12).
- He asks questions to be put as multiple choice in the question dialog.

### Avatar decision

The owner saw the avatar generated from his photo and said: "new avator is not looking good, previous one was better. go with the previous one". So the **hand-built avatar** (simple shapes in code, `buildAvatar` in `design/demo/src/scene.js`) is the site's avatar. The demo no longer embeds the generated model (2.5 MB again). The test page still shows both for comparison. No more credits are to be spent on a generated avatar unless he asks. Next for the avatar: ask what he wants polished on the hand-built one.

### Avatar generated from the photo (tried, not used)

- Photo uploaded to Higgsfield (media `16bfae27-6977-42f2-a33c-027b3fcdb62e`).
- Three drawings with `gpt_image_2_6`, medium quality (3 credits). I chose **c**: the most natural hand position for a skeleton.
- Model: `meshy_v7_image_to_3d`, 25,000 triangles, textured, A-pose, rigged (44 credits). Job `16424599-8c42-4174-890f-f9e44a62717e`. 24 named bones, one mesh, one material.
- Four movements through `3d_rigging`, 8 credits each: Idle (0), Wave_One_Hand (290), Cheer_with_Both_Hands_Up (298), Fall1 (502).
- **Credits: 79 used of 150. Balance 474.75** (was 553.75).
- Shrunk for the web with `gltf-transform` (resize texture to 1024, WebP, prune, quantize): model 771 KB; each movement file 50–70 KB after `tools/clip.mjs` removes mesh and texture.

What I learned, so the next person does not repeat it:

- The recorded **Idle** turns the body sideways and hunches it. Not used. Standing is a hand-made pose (arms lowered from the A-pose) with breathing.
- The recorded **cheer** reads as a crouch with arms out. Not used. Cheering is a hand-made arms-up pose with a small bounce.
- **Wave** and **Fall** are used as recorded. Only rotation tracks are kept, so nothing travels across the floor. Each plays from its own start when it switches on.
- Movement files from separate jobs have different bind matrices, but the bone names, order and lengths match, and the tracks hold absolute bone rotations. So one model plus rotation-only tracks from the other files works. Checked by eye for wave and fall.
- Hand-made poses are written as turns around world axes and converted to bone rotations when the avatar is built (`HAND_POSES` in `design/demo/src/avatar.js`), so the bones' own axes do not matter.
- Glasses are built in three.js and attached to the `Head` bone. Placement numbers are `AV` in `avatar.js` (eye height 0.385 of the head, size 1.5).
- Arms raised high stretch the blazer at the armpits a little. Acceptable for now; mention it at the review.

### Checks run on the demo (headed browser, 1440 × 900 and 390 × 844)

- No page errors, no console errors, no outside requests, no horizontal overflow, in all three looks, Medium tier, reduced motion and phone size.
- Menu, three project pages, contact form validation and all three tracker outcomes work.
- Frame rate: 118 a second in the tunnel earlier in the evening. A later measurement showed 31 for both the real avatar and the stand-in in every scene, so the avatar is not the cause; the Mac's state had changed (three demo tabs open in Chrome, owner away). **Measure again with the owner present.**

### Usage estimate (from the owner's usage screen, 5 Dec 03:00)

- Week so far: 14% of all models, 15% of Fable; resets 8 Dec 06:29 IST. Extra usage credits are at zero, so hitting the limit stops work until the reset.
- This session: 462.5k Fable output tokens, 77.5M cache read, 166 requests. Other work that week may be part of the 14%, so this session is at most 14%.
- Estimate given for the whole build under the first effort rule: at most about 30 to 50% of one week's all-models limit and 10 to 18% of the Fable limit. With medium and high only, I told him to expect roughly 25 to 40% and 8 to 14%; both are estimates to be corrected with real readings. Planned split over five sittings, a new chat each time: (1) demo changes, base, content; (2) hero, ribbon, cards, experience track; (3) tunnel and contact scene; (4) backend and contact form; (5) polish and going live.
- After each sitting, ask the owner for the new percent and correct the estimate.

### Open

- The owner's verdict on the demo and on the avatar (test page).
- A corrected resume, if he wants a download.
- Hosting and the mailbox, at the last step.
- He asked how much of his weekly limit the full build would use. I cannot see his meter. Estimate given: the full build is about 6 to 10 times the first session. He should send his usage number so the build can be split across days.
| 8 | Contact form, live tracker, 3D mail token (shown only where clear), zod-free shared limits; check FAIL → fix round → CodeRabbit 7 minors (6 fixed, 1 skipped: join/drift recheck by design) | `18b0f22` |
| 6f | What I do sideways scroll (demo numbers), header hides on scroll down, layout class in the head so reloads land right; check PASS + 4 small fixes | `50cb8d6` |
| 9c-api | API half of the security fixes (F4–F9), migration 004 drops user_agent, honest privacy line | `c5eca9e` |
| 7d | Visitor count + like API (204/200/409/403, own limits, folding); check PASS + fix round (IPv6 /64, origin check, separate hash, upsert, bot filter) | `d392609` + fixes |
| 6g | Seven picked ideas + Daylight + ELOKA story text; check PASS, fixes (1280×720 Experience, log flash, CodeRabbit 2) | `d0371cd` |
| 6h+6i+6j+9b(search)+9c(web) | 3D additions, project chapters, skills web, cursor, counter, SEO, CSP; CI 585 tests + 44 verify green; CodeRabbit 8 minor (fix round running) | `e340f54` |
| ELOKA out of Projects + review fixes | 3 projects again; 7 CodeRabbit fixes; glass corner shards; CI 582 + 40 verify green; CodeRabbit 0 | `9cb744b` |
| Picks: What I do B | Opus high (finish of a stopped port; phone list drawings started 22 px late, fixed) | Opus medium, fresh: pass, 1 fix round (minors only, all font-caused) | Drum, veil, build, loop and list numbers equal the demo at 8 window sizes; fps 120.1 vs demo 119.8; CI green (web 327, API 205); CodeRabbit 1 minor fixed | `2269a24` |
| Picks: Skills light tone | Sonnet medium | Sonnet medium, fresh: pass after 2 fix rounds (computed styles identical to the demo at hubs 1, 4, 7) | fps 120 = demo; CI green (web 333); CodeRabbit 0 | `9b2d478` |
| Picks: Glass B | Opus high (A, old pane and the look switch removed) | Opus high, fresh: pass, 1 fix round; re-sync check: the port is "glass B final (2)" 05:25, nothing newer | fps 120.3 vs demo 120.0; CI green (web 343); CodeRabbit 3 minor fixed (see decisions) | `4da2efc` |
| 9a Speed (redo) | Opus high (measured HEAD first; the stopped attempt's patch used only as ideas) | Opus high, fresh: pass after 1 fix round (minors: first 3D draw ~20-45 ms later but no long task; glass flag set before paint, taken back at mount on a GPU without WebGL2) | CLS phone 0.133 -> 0.0001; desktop FCP 92-144 -> 60-72 ms; phone LCP 0.91 s; JS before 3D 164.6 KB gz, 3D 181 KB gz; fps 120 = before; Pipeline behind every section as before; screen readers get each run line whole (orchestrator); CI green (web 352, API 205); CodeRabbit 0. Pictures and table: design/shots/compare/picks/speed-9a/index.html. Phone 30 fps at Medium needs the owner's phone | `b02e5c5` |
