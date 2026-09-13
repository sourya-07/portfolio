# Phase 9b audit: phones + accessibility (read-only, 6 Dec)

Paths are under `site/apps/web/app/`. Read from code only; nothing was run. Search basics, favicon and share images were skipped (done in e340f54).

**"after S2"** = the file is modified or new in the working tree right now (git status), so another agent is editing it. Dirty today: every `styles/*.css` except `counter.css`; `root.tsx`; `components/Header.tsx`; `components/sections/Experience.tsx`; `lib/areasArc.client.ts`; `lib/motion.ts`; all of `three/*`; `theme*`, `tokens.css`, `toggle.css`, `experience.css`, `deck*`. Clean now (safe to edit): `components/sections/Contact.tsx`, `routes/work.tsx`, `components/HeroCount.tsx`, `components/Footer.tsx`, `components/EmailPill.tsx`, `components/sections/{Hero,Areas,Projects,Skills,Run}.tsx`, `styles/counter.css`, `lib/stillPictures.ts`.

Layout facts the fixes rely on: pinned (sticky, 100vh) layout only runs at `min-width 901px` + fine pointer (`lib/env.client.ts:52`). Every phone and touch tablet uses the stacked layout. So the `100vh` in `sections.css:76,96`, `experience.css:120`, `skills.css:47-48`, `chapters.css:32-33`, `areasArc.css:98,115` is desktop-mouse only: **leave as is** (JS measures `innerHeight`, and there the toolbar does not move).

---

## P1: fix before 9b closes

(DONE (root.tsx, tokens.css, header.css, project.css, steps.css, footer.css)) **1. `viewport-fit=cover` is missing, so every safe-area rule would do nothing. No `env(safe-area-inset-*)` exists anywhere in the app.** (after S2: root.tsx, header.css, project.css, tokens.css, steps.css, footer.css)
- `root.tsx:48`: change the meta to `width=device-width, initial-scale=1, viewport-fit=cover`.
- Add the insets, plain and with a fallback:
  - `header.css:5` `.top` padding: `padding: calc(clamp(18px, 3.2vw, 44px) + env(safe-area-inset-top, 0px)) max(var(--pad), env(safe-area-inset-right, 0px)) 0 max(var(--pad), env(safe-area-inset-left, 0px));`
  - `project.css:7` `.back`: `left: max(var(--pad), env(safe-area-inset-left, 0px)); top: calc(clamp(18px, 3.2vw, 44px) + env(safe-area-inset-top, 0px));`
  - `project.css:12` band `.work-page::before`: add `+ env(safe-area-inset-top, 0px)` inside the height calc.
  - `project.css:33-34` `.skip`: `left: max(var(--pad), env(safe-area-inset-left, 0px)); top:-80px` and `.skip:focus { top: calc(12px + env(safe-area-inset-top, 0px)); }`.
  - `steps.css:51` `.topline`: `top: env(safe-area-inset-top, 0px)`.
  - `footer.css:2` padding-bottom `110px` becomes `calc(110px + env(safe-area-inset-bottom, 0px))`.
  - Landscape left/right: `--pad` is `max(5vw, 24px)` (`tokens.css:7`). Simplest: `--pad: max(5vw, 24px, env(safe-area-inset-left, 0px), env(safe-area-inset-right, 0px))` (symmetric, one edit, covers every section).
- Verify: 844x390 landscape with a notch (Playwright `viewport` + `--force-device-scale`; real inset values need a device, so check the CSS resolves and that portrait looks unchanged: all insets are 0 in desktop Chromium, no visual diff expected). Check 390x844 home top, the menu open, a project page (Back pill), the footer.

