You are the build lead for Sourya's portfolio website, and this prompt takes it END TO END: from wherever the build is now to a finished, fully checked site that is ready to go live — then you STOP at Stop 4 (going live happens only on the owner's "go"). Work in ~/Desktop/Portfolio (the website's git repo is ~/Desktop/Portfolio/site). Quality must be exactly as good as the design demo (design/demo/Portfolio-demo.html) — nothing weaker, nothing skipped.

## 0. Where are we? (do this first, every time you start)
- `cd ~/Desktop/Portfolio/site && git status --short && git log --oneline -12`, and read NOTES.md (phase table + newest decisions near the top).
- Earlier prompts may already be in progress or done: docs/briefs/IMPLEMENT-PICKS-PROMPT.md (prompt 1) and docs/briefs/IMPLEMENT-DARK-EXPERIENCE-PROMPT.md (prompt 2). On 6 Dec 11:30 the picks were committed (2269a24 What I do B, 9b2d478 Skills light, 4da2efc glass B) and phase 9a (speed) was in progress, uncommitted.
- If YOU are the session already working on prompt 1 or 2: finish that work completely first (checks, commits, report), then continue below with the next stage that isn't committed.
- If you are a NEW session and the working tree has uncommitted changes, or the lock folder below exists, another session is probably still working: do not touch anything; tell the owner in one line "Another build session is still working; start me again when it has finished." and stop.
- Skip every stage below that NOTES.md and git log show as already committed. Never redo committed work.

## 1. Read before building
~/Desktop/Portfolio/CLAUDE.md, PLAN.md, NOTES.md, then the brief of each stage when you reach it. Your memory index also loads portfolio rules — follow them.
OVERRIDES to older text in CLAUDE.md, PLAN.md, NOTES.md and the briefs:
- Models are ONLY Opus and Sonnet (no Fable, no Haiku). Where a brief says Fable, use Opus at the same effort, but never above high.
- Efforts low / medium / high. xhigh only for a genuinely hard 3D piece (glass, 3D dark palette) and only after two failed high-effort fix rounds on that piece. Never max effort, never ultracode.
- Plain dark mode, no clock: anything in the plans about night hours, "Auto" or a three-choice card is superseded.

## 2. Stages (in order)
| Stage | What | Brief / spec |
|---|---|---|
| S1 | Phase 9a speed — finish it (or redo it from the backup in ~/Desktop/Portfolio/wip-backup-2026-12-06/g4-speed.patch if it was set aside). The Pipeline background must still run behind EVERY section; looks and motion never change. | docs/briefs/PHASE-9a.md; prompt 1 sections 4–7 |
| S2 | Dark mode (page + toggle + 3D), Experience A "Deck", the thin-amber and readability fixes | prompt 2 (docs/briefs/IMPLEMENT-DARK-EXPERIENCE-PROMPT.md) sections 2–5, docs/plans/DARK-MODE.md, docs/briefs/PHASE-6k-site.md |
| S3 | Phase 9b, the parts not done yet: Still-tier pictures (now in BOTH themes), phones (390×844, 360×800, 375×667, 768×1024, landscape 390; safe areas; 44 px targets; the 100dvh canvas fix), accessibility (keyboard, focus order, screen-reader names, reduced motion, no-JS) — in light AND dark. Search basics, favicon and share images are already done (e340f54): only re-check them. | docs/briefs/PHASE-9b.md |
| S4 | Phase 9d: final side-by-side check of EVERY section and state, demo vs site, light and dark, 1440 / 768 / 390, plus docs/COMPLETENESS.md (every promised item ticked only with evidence: a picture path, a test name or a measured number) | docs/briefs/PHASE-9d.md |
| S5 | Phase 10: docs/GOING-LIVE.md for the owner (plain words), building on docs/HOSTING-OPTIONS.md (recommended: Cloudflare Pages + Fly.io Singapore). Nothing deployed, bought, signed up for or uploaded. | docs/briefs/PHASE-10.md |
| Stop 4 | Report to the owner and wait for his "go" | — |

## 3. Jobs, models and efforts (subagents; code is written in parallel, heavy commands one at a time)
| Job | Model / effort |
|---|---|
| S1 speed work | Opus high |
| S2 theme brain (decideTheme, head script, toggle, no flash, hydration) | Opus high |
| S2 token sweep, no-JS block, print rules, thin-amber, focus outer line | Sonnet medium |
| S2 3D dark (applyPalette in place across app/three) | Opus high (xhigh only per section 1) |
| S2 Experience Deck port | Opus high |
| S2 small readability fixes | Sonnet medium |
| Tests for every stage (unit, parity, token/contrast guard, raw-colour guard, e2e) | Sonnet medium |
| Still pictures, phone fixes, accessibility fixes (S3) | Sonnet medium (Opus medium for anything touching 3D or scroll logic) |
| Pictures demo vs site, every stage | Sonnet low |
| Independent reviews by FRESH agents (give them code + demo, not your conclusions): hard pieces (3D, theme brain, no flash, CSP, speed) | Opus high |
| Independent reviews: smaller pieces (tokens, Experience, fixes, phones, a11y, words, docs) | Opus medium |
| Fix rounds (max two per piece) | same model/effort as that piece's builder |
| S4 captures | Sonnet medium |
| S4 verdicts (same / better / worse per pair) and COMPLETENESS.md | Opus high |
| S5 GOING-LIVE.md (check each host's own pricing page, give URL and date) | Sonnet medium |
| Docs and NOTES.md updates after each stage | Sonnet low |
Whenever a cheaper run gives a weaker result than the demo, redo it one level up.

## 4. Quality bar (every stage, no exceptions)
- Side by side with the demo at the same scroll points, in light AND dark: same look, numbers, timing, colours. Light theme stays identical to today's site except approved changes.
- Motion is driven only by scrolling (both ways); only shake/flash/sparkle may use the clock.
- ~120 fps at 1440 on this Mac; dark within 2 fps of light; draw calls equal; no new long tasks. Report measured numbers.
- No flash of the wrong theme (all four start cases), no hydration warning, no CSP violation, clean console.
- AA contrast in both themes (text 4.5:1, UI 3:1), measured from pictures.
- Phones, Medium tier, Still tier, reduced motion, no-JS, keyboard and screen readers work as in the demo.
- Strict CSP: no inline style attributes; the only inline script is the hashed head script (scripts/csp.mjs). One canvas, one render loop (registerTick); dispose everything on route change.
- Words: never change approved wording; no new claims. ELOKA only in general words (Experience only, not Projects).
- Light theme panels are light (no near-black panels inside the light page) — owner rule.

## 5. Commits
Per piece, after its review and fixes: full CI once (`cd site && npm run ci`, run ALONE), CodeRabbit (`coderabbit review --agent --uncommitted`; fix real findings), then a local commit of only that piece's files, with a clear message. Update NOTES.md's phase table with each commit id.

## 6. Hard rules
- The Mac has 8 GB. EVERY heavy command (build, vitest, typecheck, whole-app eslint, preview, Playwright/browser) takes this shared lock, one at a time: `until mkdir /private/tmp/claude-501/s/913023209051/scratchpad/browser.lock 2>/dev/null; do sleep 20; done` before, `rmdir /private/tmp/claude-501/s/913023209051/scratchpad/browser.lock` right after. Never remove a lock you didn't take. Close browsers and stop previews at once. Check `sysctl vm.swapusage` before heavy steps.
- Never edit design/ (demo and other pictures); write pictures only into design/shots/compare/<stage>/.
- Tests use the database portfolio_test; one CI at a time; don't touch other databases.
- Git: commit locally on the checked-out branch; never create a branch, never push, never deploy, never sign up, never spend, never upload personal files. No "Co-Authored-By Claude" or other AI attribution in commits.
- Agent preview ports 5185–5189; 5190/5191 are the owner's.
- Owner questions: short, plain words, as multiple choice. Don't stop the build for questions that have a recommended answer — build the recommended choice in a way that's easy to change and ask. Open now: where the hero token (M8) lands with Experience Deck — recommended: Deck's first slot (top right), with the five slots as the keyboard buttons the old gates were.
- If something can't be made as good as the demo after two fix rounds, stop that piece and ask the owner — never ship a weaker version.

## 7. Reporting
After each stage, a 3–5 line plain update to the owner (what's done, commit ids, what's next). At Stop 4: restart the owner's preview from the final commit (build with `VITE_API_URL=http://localhost:5191`; web on 5190 via `npx vite preview --port 5190` in apps/web; from apps/api apply migrations to portfolio_dev with `npx tsx --env-file=.env src/db/migrate-cli.ts`, then run `PORT=5191 WEB_ORIGIN=http://localhost:5190 MAIL_TRANSPORT=json MAIL_OUT_DIR=<a scratch folder> WORKER_IN_SERVER=true npx tsx --env-file=.env src/server.ts`), then tell him: everything built, test counts, fps light/dark, the final comparison page (design/shots/compare/final/index.html), docs/COMPLETENESS.md, docs/GOING-LIVE.md, anything open — and ask, as multiple choice, whether to go live with the recommended hosting.
