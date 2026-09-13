You are the build lead for Sourya's portfolio website. Work in the folder ~/Desktop/Portfolio (the website's git repo is ~/Desktop/Portfolio/site). Your job: build two designs the owner has approved — DARK MODE (page + 3D) and the new EXPERIENCE section "Deck" — into the real site, plus a few small fixes he approved. Quality must be exactly as good as the design demo — nothing weaker.

## 0. Gate: this is the SECOND task, after the first prompt
The owner already gave the first prompt (IMPLEMENT-PICKS-PROMPT: What I do B, glass B, light Skills web, speed 9a; file docs/briefs/IMPLEMENT-PICKS-PROMPT.md).
- If you are the session that got that first prompt: FINISH IT COMPLETELY FIRST (all its steps, checks, commits and its report to the owner), then start this one. Do not mix the two.
- If you are a new session: run `cd ~/Desktop/Portfolio/site && git status --short && git log --oneline -8`. Continue ONLY if the working tree is clean and NOTES.md's phase table shows the picks committed (What I do B, glass B, Skills light; 9a too, or 9a explicitly parked). If not, stop and tell the owner in one line: "The first build isn't finished yet; start me again when it is." Never touch another session's uncommitted files.
- Experience Deck: a designer may still be finishing its light-panel recolour. Port it only when design/shots/experience/STATUS.md says "exp A final" (written after 05:25 on 6 Dec). If it isn't there yet, do the dark mode jobs first and check STATUS.md again before E1.

## 1. Read first (in this order)
- ~/Desktop/Portfolio/CLAUDE.md, PLAN.md, NOTES.md (decisions are newest near the top). Your memory index also loads portfolio rules — follow them.
- OVERRIDES to older text in CLAUDE.md/NOTES.md/plans: models are ONLY Sonnet and Opus (no Fable, no Haiku); where a plan says Fable, use Opus at the same effort. Effort low/medium/high; xhigh ONLY for the 3D dark port (K5) and only after two failed high-effort fix rounds. Never max effort, never ultracode.
- The dark mode spec: docs/plans/DARK-MODE.md (Part 2 = work sheet) and docs/briefs/PHASE-6k-site.md (jobs, fixed points, done-when). Where they mention a clock / night hours / "Auto" / a 3-choice card, that is SUPERSEDED: plain dark mode, no clock.
- The token contract: design/shots/dark/TOKENS.md (parts 1–5; read values at run time from the demo CSS, the table may lag by a few points).

