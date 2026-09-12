# Phase 5 — Content (builder: Sonnet, medium)

Read first: `PLAN.md` Part 2 rules 0.1–0.12 (especially 0.8 sources of truth and the ELOKA rule), sections 2.3, 3 (all), 5.1. Reference files: `design/demo/src/body.html`, `design/demo/src/content.js`, `design/demo/src/app.js` lines 22–50 (how repeated parts are built) and 88–191 (project page markup, contact form markup and validation). All paths under `/Users/souryagupta/Desktop/Portfolio/`. Phases 4a–4b built `site/` with the demo's full stylesheet (same class names) and empty section skeletons. Work only inside `site/`. Do not commit.

**Rule 0.12: the demo is the reference. In the Still tier (`?tier=still`, no 3D yet) every section must match the demo at 1440, 768 and 390 wide: same words, same layout, same classes.** The words are approved by the owner exactly as they are in the demo. Do not rewrite, shorten or "improve" any text. Do not invent anything.

## 1. `site/content/` (package `@portfolio/content`)

Typed TypeScript, `as const`, no React in it:
- `identity.ts`: name `Sourya`, email `souryagupta2005@gmail.com`, links (GitHub, LinkedIn, CodeChef, LeetCode) from `body.html`, hero `h1` and sub line, about statement, lede, the four stats.
- `stories.ts`: the five `STORIES` (gate, title, text, chips), exactly as in `content.js`.
- `projects.ts`: the three `PROJECTS` (slug, title, short, tags, what, built, stack, links, art, wide), exactly.
- `areas.ts`: the five `AREAS`. `skills.ts`: `SKILLS`, plus education, certificates (with verify links) and "Along the way" items from `app.js` lines 41–49.
- `run.ts`: run intro heading, paragraph, the three lines, `GATE_WORDS` (`Received, Checked, Queued, Sent`).
- `contact.ts`: heading, sub line, field labels, error texts, privacy line, button labels, tracker texts (all five: received, sending, sent "Thank you, {name}. I will reply to {email}.", delayed "Saved. It will be sent shortly.", saved with the mailto link) from `app.js`.
- A Vitest test that fails if any string contains "URN", a raw folder or repo name of the owner's company tools, or any word from a small deny list (`ekodb`, `querygate`, `3scale`, `reply3`, `creds_share`), and that the ELOKA story text equals the demo's text exactly.

## 2. Home route sections (markup exactly as `body.html` plus `app.js` builders)

Fill each skeleton from 4b with React components using the content package:
- **Hero**: `h1`, `.hero-sub`, the empty `.hero-window#heroWindow`, `.hero-foot` ("Scroll to start the run", "See my work" pill to `#projects`).
- **About**: the ribbon `<svg class="ribbon" id="ribbon">` with the exact `path` d attribute; `h2.h-xl` with two `.rise.wait > span` lines; `.about-grid` with the empty first cell, `.lede` and the "What I do" pill; `.stats` with four `.stat.fade.wait`; the spacer div. (The ribbon's draw-on-scroll is phase 6b; here it is static and fully drawn when JS is off. Match the demo's look in Still tier: in the demo the ribbon is drawn by scroll — capture after scrolling into the section.)
- **What I do**: `.area-rows` with five `article.area.fade.wait` (h3, p, `.chips`).
- **Experience**: `.exp-sticky` > `.exp-head` (h2, `.exp-role`), `.track` (aria-hidden) with `.track-bar > .track-fill#trackFill`, `.gates` with five `.gate` (first one `on`), `.token-dot#tokenDot`, then `.stories` with five `article.story` (first one has class `on`). The track's scroll behaviour is phase 6c. In the built HTML, the stories are plain articles (readable without JS).
- **Projects**: `.work-head`, `.cards` with three `a.card.fade.wait` (`wide` on NoteBase) linking to `/work/<slug>`, each with `.card-pic` holding the placeholder SVG and `.ph-note` "Placeholder picture", `.card-tags`, `.card-title`.
- **Placeholder art**: port `art(kind)` to a React component `ProjectArt kind="social|food|notebase"` producing the identical SVG (same viewBox, shapes, coordinates and CSS-variable fills). Keep `role="img"` and an `aria-label` that names the project ("Placeholder picture of <title>").
- **Skills**: `.skills-grid` with `.study` (Education, Certificates with links, Along the way) and `dl.skill-rows` of `.skill-row` (dt/dd).
- **The run**: `.stage#stage` with `.run-intro#runIntro` (h2 with the line break, paragraph), `.laptop-wrap#laptopWrap > .laptop#laptop > .laptop-screen#laptopScreen` (aria-hidden), `p.run-lines#runLines` with three spans, `p.run-gate#runGate` (aria-hidden). Scroll behaviour is phase 6d. Note `.run` is 620vh tall in the CSS; under `html.rm` it collapses. Keep that.
- **Contact**: left column (h2 with line break, `.contact-sub`, `.contact-links` five pills: Email mailto, GitHub, LinkedIn, CodeChef, LeetCode with `target="_blank" rel="noopener"`), right `.form-card#formCard` with the form exactly as `body.html` (labels, `autocomplete`, `maxlength`, error spans, privacy line, "Send message" accent pill) and the `.tracker` markup (hidden by CSS until sent). Port the demo's client validation (name required, the email regex, message ≥ 10 characters; toggle `.bad`; focus the first bad field). Also announce errors to screen readers (`aria-invalid`, `aria-describedby` to the error span). On a valid submit **do nothing else yet** (phase 8 wires the API and the tracker); leave a clearly named no-op handler.

