# PHASE 6k — demo: dark mode (design job)

**Who:** Fable, xhigh (K1a, K1b); Fable high for K1c. Check: Fable high (K2). Pictures: Sonnet low (K2p).
**Where:** `design/demo/src/` only, rebuilt with `node build.mjs` from `design/demo/`. No file under `site/`.
**Read first:** `PLAN.md` rules 0.1–0.12, `NOTES.md`, then `docs/plans/DARK-MODE.md` (sections K.2 to K.9 are the spec; this brief only adds the demo-specific parts).

## Goal

A dark version of the approved Mint look inside the demo, one-press switchable, following the device on first visit, so the owner can try it and pick. Light Mint must not change by a pixel, except what the owner approved: the toggle and the thin dark outer line on the focus ring (question 5).

## Build

**K1a — page (1–1.5 h)**
1. Theme attribute: `data-theme="light|dark"` on `<html>`, set in `boot.js` before paint with the rule in K.2. Keep `data-look="mint"`; the old `?look=night` stays as it is for comparison and is not the dark mode.
2. Dark tokens: start from the table in K.6, tune by eye and by number. Add the new tokens (`--glow`, `--paper`, `--bezel`, `--cur`, `--cur-halo`, `--err`, `--err-text`, `--focus-edge`) and replace the raw colours they stand for.
3. Every row of K.7, including hover, focus, press, form errors, the three tracker outcomes (`?result=`), menu, project pages, loader wipe, cursor, counter and like, rail, Daylight → Moonlight.
4. The sun/moon toggle in `.top-actions` (K.7 "Toggle"): one press flips light and dark. No card, no Auto.
5. Demo controls: "Dark accent: Amber / Mint glow" and "Device: light / dark" (pretend value). URL: `?theme=light|dark`, `?nightAccent=amber|glow`. No hour slider.
6. Device rule and fade as in K.2 and K.5 (600 ms soft fade on a press, reduced motion instant, device-driven flips wait during wipe / fly / glass break). No clock, no timers.
7. Storage as in K.3 (key `theme`, written only after a press).

**K1b — 3D (1.5–2 h)**
1. `stage.applyPalette()` in place; no `stage.rebuild()` on a flip (K.8 rules: no new lights, passes or draw calls).
2. Each row of the K.8 table: hero window night rig, avatar albedo lift, companion, Pipeline loop, tunnel and tech tiles, glass room with the flash cap, contact scene.
3. Prove the fade over the live canvas (K.5 "To prove"). If the snapshot is blank, build the fallback and say so.

**K1c — after the owner's A/B pick (40 min):** dark values for the winning glass room and "What I do" (`?glassLook=`, `?areasLook=`). If the pick already exists when K1b starts, fold this into K1b. Use tokens only (K.9).

## Report back with

- The final dark token table with **measured** ratios for every pair in the K.6 method (token pairs, and worst-pixel for text over 3D), and a list of any light pair under its bar.
- fps and draw calls, light vs dark, at 1440: hero, loop, run p 0.9–0.99, contact (headed Chrome, under `scratchpad/browser.lock`).
- Pictures, light and dark, at 1440 / 768 / 390 for every section, and the states listed in K.12, in `design/shots/compare/6k-demo/`.
- What you changed from the starting values and why; anything the site builders must know.

## Done when

No page or console errors, no outside requests, no horizontal overflow in both themes at 1440 and 390; all required pairs pass; dark fps within 2 of light; light Mint pictures equal to before; the K2 checker agrees. Then **Stop B**: the owner tries it and picks.

## Do not

Change light Mint without the owner's yes; add bloom, lights or passes; run two heavy commands at once; use max effort; touch `site/`.
