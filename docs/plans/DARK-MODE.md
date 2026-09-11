# Dark mode — plan (phase 6k)

Written 6 Dec 2026. Status: **decisions final (6 Dec); questions 1–5 answered.** Plan only; no code was changed.
Briefs for the builders: `docs/briefs/PHASE-6k-demo.md` and `docs/briefs/PHASE-6k-site.md`.

This file has two parts: **In easy words** (for you) and the **Work sheet** (for the AI helpers).

---

# Part 1 — In easy words

## What you get

- The site gets a plain **dark mode** for Mint. Same site, same amber buttons, same avatar; the paper turns into a deep forest green-black and the 3D scenes are lit like a room at night.
- A small **sun/moon button** sits in the header next to "Let's talk" and "Menu". It hides and comes back with the header. **One press** flips light to dark or dark to light.
- **First visit:** the site follows the device. Device set to dark: dark. Anything else: light.
- The flip **fades over in 0.6 seconds**. With "reduce motion" on, it changes at once.
- The page never shows the wrong theme first and then jumps. The choice is made before anything is painted.
- The amber keyboard-focus ring gets a thin dark outer line in light too (approved), so it can be seen on the paper.

## What is stored

One small note in the visitor's own browser: `theme = light` or `theme = dark`. It is written **only after a press** of the button. A visitor who never presses it has nothing stored and keeps following the device. It is never sent to your server. It is not a cookie, so "No cookies" on the site stays true. No new words are added anywhere.

## How the work goes

1. **Demo first** (your rule). A Fable designer builds the dark look into `design/demo`, with the sun/moon button and a "Device: light / dark" switch to pretend the device setting.
2. **You look and pick** (Stop B).
3. **The site is built** to match: one Opus builder for the brain of it, one Sonnet for the colours, one Opus for the 3D, one Sonnet for tests.
4. **Checked** with numbers (contrast, speed) and pictures, light and dark, demo next to site, at desktop, tablet and phone size.
5. **You look at the site** (Stop C).

Time: about **3.5 to 4.5 hours for the demo**, then about **6 to 8 hours for the site** (some jobs run side by side; heavy commands take turns because of the 8 GB Mac).

## Your stops

| Stop | When | What you do |
| --- | --- | --- |
| A | Done (6 Dec) | The 5 questions are answered below |
| B | After the demo | Open the demo, try the button and the fade, pick the dark accent, say yes |
| C | After the site check | Look at the site in both themes on your Mac and phone |

## Questions (all answered 6 Dec)

1. **First visit.** ANSWERED: follow the device (`prefers-color-scheme: dark` gives dark, anything else gives light). No clock. Your press always wins after that.
2. **Night hours.** ANSWERED: dropped. There is no clock and no night hours.
3. **How the button works.** ANSWERED: a sun/moon toggle; **one press** flips light and dark. No Light / Dark / Auto card and no "Auto" option.
4. **Words about the saved choice.** ANSWERED: dropped. No new words; the existing privacy lines stay as they are.
5. **Amber focus ring on the light paper.** ANSWERED (a): add a thin dark outer line in light too. Approved; shown in the demo.

## My rating

First draft: **7.5 / 10.** After fixing its gaps (listed at the end): **9 / 10.** What keeps it from 10: the contrast numbers below are estimates until the demo check measures them; the fade over a live 3D canvas must be proven in the demo; the glass room and "What I do" redesign is not picked yet.

---
---

# Part 2 — Work sheet (for the AI helpers)

Read `PLAN.md` rules 0.1–0.12 and `NOTES.md` first. Everything here obeys them: demo first, no downgrade, one heavy command at a time (`scratchpad/browser.lock`), builders never commit, no push, CodeRabbit before the commit, never max effort.

## K.1 What was read (state on 6 Dec)