Also: a visually hidden skip link "Skip to content" before the header that targets `main`.

## 3. Project pages: real routes `/work/:slug`

- Add `/work/social`, `/work/food`, `/work/notebase` to `prerender` (derive from the content package). Each page renders `.overlay-in`-style content as a normal page (not a fixed overlay): the `h2.h-xl` title, `.pp-grid` with What it is / What I built / Stack / `.pp-links` pills, and the `.pp-pic` placeholder. A `← Back` `.pill.pill-ink.back` link to `/#projects`. Keep the demo's look (ground background, ink text, same paddings as `.overlay-in`), the same header (the menu links point to `/#about` etc. on these pages), and the footer.
- These pages load **no 3D code** and **no loader** (check the built JS chunks: none of the project page's chunks may import three; there is no three yet, but structure it so the home route owns all scene code).
- Unknown slug → the 404 page. Add a `*` route: a simple 404 in the same look ("This page does not exist." with a pill back home). Make sure the build emits a 404 HTML file (read the React Router docs on prerender and SPA fallback; report what files the build writes).
- The card-to-page "fly" transition (demo `openOverlay`) is **not** part of this phase (phase 6b). A plain link is correct here.
- Drop the demo's "Why this design" overlay: it describes the demo, not the site.

## 4. Checks you run (report output)

1. `npm run ci` green.
2. Tests: every content string used on the page appears in the built `index.html` (loop over the content package); each `/work/<slug>/index.html` (or the file the build writes) contains its title and stack; the 404 file exists.
3. No-JS check: open the built `index.html` with JavaScript disabled (Playwright `javaScriptEnabled: false` in a one-off script, or read the HTML) and confirm name, statement, experience, projects, links and email are present and not hidden (`opacity:0` only applies under `html.js`).
4. axe: run `@axe-core/playwright` (dev dependency, exact pin) on `/` and one project page in the Still tier; zero serious or critical issues. Report anything else it lists.
5. Pictures: with `design/shots/tools/` (see `docs/briefs/PHASE-4b.md` section 4 for how), write `design/shots/compare/5/config.json`: targets demo `…Portfolio-demo.html?noload=1&bar=0&tier=still` and site `http://localhost:5180/?noload=1&tier=still`; widths 1440, 768, 390; shots by selector for `#hello`, `#about` (then also y offset into the stats), `#areas`, `#experience`, `#projects`, `#skills`, `#run`, `#contact`, `footer`; and the project page (demo: click the first `.card` and wait 1,500 ms; site: url `/work/social`; use `only` per target). Run capture and compare, stop the server, and list every visible difference you see section by section. The demo's 3D hero window is empty in Still tier too, so the hero should match.

## Rules

One heavy command at a time; no server left running; no commit; no third-party runtime requests; exact pins; never touch `~/Desktop/ELOKA`.

## Report back (short)

What files the build writes; `npm run ci` tail; axe results; capture output line; your list of differences per section; anything in the demo you could not reproduce and why.

## Notes added after phase 4b

- Figtree's Latin subset has no ← / → glyphs. Phase 4b added a `--arrow` CSS mask token (`styles/tokens.css`) and uses it for the menu and card-title arrows. For the "← Back" pill, draw the arrow the same way (the mask flipped with `transform: scaleX(-1)`, in a `span aria-hidden="true"`), and keep the accessible name "Back".
- This phase runs **before** 4c/4d (the 3D phases need the real page).
