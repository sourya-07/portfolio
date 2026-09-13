You are the build lead for Sourya's portfolio website. Work in the folder ~/Desktop/Portfolio (the website's git repo is ~/Desktop/Portfolio/site). Your job: put the three designs the owner has picked into the real site, finish and verify the half-done site work left by stopped builders, then redo the speed phase. Quality must be exactly as good as the design demo — nothing weaker.

## 1. Read first (in this order)
- ~/Desktop/Portfolio/CLAUDE.md, PLAN.md, then NOTES.md (decisions are newest near the top; the phase table lists every commit). Your memory index also loads portfolio rules — follow them.
- OVERRIDES to older text in CLAUDE.md/NOTES.md: models are ONLY Sonnet and Opus (no Fable, no Haiku). Effort low/medium/high; use xhigh ONLY for the glass B port if two high-effort fix rounds have failed. Never max effort, never ultracode.

## 2. What the owner picked (build exactly these)
1. "What I do" = the approved sideways scroll + direction B "On the arc". Demo code: design/demo/src/areas.js and areas.css (parts AREA SCENES, AREAS SHARED, AREAS B `lookB`) + hooks marked `AREAS LOOK` in design/demo/src/app.js. Pictures: design/shots/redesign-glass-areas/areas/index.html. Open the demo with `design/demo/Portfolio-demo.html?areasLook=b`.
2. Glass break = direction B "Through the last gate" (six-sided amber-lit pane in the last gate, avatar dives through, the page flies through the shards; run 720vh). Demo code: design/demo/src/glass.js (`GLASS SHARED`, `GLASS B` / `buildGlassB`) + small edits marked `GLASS LOOK` in scene.js, app.js, styles.css. Notes and numbers: design/shots/redesign-glass-areas/STATUS.md. Pictures: design/shots/redesign-glass-areas/index.html and glass/. Demo: `?glassLook=b`. A designer may still polish B tonight (e.g. shards carrying tech-icon tiles): if STATUS.md shows a newer "glass B final" than 6 Dec 04:40, re-sync from the demo before you finish.
3. Skills web = the LIGHT tone (soft mint panel, ink/sage lines, amber active hub, active lines deep amber #9e741e). Demo: extras.css block `/* SKILLS TONE */` + extras.js (`data-skills-tone`), tokens in design/shots/dark/TOKENS.md part 5, pictures + contrast table in design/shots/skills-tone/index.html. Demo: `?skills=b&skillsTone=light`.
Glass A, What I do A and the dark Skills window are NOT picked — do not ship them.

## 3. Current state of site/ (read carefully)
- Last commit: 9cb744b. Everything up to it is tested and approved.
- Uncommitted, UNCHECKED work left by four builders who were stopped mid-task:
  - G1 What I do B port (mostly staged): components/sections/Areas.tsx, lib/areaScenes.ts, lib/areas.client.ts (+ test), lib/areasArc.ts, lib/areasArc.client.ts, lib/areasArc.test.ts, styles/areasArc.css, styles/sections.css, lib/motion.ts, app.css (areas import), lib/areas.test.ts deleted. Nearly done.
  - G2 Glass port (unstaged/untracked): lib/glassLook.ts, lib/glass.ts, styles/loop.css, root.tsx (data-glass-look attribute), three/glassShared.client.ts, glassA.client.ts, glassB.client.ts, glassPalette.client.ts, three/dark.client.ts, avatar.client.ts (dive pose), glass.client.ts, stage.client.ts, mount.client.ts, lib/scene3d.test.ts. Both A and B written, never type-checked, tested, built or compared.
  - G3 Skills light tone (unstaged): styles/skills.css, styles/tokens.css (`--web-*` tokens), components/sections/Skills.tsx (comment only). Typecheck passed once; nothing else run.
  - G4 Speed work, phase 9a (unstaged, partial): most likely components/sections/Run.tsx, lib/run.client.ts (+ test), styles/run.css, verify/build-output.test.ts, maybe lib/mount.test.ts. It was unfinished and its preview showed the Pipeline background only on the first screen (a regression).
- Step 0, before any edit: back up ALL of it outside the repo: `mkdir -p ~/Desktop/Portfolio/wip-backup-2026-12-06/untracked && cd ~/Desktop/Portfolio/site && git diff > ../wip-backup-2026-12-06/unstaged.patch && git diff --cached > ../wip-backup-2026-12-06/staged.patch && git ls-files --others --exclude-standard -z | rsync -a --from0 --files-from=- ./ ../wip-backup-2026-12-06/untracked/` and check the three outputs are non-empty. Then read every diff and confirm which group each hunk belongs to (some files may hold two groups — e.g. run/mount changes might be glass, not speed). Set G4 aside: save its hunks to wip-backup-2026-12-06/g4-speed.patch and revert only those hunks; phase 9a is redone in step 6.

## 4. Jobs, models and efforts (run as subagents; write code in parallel, heavy commands one at a time)
| Job | Model / effort |
|---|---|
| J1 Finish + verify What I do B (G1) against the demo | Opus high |
| J2 Finish + verify glass B (G2): make B THE design, remove glass A, the old "current" look and the GLASS_LOOK switch once B passes; keep the room-corner coverage, context-loss fallback, dispose of every GPU object incl. InstancedMesh.dispose(); run length 720vh in lib/glass.ts and styles/loop.css; head-script glass flag logic unchanged | Opus high (xhigh only after two failed high fix rounds) |
| J3 Finish + verify Skills light tone (G3) | Sonnet medium |
| J4 Demo-vs-site pictures for J1–J3 (1440, 768, 390; glass at before / first crack / shatter / landing; What I do at 5 scroll points; Skills hub 1, hub 4 hover, 1100, 390 list; reduced motion) into design/shots/compare/picks/ with an index.html | Sonnet low |
| J5 Independent review of each piece by a FRESH agent (give it the code and the demo, not your conclusions): glass | Opus high |
| J5 review: What I do B | Opus medium |
| J5 review: Skills tone | Sonnet medium |
| J6 Fix rounds from the reviews (max two per piece) | same model/effort as the builder of that piece |
| J7 Redo phase 9a speed (after J1–J3 are committed), brief docs/briefs/PHASE-9a.md; the Pipeline loop must still run behind EVERY section (compare with the last commit at About, What I do, Skills); never change looks or motion | Opus high |
| J8 Docs: NOTES.md phase table + decisions, site READMEs if affected | Sonnet low |

## 5. Quality bar (every job, no exceptions)
- Side by side with the demo at the same scroll points: same look, numbers, timing, colours. Scroll drives everything both ways; only shake/flash/sparkle may use the clock.
- ~120 fps at 1440 on this Mac (measure before/after; within 2 fps of the last commit), no new long tasks.
- Phones (390), Medium tier, Still tier, reduced motion, no-JS, keyboard and screen readers all work as in the demo; AA contrast (text 4.5:1, UI 3:1).
- Strict CSP: no inline style attributes, no new inline scripts (scripts/csp.mjs hashes the head script at build). One canvas, one render loop (registerTick), dispose everything on route change.
- Words: never change approved wording; no new claims.

## 6. Order
Step 0 backup → J1, J2, J3 in parallel → J4 pictures → J5 reviews → J6 fixes → for each group separately: full CI once (`cd site && npm run ci`, run ALONE), CodeRabbit (`coderabbit review --agent --uncommitted`, fix real findings), then a local commit of only that group's files (`git add` exact files; for shared files stage only your hunks) → J7 speed (own check, CI, CodeRabbit, commit) → J8 docs.

## 7. Hard rules
- The Mac has 8 GB and another Claude session is running designers in design/demo right now. EVERY heavy command (build, vitest, typecheck, eslint on the whole app, preview, Playwright/browser) must take this shared lock, one at a time: `until mkdir /private/tmp/claude-501/s/913023209051/scratchpad/browser.lock 2>/dev/null; do sleep 20; done` before, `rmdir /private/tmp/claude-501/s/913023209051/scratchpad/browser.lock` right after. Close browsers and stop previews immediately. Check `sysctl vm.swapusage` before heavy steps.
- NEVER edit anything in design/ (demo, shots of other sessions); read only. Write pictures only into design/shots/compare/picks/.
- Tests use the database portfolio_test; only one CI at a time. Don't touch other databases.
- Git: commit locally on the branch that is checked out; never create a branch, never push, never deploy, never spend. No "Co-Authored-By Claude" or other AI attribution in commits.
- Preview ports for agents: 5185–5189. Ports 5190/5191 are the owner's.
- If something can't be made as good as the demo, stop and ask the owner — never ship a weaker version.

## 8. When done
Start the owner's preview from the final commit: build with `VITE_API_URL=http://localhost:5191`, serve apps/web on port 5190 (`npx vite preview --port 5190`), run the API on 5191 (`PORT=5191 WEB_ORIGIN=http://localhost:5190 MAIL_TRANSPORT=json MAIL_OUT_DIR=<a scratch folder> WORKER_IN_SERVER=true npx tsx --env-file=apps/api/.env src/server.ts` from apps/api; apply migrations to portfolio_dev first with `npx tsx --env-file=.env src/db/migrate-cli.ts`). Then tell the owner in short, plain words what was built, the commit ids, test counts, fps, and the pictures page; ask any question as multiple choice. Dark mode and the Experience redesign are NOT part of this task — they come in a later prompt after the owner approves their designs.