- Demo: `design/demo/src/styles.css` has three looks as token blocks (`html[data-look="mint|night|signal"]`); `app.js` reads `?look=` and calls `stage.rebuild()` on a switch. The Night look's ideas: near-black green ground, mint glow `#7fe3c4`, menu card on `--field`, paper token `#e9efec`, tunnel phases `[accent, #49b8e8, #fff]`, glass tint = accent.
- Site tokens: `site/apps/web/app/styles/tokens.css` (12 colour tokens, Mint). 3D reads colours through `cssVar()` in `app/three/math.client.ts`, so most of the 3D already follows tokens.
- Raw colours outside tokens (must become tokens): `cursor.css` (`#0f1f1a`, `rgba(242,244,239,…)`), `contact.css` (`#ff6b57`, `#ff9a8a`), `run.css` (laptop bezel `#15181a`), `footer.css` (`--foot-dim` fallback), `rail` (`rgba(242,244,239,.34)`), `daylight.css` (`--bg-mint`, `--bg-warm`), `three/stage.client.ts` (`paper: "#fbfbf8"`), `three/pipeline.client.ts` (`#2f7f73`, `#5cbeb0`), `three/dark.client.ts` (`#b6cbca`, `#f2f4ef`, `#ffffff`), `three/glass.client.ts` (`#10201b`, `#9fd8cc`, `#f2f4ef`), plus about 16 `0x…` literals in `app/three`.
- Head script: `FLAGS_SCRIPT` in `app/root.tsx` (one inline script, before `<Meta/>` and `<Links/>`, after `<meta name="theme-color" content="#f2f4ef">`). `<html data-look="mint" suppressHydrationWarning>`.
- CSP: `scripts/csp.mjs` hashes every inline script of every built page; `verify/security.test.ts` checks it. A changed head script needs no manual step.
- Storage: the site uses no `localStorage` or `sessionStorage` today. This will be its first.
- Privacy words: `site/content/src/interactions.ts` → "Visits and likes are counted with a scrambled IP address. No cookies." Contact line: "I keep your name, email, company and message for 12 months … Nothing else is stored." (that line is about the server).
- Work in progress that this plan must not collide with: glass room and "What I do" redesign (demo `?glassLook=`, `?areasLook=`; site flags `GLASS_LOOK` / `AREAS_LOOK`, not in the site tree yet); ELOKA leaving Projects (3 project pages remain).

## K.2 The rule for choosing the theme

```
decideTheme({ choice, deviceDark }) -> "light" | "dark"
  choice === "light"  -> "light"
  choice === "dark"   -> "dark"
  otherwise (null, junk) -> deviceDark ? "dark" : "light"
```

- `choice` = `localStorage.getItem("theme")`, read inside `try/catch` (storage can throw). Any value other than `light` / `dark` is ignored (treated as no choice) and not rewritten.
- `deviceDark` = `matchMedia("(prefers-color-scheme: dark)").matches`. No clock, no hours, no timer.
- URL switch for pictures and tests, never stored: `?theme=light|dark`.
- On `<html>`: `data-theme="light|dark"` (what is shown). `data-look="mint"` stays.
- The toggle has one job: set the theme to the opposite of what is shown, and store it.

**When it is re-checked:** on the media query's `change` event (only while no choice is stored), on `pageshow` (back/forward cache), on a `storage` event (another tab changed the choice), on a toggle press. No timers.

**A device-driven change waits** while the loader wipe, a card fly or the glass break is playing, and runs right after it ends. A toggle press applies at once.

## K.3 Storage and words

- One key: `theme`. Values `light` or `dark`. Written only after a toggle press. A visitor who never presses has nothing stored.
- Never sent anywhere; no timestamp, no id. Storage blocked: the toggle still works for the visit, nothing is remembered, no error shown.
- "No cookies" stays true. No new words (question 4: dropped).

## K.4 No flash of the wrong theme

