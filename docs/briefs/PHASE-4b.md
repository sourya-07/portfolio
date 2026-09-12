# Phase 4b — Page shell (builder: Sonnet, medium)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, sections 2.4, 2.5, 2.7, 5.1, 7. Then the reference: `design/demo/src/styles.css`, `design/demo/src/body.html`, and in `design/demo/src/app.js` lines 1–90 (state, motion and layout mode, entrances, menu) and the `loader()` function at the end. All paths are under `/Users/souryagupta/Desktop/Portfolio/`. Phase 4a already created `site/` (React Router 8 framework mode, prerender `/`). Work only inside `site/`. Do not commit.

**Rule 0.12 applies: the demo (Mint look) is the reference. Header, menu and footer must look and behave the same as the demo at 1440, 768 and 390 wide. "Close enough" is not a pass.**

## 1. Styles: port the demo's stylesheet, Mint only

- Install `tailwindcss` and `@tailwindcss/vite` (4.x, exact pins; read the v4 docs). **Do not use Tailwind's preflight** (the demo has its own reset and preflight would change it): import only Tailwind's theme and utilities layers (see the v4 docs for importing without preflight). Expose the Mint tokens to Tailwind with `@theme` pointing at the CSS custom properties, so utilities like `bg-ground` exist for later phases.
- Port **all** of `styles.css` into `apps/web/app/styles/` (split by area is fine: `tokens.css`, `base.css`, `header.css`, `sections.css`, `run.css`, `contact.css`, `footer.css`, `loader.css`, `project.css`, `phone.css`), **keeping every class name, value, curve, breakpoint and selector**, so later phases only write markup. Changes allowed and required:
  - Keep only the Mint look. Put the Mint tokens on `:root` (still also set `data-look="mint"` on `<html>`). Drop the `night` and `signal` blocks and every `html[data-look="night"|"signal"]` rule.
  - Drop the `#demoBar` block (demo-only controls).
  - `--font: "Figtree", "Figtree Fallback", system-ui, sans-serif;`
  - The overlay/project-page styles (`.fly`, `.overlay`, `.pp-*`, `.why`, `.back`) are kept; phase 5 turns the project pages into real routes and will reuse them.
