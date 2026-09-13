# Phase 9b — Phones, accessibility, search basics, stills (builder: Sonnet, medium)

Read first: `PLAN.md` Part 2 rules 0.1–0.12, **section 7 (the accessibility, reduced-motion and no-JavaScript rows)**, section 2.7 (the Still tier shows "a still of the avatar per section"), section 8. All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first (`app/root.tsx` meta and links, `app/lib/stillPictures.ts` — the placeholder this phase fills, `app/styles/`, `components/sections/*`). Work only inside `site/` (and one-off scripts under `design/shots/tools/`). Do not commit.

## Build

1. **Favicon and icons**: a simple favicon in the Mint look (the round accent token mark used on the site; SVG `favicon.svg` plus a 32 px `favicon.ico` and a 180 px `apple-touch-icon.png`), linked from `root.tsx`. This removes the known `/favicon.ico` 404.
2. **Search basics**: per-page `<title>` and `description` (home and the three project pages, words from `content/`), canonical URL from a `SITE_URL` build variable (placeholder until Phase 10), Open Graph and Twitter card tags, a share image `og.png` 1200×630 (a still of the hero window with the name and the statement, made from the site itself with Playwright at build time or once by script and committed), `robots.txt`, `sitemap.xml` listing `/` and `/work/*`. JSON-LD `Person` with name, job title and links from `content/` (no email or phone in JSON-LD).
3. **Stills for the Still tier**: one still picture of the avatar per section that has 3D (hero window, the run, contact), captured from the running site at High with a fixed seed (Playwright, PNG → AVIF and WebP with width and height set), placed so that in the Still tier (no canvas: `?tier=still`, WebGL off, save-data) each section looks like the demo's Still tier. Fill `showStillPictures()`. The built HTML (no JS) must stay readable and must not load these images eagerly below the fold (`loading="lazy"`, except the hero still).
4. **Phones**: check at 390×844 (iPhone 15), 360×800 (Android), 375×667 (small iPhone), 768×1024, both orientations for 390: no horizontal overflow, nothing cut off, touch targets ≥ 44 px, text ≥ 16 px for inputs, safe-area insets respected by the fixed header and the Back pill. Fix the canvas height issue found in 6d: `#gl` uses `100vh` while the renderer uses `innerHeight` → use `100dvh` (with a `100vh` fallback) or set the canvas style height in `resize()`.
5. **Accessibility**: keyboard reaches every control in visual order with a visible focus ring (header, menu, gates, cards, project pages, form, tracker, footer); headings in order (one `h1` per page); contrast AA for all text in the Mint look (measure; fix only by darkening a text colour, never by changing the layout); form errors announced; menu traps focus while open and Escape closes it; `axe` (`@axe-core/playwright`, already a dev dependency) on `/`, each `/work/*` page, the menu open, the form with errors and the tracker: **no serious or critical issue**. The known false positive on `#runIntro` must be confirmed and marked with a short comment, not hidden globally.
6. **Reduced motion and no JS**: with `prefers-reduced-motion` nothing keeps moving and all content is present; with JavaScript off the built HTML shows name, statement, experience, projects, links and email (extend `verify/build-output.test.ts` if a string is missing).

## Checks you run

- `npm run ci` green.
- `design/shots/compare/9b/`: demo vs site pictures for the Still tier at 1440 and 390 (demo `?tier=still`), the phone sizes above (home top, experience, a project page, contact), the menu open on a phone; the axe results as JSON plus a short summary; the keyboard order as a numbered list.
- Stop servers and browsers.

## Report back (short)

What was added; axe summary per page; contrast numbers that were changed; phone issues found and fixed; anything left open.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`, which breaks the web build. After installing, check that `git diff package-lock.json` only adds entries; if binding entries were removed, restore them from `git show HEAD:package-lock.json`. Then run the root `npm run ci`.