1. **Head script** (extend `FLAGS_SCRIPT`; one script, one hash). It runs before the stylesheets paint. Shape (the builder minifies it):
   ```js
   var c=null;try{c=localStorage.getItem("theme")}catch(e){}
   var m=(q.match(/[?&]theme=(light|dark)(&|$)/)||[])[1];if(m)c=m;
   var k=c==="light"||c==="dark"?c:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
   d.setAttribute("data-theme",k);
   var tc=document.querySelector('meta[name="theme-color"]');tc&&tc.setAttribute("content",k==="dark"?DARK_GROUND:"#f2f4ef");
   ```
2. **Prerendered HTML** carries no theme (light tokens are the default block). `<html>` already has `suppressHydrationWarning`; add it to the `theme-color` meta too, because the script edits it before React wakes up.
3. **The toggle is hydration-safe:** both icons are in the HTML and CSS shows the right one from `html[data-theme]`. React reads the theme with `useSyncExternalStore` (server snapshot `"light"`), so the ARIA state updates after hydration without a mismatch.
4. **No JavaScript:** `@media (prefers-color-scheme: dark) { html:not(.js) { …dark tokens… } }` and the toggle is hidden. A unit test keeps this block equal to the `html[data-theme="dark"]` block.
5. `color-scheme: light` / `dark` set in CSS per theme (form controls, scrollbars). `@media print` forces the light tokens. `forced-colors: active` is left to the system.
6. The 3D stage reads `data-theme` when it is built, so its first frame is already right. Still-tier pictures (`app/lib/stillPictures.ts`): if a light ground is baked in, render a dark set or cut them to transparent (builder checks; report the byte cost).

## K.5 The fade (600 ms; reduced motion = instant)

- Primary: `document.startViewTransition(() => { set the attributes; stage.applyPalette(); stage.renderOnce(); })`, root cross-fade only, 600 ms, `--ease-a`. One cheap snapshot; every element changes together; elements' own 0.4 s colour transitions cannot trail behind.
- Toggle press: the same soft 600 ms fade, one press, one fade.
- No View Transitions support, `html.rm`, `prefers-reduced-motion`, or `?motion=reduced`: change at once.
- **To prove in the demo:** the old snapshot shows the live WebGL canvas (not a blank). If it does not, fall back to colour-lerping the scene for 600 ms in the frame tick plus a short `theme-fade` class for the page.
- `theme-color` meta flips at the start of the fade.

## K.6 Dark palette (starting values; K1 designs, K2 measures)

Derived from Mint: same hue family as Mint's ink (`#0f1f1a`), Mint's own "on dark" pair reused as ink, amber kept as the action colour, the demo Night look's mint glow added for light effects.

| Token | Light (Mint) | Dark (start) | Note |
| --- | --- | --- | --- |
| `--ground` | `#f2f4ef` | `#0c1512` | forest night; also `theme-color` |
| `--ink` | `#0f1f1a` | `#eef2ed` | est. 16:1 on ground |
| `--ink-soft` | `#3d4c47` | `#a9bab4` | est. 9:1 on ground, 8:1 on field-soft, 5.5:1 on field |
| `--field` | `#b6cbca` | `#24403a` | blazer mint, darkened |
| `--field-soft` | `#dfe7e3` | `#15231f` | cards and panels |
| `--accent` | `#e8a020` | `#e8a020` | est. 8.4:1 on ground; option B in the demo: `#7fe3c4` |
| `--on-accent` | `#0f1f1a` | `#0f1f1a` | est. 7.7:1 |
| `--dark` | `#07100d` | `#040907` | must stay deeper than ground so the laptop zoom still "goes somewhere" |
| `--dark-panel` | `#10201b` | `#10201b` | |
| `--on-dark` / `--on-dark-soft` | `#f2f4ef` / `#a9bab4` | same | |
| `--window` | `#10201b` | `#13241f` | "a lit room at night": one step above ground, plus a thin mint edge |
| new `--glow` | `#5cbeb0` | `#7fe3c4` | halo, pipeline lines, glass tint, rim light |
| new `--paper` | `#fbfbf8` | `#e9efec` | paper-coloured 3D tokens (demo Night value) |
| new `--bezel` | `#15181a` | `#2a3431` | laptop frame must not vanish on dark ground |
| new `--cur` / `--cur-halo` | `#0f1f1a` / `rgba(242,244,239,.95)` | `#f2f4ef` / `rgba(7,16,13,.9)` | cursor dot and ring flip |
| new `--err` / `--err-text` | `#ff6b57` / `#ff9a8a` | same | contact is dark in both themes |
| new `--focus-edge` | `#0f1f1a` (approved, Q5a) | none | thin dark outer line for the focus ring on light |
| `--bg-mint` / `--bg-warm` | `.11` / `.14` alpha | about `.07` / `.05` | Daylight becomes "Moonlight" |