- **Font: Figtree** (owner's choice). Self-host it: install `@fontsource-variable/figtree` (exact pin) or download the official OFL WOFF2 files into `apps/web/public/fonts/` — either way no runtime request leaves the site. Latin subset, weights 400–700 (the demo uses 400, 500, 600). `font-display: swap`. Preload the main WOFF2 from `root.tsx` `links`.
- **Fallback metric overrides:** declare `@font-face { font-family: "Figtree Fallback"; src: local("Arial"); size-adjust; ascent-override; descent-override; line-gap-override }` with values **computed from Figtree's real metrics** (read them from the font file, e.g. with `@capsizecss/unpack` or `fontkit` as a dev dependency, or a one-off script). Record the numbers and how you got them in a comment.
- The demo sizes were tuned for Avenir Next. Figtree is a similar width; keep the demo's sizes. If a headline wraps to more lines than in the demo at any of the three widths, report it (do not silently change sizes).

## 2. Root document (`app/root.tsx`)

- `<html lang="en" data-look="mint">`, viewport meta, `<title>Sourya</title>`, description meta: "Sourya builds AI, backend systems and automation."
- A tiny **inline script in `<head>`** (before paint, CSP-friendly hash later) that adds `js` to `<html>`, adds `rm` when `prefers-reduced-motion: reduce` or `?motion=reduced`, and `noload` when `?noload=1`. Same class names as the demo. Without JavaScript none of these classes exist, so nothing is hidden.
- Body classes `pinned` / `stacked` (layout mode) are set once after hydration exactly as `applyMotion()` does: pinned = not reduced motion and `(min-width: 901px) and (pointer: fine)`; never changes during the visit. Put flags and layout mode in `app/lib/env.client.ts` (or similar) and a small zustand store is **not** needed yet — a plain module is fine; phase 4c adds the store.
- Read `?tier=high|medium|still` and `?seed=` into the same module for later phases (no behaviour yet).

## 3. Components (markup and class names exactly as `body.html`)

- `Header`: `.top` with `.mark` link "Sourya" (to `#hello`), `.top-actions` with the "Let's talk" `.pill.pill-ink` (with `.dot`) to `#contact`, and the Menu `button.pill.pill-soft#menuBtn`.
- `MenuCard`: `nav.menu-card#menuCard` with the seven links of `body.html` (the last has `.menu-talk`). Behaviour exactly as the demo `setMenu`: opening adds `open`; closing removes `open`, adds `closing`, removes `closing` after 420 ms; button text toggles Menu/Close; `aria-expanded`; closes on link click, outside click and Escape. Additionally (accessibility, not in the demo): when opened by keyboard, focus moves to the first link; Escape returns focus to the button. The card stays `visibility:hidden` when closed so it is not in the tab order.
- `Footer`: `.foot-name` "Sourya", the copyright line exactly as the demo ("© 2026 Sourya. Built with Node.js, TypeScript, three.js and Postgres."), "Back to top" link to `#hello`.
- `Loader`: `#loader` with `.bar > i` and `.count` "000", in the HTML but **only visible when `html.js` is set and neither `rm` nor `noload`** (adjust the CSS so `html:not(.js) #loader { display:none }`). Animation exactly as the demo's `loader()`: 1,100 ms ease-out-cubic fill and counter 000→100, then `.out` (diagonal clip-path wipe, 0.55 s) and removal after 650 ms. It must run only once per visit and never on `/work/*` pages (those come in phase 5; make the component easy to omit).
- `Entrances`: port the demo's entrance observer (`.rise.wait`, `.fade.wait`, 80/90 ms stagger by sibling index, rootMargin `0px 0px -8% 0px`) as a client-only hook used by the home route. Elements carry the `wait` class in the built HTML, but the hiding CSS only applies under `html.js:not(.rm)`, exactly as in the demo, so text without JavaScript is visible.
- Header colour over dark areas (`body.dark-top`): for now toggle it when the `#contact` section or the footer is under the header (top ≤ 70 px), using a passive scroll listener with one `requestAnimationFrame`. Phase 6d replaces this with the full rule from `tick()`.
- Section skeletons on the home route, in the demo's order, with the demo's ids and classes and **empty bodies** (content comes in phase 5): `section.hero#hello` (with `.hero-text`, an empty `.hero-window#heroWindow`, `.hero-foot`), `section.about#about`, `section.areas#areas`, `section.exp#experience`, `section.work#projects`, `section.skills#skills`, `section.run#run` (with `.stage#stage`), `section.contact#contact`. Each skeleton has its `h2` (or the hero `h1`) text copied **exactly** from `body.html`, so headings and the menu targets work now. Note the hero `h1` is never hidden or animated.
- `canvas#gl` is **not** added in this phase (phase 4c).

## 4. Checks you run (report the output)

1. `npm run ci` green (typecheck, lint with zero warnings, tests, build).
2. Unit tests: the menu opens/closes and toggles `aria-expanded` and the label; Escape closes it; the built `build/client/index.html` contains "Sourya builds AI, backend systems and automation." and the footer line, and contains no `#loader` visibility without `.js` (check the CSS rule exists).
3. Pictures. Tools exist in `/Users/souryagupta/Desktop/Portfolio/design/shots/tools/` (`capture.mjs`, `compare.mjs`; run `npm install` there once — it uses the installed Google Chrome, it downloads no browser). Build the site, run `npx react-router build` then serve the built client on port 5180 (e.g. `npx vite preview --port 5180 --strictPort` in `apps/web`, or a tiny static server), write `design/shots/compare/4b/config.json` with targets `demo` = `file:///Users/souryagupta/Desktop/Portfolio/design/demo/Portfolio-demo.html?noload=1&bar=0&tier=still` and `site` = `http://localhost:5180/?noload=1&tier=still`, widths 1440, 768, 390, shots: `top` (y 0), `menu-open` (y 0, click `#menuBtn`, wait 500), `menu-hover` (y 0, click `#menuBtn`, hover `#menuCard a:nth-child(2)`, wait 500), `footer` (selector `footer`, block `end`). Then `node capture.mjs ../compare/4b/config.json` and `node compare.mjs ../compare/4b`. **Stop the preview server afterwards.** The site's sections are empty, so only header, menu and footer are compared in this phase; say so.
4. Look at your own pictures and list any difference from the demo you can see (font shape differences from Avenir → Figtree are expected; everything else should match).

## Rules

One heavy command at a time (8 GB Mac); no server left running; no commit; no request to any third party at runtime; pin exact versions; read docs for Tailwind 4 and Fontsource/Figtree instead of memory.

## Report back (short)

Versions added; the fallback metric numbers; any deviation and why; `npm run ci` tail; capture output line; your list of visible differences; the path of `design/shots/compare/4b/index.html`.
