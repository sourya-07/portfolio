# Phase 6d — The run: laptop zoom, float and lines, tunnel (builder: Opus, high)

Covers PLAN rows 6d-1, 6d-2 and 6d-3 in one run, because phase 4c already ported the demo's whole dark scene (`buildDark`); what remains is the page side of `tick()`. Work through it in the three parts below and **check each part with pictures before starting the next** (the checker reviews them as three pieces). Read first: `PLAN.md` Part 2 rules 0.1–0.12, section 1.1 rows M12–M15, sections 2.3 row 6, 2.7, 7. Reference: `design/demo/src/app.js` `tick()` lines 266–302 and the `.run`, `.stage`, `.laptop*`, `.run-lines`, `.run-gate` rules (already in `site/apps/web/app/styles/run.css`), `design/demo/src/scene.js` `buildDark`. All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first (`three/dark.client.ts`, `three/stage.client.ts`, `lib/loop.client.ts`, `components/sections/Run.tsx`). Work only inside `site/`. Do not commit.

## Part 1 — Laptop zoom, light page to dark world (M12)

Port exactly: `p = clamp01(-runTop / (runHeight - H))`; `z = smooth(0, 0.1, p)`; base rect from `.laptop-wrap`; `B = 12`; `S = max(W/(bw-2B), H/(bh-2B)) * 1.05`; `sc = S^z`; centre moves from the laptop centre to the screen centre; `.laptop` transform `translate(...) rotate(lerp(-6, 0, z)deg) scale(sc)`; `.laptop` hidden at `p >= 0.1`; `#runIntro` opacity `1 - smooth(0, 0.05, p)` and hidden at `p >= 0.06`. The dark scene is drawn into `darkRect = { x: cx - sw/2, y: cy - sh/2, w: sw, h: sh }` (the scaled screen) once the run section has entered, with `fx = min(1, W/sw)`, `fy = min(1, H/sh)`, and `c = clamp01(1 - contactTop / H)`. `body.dark-top` rule: `(p >= 0.1 && runTop <= 70) || contactTop <= 70` (replace the interim rule). **The 3D inside the screen must never jump during the zoom.**

## Part 2 — Float, halo and the three lines (M13, M14)

Already in the dark scene: desk → float poses, halo opacity, camera path. Page side: `#runLines` opacity `smooth(0.3, 0.36, p) * (1 - smooth(0.53, 0.58, p))`, `scale(1 + s*s*10)` and `word-spacing: s*1.4em` with `s = smooth(0.42, 0.58, p)`. Text never sits on the avatar's face (check at 1440 and 390). Reduced motion: the run is one held pose and the lines are shown statically (CSS `html.rm` rules exist); `p` follows the demo's reduced rule (`contactTop < 0.6H ? 1 : 0.37`).

## Part 3 — Tunnel and gate labels (M15)

Already in the dark scene: gates and blocks as instanced meshes, three colour phases, avatar tumbling, arrival and wave. Page side: `#runGate` shows `Gate: <b>WORD</b>` with `GATE_WORDS` (from `@portfolio/content`) for `u = (p - 0.6) / 0.31`, `gi = floor(u*4)` while `0 <= u < 1`, hidden otherwise; update only when `gi` changes; set text with DOM nodes, not `innerHTML`. Medium tier: 26 gates and 150 blocks (already by tier); measure fps. Optional per PLAN 5.1: `postprocessing` bloom only on High in the tunnel — **only if** it keeps 60 fps on High and stays within the 3D bundle budget (350 KB gz); otherwise skip and say so. The demo has no bloom, so skipping is not a downgrade.

## Checks you run (per part, pictures before moving on)

- `npm run ci` green; unit tests for the pure maths (laptop scale and centre at z = 0, 0.5, 1; lines opacity/scale; gate index).
- Pictures (`design/shots/compare/6d/`), demo vs site at 1440 and 390, `?noload=1&tier=high`: positions given as fractions of the run section's scroll range (`y = runTop + p * (runHeight - H)` computed in each page): Part 1 p = 0, 0.03, 0.06, 0.1; Part 2 p = 0.2, 0.33, 0.5, 0.56; Part 3 p = 0.62, 0.72, 0.82, 0.92, 0.99; and contact entering (c = 0.5). Name files `<width>-p<value>.png`. Also Medium tier at 390 for p = 0.72.
- fps over 5 s of steady wheel scrolling through the tunnel at 1440 High and 390 Medium, site vs demo; draw calls in the tunnel (≤ 150).
- Reduced motion: two pictures (run held pose, contact).
- Stop servers and browsers.

## Rules

One heavy command at a time; no commit; keep every number from the demo.

## Report back (short)

Per part: what was built and the differences you see in its pictures; fps and draw-call numbers; bloom decision; path of `design/shots/compare/6d/index.html`.