All ratios above are estimates by the WCAG formula; K2 replaces them with measured numbers.

**Contrast method (K2 and the site test):**
1. Token pairs: a script parses both token blocks, resolves the few `color-mix()` values in sRGB, lays alpha colours over their ground, and checks a written pair table (`fg`, `bg`, `kind`, where used). Bars: text 4.5:1, large text (24 px+ or 19 px bold) 3:1, controls, focus ring and state marks 3:1. Decoration: dark must be no lower than Mint light's ratio for the same pair.
2. Real page: axe colour-contrast in both themes on `/`, one project page and `/404`.
3. Text over 3D (hero foot, run lines, job log, contact heading, rail label, counter): from a headed screenshot, take the pixels under each text box, find the one closest in brightness to the text, and compute the ratio on that worst pixel.
4. Light-theme pairs that already fail are **listed for the owner, never hidden**. The amber focus ring on paper is fixed by the approved dark outer line (question 5).

## K.7 Every section and state in dark

| Place | What changes |
| --- | --- |
| Header | Inherits tokens; `dark-top` logic unchanged (both inks are light in dark). New toggle in `.top-actions`, 46 px high like the others, inside `.top` so `.away` hides it with the header. At 900 px and under "Let's talk" is already hidden, so mark + toggle + Menu fit; check 390 and 320 |
| Toggle | One round button: sun when light, moon when dark (icon shows the current theme). One press flips the theme. `<button aria-pressed>` with an accessible name ("Dark mode"); Space/Enter work; focus ring as everywhere. A polite live region says "Theme: Dark". Hidden without JS. No card, no Auto |
| Menu card | On `--field` in dark (demo Night rule) so it lifts off the ground; hover row `--field-soft`; current-step square stays amber |
| Hero | Window `--window` + mint edge; text and foot from tokens; scroll hint line `--field` |
| Counter and like | Number, label, like button idle / hover / liked / busy / error from tokens; liked mark keeps 3:1 on ground |
| About, stats, ribbon, markers | Tokens; marker stroke is `--field` behind ink (est. 9.9:1) |
| What I do | Tokens only, for the list, the sideways scroll and both `AREAS_LOOK` options (rule K.9) |
| Experience | Track bar, gates (idle, passed, on), token dot, story panels, chips from tokens |
| Projects chapters | Outline words use `color-mix(field, ground)`: check they still read; placeholder art (`ProjectArt.tsx`) must draw from tokens |
| Module maps, Skills web | Dark panels on a dark ground: add a 1 px inner line (`color-mix(on-dark 12%, window)`) so the panel edge shows; lit nodes keep the amber ring |
| The run | Laptop `--bezel`; screen glows a little (no new light); `--dark` deeper than ground; lines, job log, gate pill unchanged |
| Contact, form, tracker | Already dark in both themes: no visual change expected; re-measure errors (`--err` border, `--err-text`), focus border, placeholder text, all three tracker outcomes, the `mailto:` fallback, the noscript line |
| Footer | Name fill (`--foot-dim` via `color-mix`), token, time, links hover |
| Rail and top line | `.rail` on dark ground uses the `.rail.dark` values everywhere in dark |
| Cursor | `--cur` / `--cur-halo`; ring and "View" label at least 3:1 on ground, field-soft, window, card pictures and dark, both themes |
| Hover / focus / press | Every pill kind (`ink`, `soft`, `accent`), links, cards, gates, chips; focus ring amber (8.4:1 on dark ground) with the thin dark outer line in light |
| Loader and wipe | Loader stays `--dark`; in dark the wipe reveals a dark page, so the wipe edge gets a 2 px `--glow` line to stay readable; counter and bar unchanged |
| Project pages, Back pill, key hint | Tokens; no 3D |
| 404 | Tokens |
| Daylight background | "Moonlight" values of `--bg-mint` / `--bg-warm` |
| Selection, scrollbars, form autofill | `::selection` amber; `color-scheme`; autofill background checked in Chrome and Safari |
| Reduced motion, Medium and Still tiers, phones | Same tokens; stills per K.4.6 |