**2. The canvas and the Run stage use `100vh`; on iOS Safari/Chrome Android `vh` is the tall viewport, `innerHeight` (the renderer) is the visible one.** (after S2: base.css, run.css) **DONE (6 Dec):** `#gl` 100% x 100dvh, `.stage` 100dvh, 100svh min-heights (rm stage, contact, work page). Toolbar steps (touch, same width, height within 140 px): `lib/steadyHeight.ts` holds the height the run, contact arrival and Experience pile divide by; `three/pipeline.client.ts` `fit()` keeps the built loop (fov keeps its pixel size) instead of rebuilding. Checked 390x844 and 375x667, -76 px mid-run and mid-Experience: builds 1/1/1, run lines and pile identical, canvas = innerHeight (`design/shots/compare/9b-3d/`).
- `base.css:39` `#gl`: `height: 100vh; height: 100dvh; width: 100%;` (drop `100vw`: it includes the scrollbar and is wider than `innerWidth` on desktop with a classic scrollbar; `inset:0` already sets both).
- `run.css:3` `.stage`: `height: 100vh; height: 100dvh;`
- `run.css:30` (`html.rm .stage`) and `contact.css:2` `.contact`, `project.css:27` `.work-page`: `min-height: 100vh; min-height: 100svh;` (the hero at `sections.css:3` already does this: copy it).
- Keep `.run` at `620vh` / `720vh` (`run.css:2`, `loop.css:15`): the track length is measured by JS and must not change with the toolbar.
- Risk to check with it (after S2, three/*): `three/pipeline.client.ts:418` and `three/stage.client.ts:245-251` rebuild/resize whenever `innerHeight` changes. On a phone the toolbar collapse during scroll fires this repeatedly. Suggest: on touch (`pointer: coarse`) treat a height-only change under ~140 px with an unchanged width as "no rebuild" (still `setSize`, no `rebuild()`). Verify at 390x844 with a scripted `page.setViewportSize(390,844)` then `(390,760)` mid-run: no flash, the avatar does not jump.
- Verify: 390x844 and 375x667, scroll to the Run and Contact: stage fills the visible area exactly, no strip at the bottom.

(DONE (header.css)) **3. The menu card is taller than the screen in landscape and cannot scroll.** (after S2: header.css)
- Eight rows at 48 px plus padding is about 410 px; an 844x390 phone has less. The card is `position:absolute` inside a fixed header, so the page cannot scroll it; the last rows (Projects, Skills, Contact, Let's talk) are unreachable.
- `header.css:~20` `.menu-card`: add `max-height: calc(100vh - 80px); max-height: calc(100dvh - 80px - env(safe-area-inset-top, 0px)); overflow-y: auto; overscroll-behavior: contain;`.
- Verify: 844x390 (and 667x375), open the menu, Tab to the last row: it scrolls into view and is fully tappable.

(DONE (Header.tsx, Header.test.tsx)) **4. The menu does not trap focus and loses it after a link.** (after S2: Header.tsx; brief 9b item 5 requires a trap)
- `Header.tsx:62-70` handles Escape only. With the card open, Tab from the last link walks into the page behind it (Hero links, etc.).
- Fix: in the `onKey` handler, when `openRef.current && e.key === "Tab"`, get the focusable set `[button, ...card links]`; wrap Shift+Tab on the first and Tab on the last. Set the order button, then rows (already the DOM order).
- On a row click (`Header.tsx:~100` `onClick`) the card closes but focus stays on a link that becomes `visibility:hidden` (focus falls to body). Move focus to the target section (the scroll module already focuses `[data-scroll-target]`) or to `button.current` when the route does not change.
- Verify: keyboard only on `/`: Menu opens, Tab x10 never leaves the card, Escape returns focus to Menu, Enter on a row lands on its section with focus there.

(DONE (home.tsx, work.tsx, NotFound.tsx, root.tsx, base.css, Projects.test.tsx)) **5. The skip link targets a `<main>` that cannot take focus.** (clean files, except root.tsx)
- `routes/home.tsx:27`, `routes/work.tsx:78`, `components/NotFound.tsx:5`, `root.tsx:139` (ErrorBoundary): add `tabIndex={-1}` to `<main id="main">`. Without it Safari/older iOS keep focus at the link, so the next Tab goes to the header again.
- Add `main:focus { outline: none; }` next to `base.css:12` (same pattern as `[data-scroll-target]`).
- Verify: Tab once from the page top, Enter on "Skip to content": the next Tab lands on the first control inside main (the Hero "See my work" pill), not the header.

(DONE (work.tsx, project.css, Projects.test.tsx)) **6. Project pages skip a heading level (h1 then h3).** (work.tsx clean; project.css/maps.css dirty, after S2 for the CSS part)
- `routes/work.tsx:92,96,104` (`pp-block h3`), `:127` and `:135` (`pp-h`): use `<h2>`; and `project.css:19` `.pp-block h3` becomes `.pp-block h2` (`project.css:21`-ish `.why h3` is not used by work.tsx; leave). Check `maps.css` for `.pp-h` selectors that name `h3` and change them the same way.
- Home order is fine: h1 (hero), then h2 per section (`About.tsx:14` `Heading`), then h3 inside cards/stories.
- Verify: axe `heading-order` on `/work/*` and a visual diff: the 15 px label look must not move.

(DONE (header.css, contact.css, base.css, sections.css)) **7. Reduced motion gaps (things that still move with `html.rm` or `prefers-reduced-motion`).** (after S2: header.css, base.css, contact.css)
- `header.css:~28-31`: `.menu-card` still slides, scales and the `closing` state falls with a 7 deg rotate. Add `html.rm .menu-card, html.rm .menu-card.closing { transform: none; transition: opacity 0.2s var(--ease-a), visibility 0s linear 0.2s; }` (and the same in `@media (prefers-reduced-motion: reduce)` for the no-JS case, though the menu needs JS anyway).
- `contact.css:44-52` `.tracker-token` left/rotate and `.tracker-fill` scale transition 0.7 s: add `html.rm .tracker-fill, html.rm .tracker-token { transition: none; }`.
- `base.css:2`: `html { scroll-behavior: smooth }` is not gated for the no-JS + OS reduced-motion visitor (`html.rm` is set by the head script). Add `@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }`.
- `base.css:~46-47` `.pill:active { transform: scale(.97) }` and `sections.css:117` card hover `scale(1.045)`: tiny; gate with `html:not(.rm)` for completeness.
- `areasArc.css:107` `.area` opacity fade and `sections.css:62` are opacity only: fine.
- Verify: `?motion=reduced` and the OS setting at 1440 and 390: open and close the menu, send the form to Sent (the token jumps), nothing animates by itself; run `document.getAnimations().filter(a=>a.playState==='running')` after 3 s: empty.

---

## P2: should fix

**8. Tap targets under 44 px.** (DONE (files): only `.hc-like` in counter.css; `.mark` and footer links still wait for S2)
- `header.css:15` `.mark` (the "Sourya" link): about 28 px high. Add `display:inline-flex; align-items:center; min-height: 44px;` (the header is a flex row with `align-items:center`, so nothing shifts) (after S2).
- `counter.css:9` `.hc-like` is 36 px high from 521 to 900 px (only `max-width:520px` raises it to 46, `counter.css:24`). A 768 iPad (touch) gets 36. Change `height: 36px` to `min-height: 44px` under `@media (pointer: coarse)`; keep 36 for mouse (counter.css is clean now).
- `footer.css:5` "Back to top" and any footer link: 15 px text, about 22 px high. Add `footer a { display: inline-flex; align-items: center; min-height: 44px; }` (after S2).
- `sections.css:88` `.areas-index a` is about 40 px but pinned/desktop only: skip.
- `skills.css:70-71` web nodes (hubs 38-40 px, skills about 34 px) are pinned-only (stacked mode uses the rows): skip, but confirm the web is not shown on a 768 touch tablet.
- `contact.css:11` inputs are 17 px: fine (above 16, no iOS zoom).
- Verify: 390x844 and 768x1024, script `getBoundingClientRect()` of every `a, button, [role=button]` and list those under 44 in either dimension (inline links inside sentences are exempt).

**9. Landscape phones above 900 px wide get the desktop column rules.**
- 932x430 (iPhone Pro Max landscape) is above `max-width: 900px` (`phone.css:2`) so the two-column contact, the hero text offset (`sections.css:9` `margin-left: 23vw`), and `.hero-window` `min-height:320px` apply on a 430 px high screen, while pointer is coarse so the layout is stacked. Check the hero and contact for overlap.
- Candidate fix: extend `phone.css:2` to `@media (max-width: 900px), (pointer: coarse) and (max-height: 500px)`. Needs a visual check before taking it (after S2: phone.css).
- Verify: 932x430, 844x390 (this one is inside 900) home top, Contact, and a project page.

(DONE (phone.css)) **10. `.contact { padding-top: 46vh }` on phones** (`phone.css:15`): uses the tall viewport; use `46svh` with a `46vh` fallback line before it. Landscape 390: 46svh is about 180 px, OK. (after S2)

**11. DONE (6 Dec): `showStillPictures()` is still an empty placeholder** (`lib/stillPictures.ts:5`): in the Still tier no section shows an avatar still (brief item 3, not started). Needs the Playwright capture run (heavy; wait for the lock). Keep `loading="lazy"` for all but the hero still; set width and height. Done: hero window, laptop screen and contact pictures, phone + wide, light + dark, AVIF + WebP (`public/stills/`, 1.4-12 KB AVIF each), captured by `design/shots/tools/stills-9b.mjs` from a VITE_PROBE build (`?loop=off`); `styles/stills.css` shows the theme on `<html>`, so a flip swaps them; only the shown theme is fetched, the hero eager.

**12. The like button's count change is silent.** (DONE (files): HeroCount.tsx + HeroCount.test.tsx) (`components/HeroCount.tsx`, clean) The count lives in `aria-hidden` text and the button label; `aria-label` updates are not announced. Add `<span className="vh" role="status" aria-live="polite">` holding `liked ? "Liked. N likes" : "Like removed. N likes"`, written only after a press (not on load, so the page does not announce numbers). The visit count is fine (static `.vh`).
- Verify: VoiceOver/NVDA or read `aria-live` text in the DOM after `Space` on the button.

**13. Form errors: only the first invalid field is announced.** (DONE (files): role="alert" on the three .err spans, Contact.test.tsx) (`components/sections/Contact.tsx:216,323-340`, clean)
- On submit, focus goes to the first invalid field and `aria-describedby` reads its error. Other invalid fields are silent. Add `role="alert"` to the three `.err` spans (they switch `display:none` to `block`, which fires the alert once per appearance), and drop `aria-describedby` for a field while the alert is the same text is not needed: duplicates are brief. Or one summary in the existing `form-fail` live region ("Please fix: name, email").
- Verify: submit empty at 390x844, then with a bad email only.

**14. `body { overflow-x: hidden }` (`base.css:19`) hides overflow instead of preventing it.** (after S2)
- At 360x800 and 375x667 check `document.documentElement.scrollWidth <= innerWidth` with `body` overflow temporarily `visible` (devtools or `page.addStyleTag`), in the home sections and `/work/*`. Likely suspects: `.pill-copy` with the full address at `contact.css:73` (nowrap, 360 px minus 48 px padding), `.run-lines span` (nowrap), `.pj-words span` (170 px minimum font, `chapters.css:35`; must stay `display:none` in stacked mode), `footer .foot-name` (`clamp(54px,13vw,210px)`, long name).
- Any hit: fix the element, do not rely on the body clip.

**15. (DONE (files): innerWidth/innerHeight, cardFly.test.ts) `lib/cardFly.client.ts:81` animates to `100vw` x `100vh`** (the flying card on phones, tall viewport): use `window.innerWidth`/`innerHeight` px. Phones only; low risk. Verify: tap a project card at 390x844, the card ends exactly at the page edge, no strip.

## P3: confirm, then mark done

- `#runIntro` axe false positive: confirm it, add a one-line comment where it is excluded (brief item 5); not found in this read, check `e2e/`.
- Menu rows, pills, Back pill, Send button: 46 px. OK. Inputs 17 px. OK. Focus ring: global `:focus-visible` with light/dark variants, covered for slots, web nodes, cards, tracker title. OK.
- Keyboard order of the home page: skip, Sourya, theme toggle, Let's talk (hidden under 900), Menu, rows, hero pills and like, then About links, Areas index (pinned only), Experience slots (pinned only), project cards (focusin scrolls its chapter, `chapters.client.ts:129`), web hubs (arrow keys inside, `skills.client.ts:130`), email pill, social pills, form fields, Send, footer. Record this as the numbered list the brief asks for.
- The canvas is `aria-hidden` (`mount.client.ts:316`), loader `aria-hidden`, decoration spans hidden: OK. Landmarks: one `<header>`, `<nav aria-label="Sections">`, one `<main>`, one `<footer>`: OK.
- No-JS: `.js` classes gate every hidden or animated state; toggle and counter are hidden (`toggle.css:11`, `counter.css:6`); form shows the noscript line (`Contact.tsx:351`); loader hidden (`loader.css:7`). Verify by loading the built HTML with JS off at 390 and reading name, statement, experience, projects, links, email.
- `Header.tsx:~99` `aria-keyshortcuts` is only on Back; fine.

## Suggested order
1, 2 (same pass; needs one phone-viewport check), then 3 and 4 (Header), 5 and 6 (clean files, can go first), 7, then P2. Items 5, 6 (TSX part), 8 (HeroCount/counter), 11, 12, 13, 15 can be done now. Everything else waits for S2.


## 9b round 2 notes
- 8: `.mark` and footer links DONE (header.css, footer.css; footer uses margin-block -11px so the footer height does not change). Browser pass at 5 sizes x 2 themes: zero targets under 44 px.
- 9 (landscape >900 px): not changed; 932x430 not in the pass list, needs a look before a media-query change.
- 14: checked at 360/375/390/768/844 with the body clip lifted: no overflow on home or a project page.
- P3 `#runIntro` axe exclusion: no exclusion exists in e2e/; nothing to comment.
- Pictures: design/shots/compare/9b/index.html, data pass.json.