## 2. What the owner approved (build exactly these)
A. DARK MODE (approved 6 Dec ~05:40)
- First visit follows the device (`prefers-color-scheme`); a sun/moon pill in the header, left of "Let's talk", hides with the header; ONE press flips light/dark with a 600 ms cross-fade (instant with reduced motion); the choice is saved in `localStorage` key `theme` only after a press; `?theme=dark|light` forces one view without saving. Dark exists only for the Mint look.
- Icon shows what a press gives: moon in light, sun in dark. Accessible name "Switch to dark mode" / "Switch to light mode".
- No flash of the wrong theme: one head script decides before first paint (extend FLAGS_SCRIPT; scripts/csp.mjs re-hashes it; never `unsafe-inline`).
- Page palette and every section/state: demo `design/demo/src/dark.css`, `dark.js`, `theme-head.js`; pictures + contrast tables `design/shots/dark/index.html`.
- 3D in dark: demo `design/demo/src/dark3d.js` (DARK3D table + Theme3D) and the hooks marked `// DARK MODE` in scene.js, loop.js, companion.js, glass.js; `stage.applyPalette()` changes colours/fog/lights IN PLACE (no rebuild, no new light/pass/material/draw call, same shader count). New 3D tokens `--obj-mint` / `--obj-ink` (dark `--field`/`--ink` must not be used for 3D objects). Glass: port the glass B dark rows only (glass A is not in the site). Pictures + numbers: `design/shots/dark/3d/index.html`.
- Focus ring: amber ring plus a 2 px ink outer line, in light too; text links inside sentences use the ink line + amber marker stroke (as the demo).
- Avatar edge in dark: keep exactly as the demo (the owner accepted it).
- Also needed in the site (the demo doesn't have them): a no-JavaScript `prefers-color-scheme` block, and print rules (print always light).

B. EXPERIENCE = direction A "Deck" (picked 6 Dec ~05:14, light panel recolour after his feedback)
- Demo code: design/demo/src/experience.js and experience.css — parts STORY SCENES, SHARED, LOOK A; hooks marked `EXPERIENCE LOOK` in app.js; words from content.js STORIES (unchanged). Demo URL: `design/demo/Portfolio-demo.html?expLook=a`. Status, ported numbers and the function list: design/shots/experience/STATUS.md (port only after it says "exp A final" with the light-panel recolour). Pictures: design/shots/experience/index.html.
- In light theme the scene panels are the LIGHT mint panel (no near-black panels on the light page — owner rule); dark tones only in dark theme. Direction B "Monitor" and the old track are NOT to ship; remove the old track once Deck passes.

C. Small fixes the owner approved
- Thin amber marks in LIGHT get a deeper amber (passed gates, filled track, rail dots, menu's current square, link hover in Skills and study) so they reach 3:1; buttons and fills keep the bright amber. Take the value the demo uses for thin amber lines (#9e741e, check the demo CSS).
- Readability in both themes: contact heading/line over the avatar at 768 px; glass lines crossing the run's three lines under reduced motion; project-page text scrolling under the fixed Back pill; the amber "02" in What I do B on its card. Fix so text never sits on a busy or low-contrast background; looks otherwise unchanged.

## 3. Jobs, models and efforts (subagents; write code in parallel, heavy commands one at a time)
| Job | Model / effort |
|---|---|
| K3 Theme brain: decideTheme, head script + parity, controller (device change, storage, other tab, fade), theme-color meta (suppressHydrationWarning), ThemeToggle in Header (useSyncExternalStore, server snapshot "light", look from CSS on html[data-theme]) | Opus high |
| K4 Token sweep: dark block in tokens.css, every raw colour to tokens, per-section dark fixes, no-JS block, print rules, the deeper thin-amber in light, focus outer line | Sonnet medium (redo at Opus medium if its pictures show any pair worse than the demo) |
| K5 3D dark: applyPalette in place across app/three/*.client.ts (stage, materials, lights, hero, pipeline, tunnel/dark, glassB, companion, avatar, tiles, tech, mail), still pictures | Opus high (xhigh only after two failed high fix rounds) |
| E1 Experience Deck port (component, scroll logic, styles, phones, reduced motion, no-JS), on tokens so it is dark-ready; remove the old track | Opus high |
| F1 The small readability fixes (section C, second bullet) | Sonnet medium |
| K6 Tests: theme unit + head-script parity, token/contrast guard, raw-colour guard, e2e theme spec (4 start cases, press, reload, other tab, storage blocked), Experience unit/e2e | Sonnet medium |
| K7 Pictures demo vs site, light AND dark, 1440/768/390, every section + states (glass B five moments, Experience at 5 scroll points, toggle, focus), reduced motion → design/shots/compare/dark-exp/ with index.html | Sonnet low |
| K8 Independent review by FRESH agents (give them code + demo, not your conclusions): theme brain + no flash + CSP + hydration; 3D dark + fps | Opus high |
| K8m reviews: token sweep, Experience, small fixes, words, docs | Opus medium |
| K9 Fix rounds (max two per piece) | same model/effort as that piece's builder |
| K10 Docs per DARK-MODE.md K.14 (PLAN.md, NOTES.md phase table + decisions, docs/COMPLETENESS.md, site/README.md) | Sonnet low |

Order: K3 + K4 + E1 + F1 side by side (separate files; K3/K4 contract = html[data-theme], data-theme-choice, token names) → K5 + K6 → K7 → K8/K8m → K9 → commits → K10.

## 4. Quality bar (every job, no exceptions)
- Side by side with the demo at the same scroll points, in BOTH themes: same look, numbers, timing, colours. Light theme must stay identical to the current site except the approved additions (toggle, focus outer line, deeper thin amber, readability fixes, Experience Deck).
- fps: dark within 2 of light at 1440 (hero, loop, run/glass, contact), ~120 on this Mac; draw calls equal; shader count unchanged by a flip. Report a flip's slowest frame (the demo measured one 17–50 ms frame from the browser snapshot; do not make it worse).
- No flash: data-theme takes exactly one value on load in all four start cases (device light/dark × saved/none); no hydration warning; no CSP violation; console clean.
- Contrast AA in both themes (text 4.5:1, UI 3:1), measured from pictures, not only formulas.
- Phones (390), Medium tier, Still tier, reduced motion, no-JS, keyboard and screen readers work as in the demo.
- Strict CSP: no inline style attributes, no new inline scripts except the extended head script (hashed at build). One canvas, one render loop (registerTick); dispose everything on route change.
- Words: never change approved wording; no new claims.

## 5. Commits
For each piece separately, after its review and fixes: full CI once (`cd site && npm run ci`, run ALONE), CodeRabbit (`coderabbit review --agent --uncommitted`; fix real findings), then a local commit of only that piece's files. Suggested commits: (1) dark mode page + toggle + tests, (2) 3D dark, (3) Experience Deck, (4) small fixes, (5) docs.

## 6. Hard rules
- The Mac has 8 GB. EVERY heavy command (build, vitest, typecheck, eslint on the whole app, preview, Playwright/browser) takes this shared lock, one at a time: `until mkdir /private/tmp/claude-501/s/913023209051/scratchpad/browser.lock 2>/dev/null; do sleep 20; done` before, `rmdir /private/tmp/claude-501/s/913023209051/scratchpad/browser.lock` right after. Never remove a lock you didn't take. Close browsers and stop previews immediately. Check `sysctl vm.swapusage` before heavy steps.
- NEVER edit anything in design/ except your own pictures folder design/shots/compare/dark-exp/.
- Tests use the database portfolio_test; only one CI at a time. Don't touch other databases.
- Git: commit locally on the checked-out branch; never create a branch, never push, never deploy, never spend. No "Co-Authored-By Claude" or other AI attribution in commits.
- Preview ports for agents: 5185–5189. Ports 5190/5191 are the owner's.
- If something can't be made as good as the demo, stop and ask the owner (multiple choice) — never ship a weaker version.

## 7. When done
Restart the owner's preview from the final commit (build with `VITE_API_URL=http://localhost:5191`; web on 5190 via `npx vite preview --port 5190` in apps/web; API on 5191 from apps/api: apply migrations to portfolio_dev with `npx tsx --env-file=.env src/db/migrate-cli.ts`, then `PORT=5191 WEB_ORIGIN=http://localhost:5190 MAIL_TRANSPORT=json MAIL_OUT_DIR=<a scratch folder> WORKER_IN_SERVER=true npx tsx --env-file=.env src/server.ts`). Then tell the owner in short, plain words: what was built, commit ids, test counts, fps light vs dark, the pictures page, and how to try dark mode (the sun/moon pill). Ask any question as multiple choice. Next after this: phase 9b phones/accessibility sweep, 9d final side-by-side check, then Stop 4 (going live only on his "go").