## K.8 The 3D scenes in dark (no cost in frames)

Rules: **no new lights, no new passes, no bloom, no extra draw calls, no rebuild on a flip.** Only colours, intensities and fog values change, in place.

- `stage.applyPalette()`: materials made through `materials.client.ts` register `(material, property, token)`; a theme change sets those colours, the clear colour, fog and light values, then draws one frame. Material types and defines stay the same, so no shader is recompiled. `rebuild()` is not used for a flip.
- Bars: draw calls equal to light (hero 84, run 43 / 76); fps in dark within 2 of light at 1440 (about 120) for the hero, the Pipeline loop, the run at p 0.9–0.99 and the contact scene; no frame over 20 ms during a flip.

| Scene | Dark design |
| --- | --- |
| Hero window | Night rig: ambient down, the key light warmer and lower (a desk lamp), the existing fill tinted `--glow` as a rim so hair and shoulders separate from the window; token colours from the palette; paper tokens `--paper` |
| Avatar (hero, run, contact) | Blazer, turtleneck, glasses unchanged. Hair, trousers and shoes get a small albedo lift in dark so the outline holds about 3:1 against the ground behind (measured from a picture) |
| Companion in the margin | Stands on the dark ground: same albedo lift, soft `--glow` rim, contact shadow darker than ground or dropped |
| Pipeline loop | Canvas paints the dark grounds; line hue from `--glow` at lower strength (replaces `#2f7f73` / `#5cbeb0`); text over the brightest line still passes 4.5:1 (K.6 step 3) |
| Tunnel and tech tiles | Already a dark world. Phases `[field, accent, paper]` read from tokens; tile tint one tone from the palette; fog to `--dark`. The entry must still feel like a step down: screen glow up, ground to `--dark` |
| Glass room | Room from `--dark-panel` / `--window`, edges `on-dark` at low alpha, pane tint `--glow`. **Flash cap:** in dark the break's peak brightness is at most 60 % of light's and there is one flash only (never three in a second) |
| Contact scene, mail token | Unchanged apart from token reads |
| Daylight glows in `tiles.client.ts` | Read the Moonlight alphas; the contrast rule there keeps counting them |

## K.9 Covering the redesign in progress

- Dark values live in tokens, never inside a look. A unit test fails on any raw colour in `app/styles/*.css` (outside `tokens.css`) and `app/three/*` (small allowlist). So whichever glass room and "What I do" option wins, it is dark-ready.
- If the owner has picked A or B before K1b starts, the designer does the winner only. If not, K1 covers everything else and a small slice **K1c** does the winner after the pick.
- ELOKA: three project pages only; nothing is designed for `/work/eloka`.

## K.10 Browser bar colour, icons, share images, CSP

- `theme-color`: `#f2f4ef` in light, the dark ground in dark; set by the head script, updated on every flip. `site.webmanifest` stays light (it cannot vary).
- Share images: **unchanged.** They are fetched by other sites' robots, which have no theme; one picture per page.
- Favicon: PNG and apple-touch **unchanged.** `favicon.svg`: add a `prefers-color-scheme: dark` rule inside the SVG only if the mark measures under 3:1 on a dark tab strip (it follows the browser's own theme, which is right for a tab).
- CSP: the head script text changes, so its hash changes; `scripts/csp.mjs` regenerates every page's policy at build and `verify/security.test.ts` proves it. No inline styles (rule F10): the controller sets attributes and classes only. No new directive. Keeping one head script keeps the `_headers` lines under their length limit.

## K.11 Tests

- **Unit, `theme.test.ts`:** `decideTheme` over choice {none, light, dark, junk} × device {light, dark} (8 cases); storage that throws; a press stores the opposite of what is shown; no key before a press.
- **Head-script parity:** run the `FLAGS_SCRIPT` string in a fake document over the same 8 cases; it must agree with `decideTheme` every time.
- **Tokens:** dark and light define the same names; the no-JS block equals the dark block; the pair table passes K.6; no raw colours outside tokens.
- **End to end** (Playwright, headed Chrome, under the lock; `emulateMedia({ colorScheme })`):
  1. First paint: an init script records every value `data-theme` ever takes; it must take exactly one, and the body background at the first frame is the expected ground. Run for device light, device dark, stored light, stored dark.
  2. Toggle: one press on light gives dark, key written, with a 600 ms fade; reload gives dark with zero flips; one press back gives light. No key before the first press.
  3. Reduced motion: the flip is instant, no transition.
  4. Device dark, nothing stored → dark. Stored light with device dark → light. Stored dark with device light → dark.
  5. Storage blocked → no error, toggle works.
  6. Hydration: no console error or warning in either theme with a stored choice.
  7. CSP: built pages served with the generated headers raise no `securitypolicyviolation`.
  8. axe in both themes on `/`, `/work/social`, `/404`; keyboard pass over the toggle.
- **Speed:** the existing fps script in both themes (K.8 bars).
- Fix rounds run only the affected tests; the full CI and e2e run once before the commit (owner rule).

## K.12 Pictures

`design/shots/compare/6k/index.html`: demo next to site, light and dark.
- Every section at 1440, 768 and 390.
- States at 1440 (and 390 where the layout differs): toggle in both states, Menu open, hover and focus on each pill kind, a card hover, cursor on each ground, counter liked, form errors, the three tracker outcomes, project page, 404, loader mid-wipe, glass break peak, reduced motion, Medium and Still tiers.
- Pairs are judged same / better / worse; any "worse" blocks. Light must be pixel-equal to today's light except the approved additions (the toggle; the focus edge).

## K.13 Jobs

Heavy commands (build, vitest, typecheck, preview, Playwright) take `scratchpad/browser.lock`, one at a time. Thinking and editing may overlap. Checkers that overlap a builder only read.

| # | Job | Model / effort | Time | Order and overlap |
| --- | --- | --- | --- | --- |
| A | Owner answers the 5 questions (done 6 Dec) | Owner | | **Stop A, closed** |
| K1a | Demo: dark palette, every section and state, the toggle, device rule, fade | Fable xhigh | 1–1.5 h | first |
| K1b | Demo: 3D night look (hero, loop, tunnel, glass, companion, avatar), flash cap, fade over the canvas proven | Fable xhigh | 1.5–2 h | after K1a |
| K1c | Demo: dark for the glass room / What I do winner, if picked late | Fable high | 40 min | after the owner's A/B pick |
| K2 | Demo check: contrast measured, fps light vs dark, reads the pictures | Fable high | 45–60 min | after K1b |
| K2p | Demo pictures, light and dark, 3 widths | Sonnet low | 20 min | with K2, under the lock |
| B | Owner tries the demo and picks | Owner | | **Stop B** |
| K3 | Site: theme brain — `decideTheme`, head script, controller (device, storage, fade), `theme-color`, the toggle | Opus high | 1.5–2 h | first on the site |
| K4 | Site: token sweep — dark block, no-JS block, raw colours to tokens, per-section fixes, print | Sonnet medium | 1.5–2 h | side by side with K3 (different files) |
| K5 | Site: 3D night — `applyPalette` in place, per-scene values, stills | Opus high | 2.5–3 h | after K3; side by side with K6 |
| K6 | Site: tests — unit, parity, tokens and contrast, raw-colour guard, e2e | Sonnet medium | 1–1.25 h | after K3 and K4 |
| K7 | Pictures: demo vs site, light and dark, 3 widths and states | Sonnet low | 30–45 min | after K4–K6, under the lock |
| K8 | Check of the hard pieces: no flash, hydration, CSP, fade, 3D, fps | Fable high | 1 h | after K7 |
| K8m | Check of the smaller pieces: token sweep, words, docs | Fable medium | 30 min | with K8, read only |
| K9 | Fix round (at most two) | Opus high or Sonnet medium, by piece | 0.5–1.5 h | after K8 |
| K10 | Docs (K.14) | Sonnet medium | 30 min | with K8 |
| K11 | Final verdict: every pair, completeness lines | Fable xhigh | 45 min | last |
| — | Full CI + e2e once, CodeRabbit, local commit | Orchestrator | 20 min | before Stop C |
| C | Owner looks at the site in both themes | Owner | | **Stop C** |

Totals: demo about 3.5–4.5 h; site about 6–8 h on the clock (about 10–12 h of helper work). A weaker result from a cheaper run is redone one level up; two failed fix rounds on one piece: stop and ask the owner.

## K.14 Docs to update (K10)

- `PLAN.md`: 2.4 (Mint has a dark version; Night look B retired into it), 2.7 (theme is a fourth separate setting beside tier, layout and reduced motion), section 7 (dark fps and contrast rows), section 8 (two-theme pictures and tests).
- `NOTES.md`: the owner's 6 Dec decisions and answers (dark mode, no clock), phase log row 6k, any xhigh use.
- `docs/COMPLETENESS.md`: lines for the toggle, the device rule, no flash, storage, each scene in dark, the contrast table.
- `site/README.md`: the `theme` key, the device rule, `?theme=`.
- `site/content/src/interactions.ts`: no change (question 4: no new words).
- `docs/briefs/PHASE-6k-*.md`: amended with the owner's picks after Stop B.

## K.15 Self-review

First draft **7.5 / 10**. Gaps found and fixed in this version:

1. First-visit rule needed a clear order → device decides on first visit, a press always wins and is saved (question 1, final).
2. The toggle and the `theme-color` meta would mismatch at hydration → CSS-driven icons, `useSyncExternalStore`, `suppressHydrationWarning`.
3. No plan without JavaScript → `prefers-color-scheme` block guarded by a test.
4. A flip would have rebuilt the 3D stage (a hitch) → in-place `applyPalette`, one frame.
5. A page-wide colour transition trails behind elements' own transitions → View Transition cross-fade, with a proven fallback.
6. Token contrast alone misses text over 3D → worst-pixel measurement.
7. The redesign in progress could ship un-themed → tokens-only rule plus a raw-colour test, slice K1c.
8. Bright glass flash at night → flash cap.
9. Storage written for every visitor → written only after a press; blocked storage handled.
10. A device-driven flip in the middle of a wipe, fly or glass break → it waits until the effect ends.
11. The head script cannot import the tested function → parity test.
12. An existing light-theme contrast failure would surface in the new test → fixed with the approved dark outer line (question 5).
13. Still-tier pictures and the laptop bezel on dark ground → K.4.6 and `--bezel`.

Final **9 / 10**. Open: measured contrast (K2), canvas fade proof (K1b), the A/B pick for the glass room and What I do.
