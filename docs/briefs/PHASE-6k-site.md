# PHASE 6k — site: dark mode (build)

**Starts only after Stop B** (the owner has approved the dark demo). The orchestrator first amends this brief with his Stop B pick (the dark accent). Questions 1–5 are already answered (6 Dec): device rule on first visit, no clock, one-press toggle, no new words, dark focus edge in light.
**Read first:** `PLAN.md` rules 0.1–0.12, `NOTES.md`, `docs/plans/DARK-MODE.md` (the spec), the approved demo source in `design/demo/src/` (port its numbers and colours; keep the behaviour).
**Rules that bite:** every heavy command (build, vitest, typecheck, preview, Playwright) under `scratchpad/browser.lock`; verify the test baseline before you start; builders never commit; no push; no branch; no inline styles (CSP rule F10); fix rounds run only the affected tests.

## Jobs

| # | Who | Files (mainly) | Spec |
| --- | --- | --- | --- |
| K3 Theme brain | Opus high, 1.5–2 h | `app/lib/theme.ts`, `theme.client.ts`, `app/root.tsx` (`FLAGS_SCRIPT`, `theme-color` meta), `app/components/ThemeToggle.tsx`, `Header.tsx`, `app/styles/header.css` | K.2, K.3, K.4, K.5, K.7 "Toggle", K.10 |
| K4 Token sweep | Sonnet medium, 1.5–2 h | `app/styles/tokens.css` and the other `app/styles/*.css`, `ProjectArt.tsx`, `site/content/src/interactions.ts` | K.6 (the demo's final table), K.7, K.4 items 4–5 |
| K5 3D night | Opus high, 2.5–3 h | `app/three/*.client.ts` (`materials`, `lights`, `stage`, `hero`, `pipeline`, `dark`, `glass`, `companion`, `avatar`, `tokens`, `tiles`, `tech`, `mail`), `app/lib/stillPictures.ts` | K.8, K.4 item 6 |
| K6 Tests | Sonnet medium, 1–1.25 h | `app/lib/theme.test.ts`, a head-script parity test, `verify/` (tokens, contrast, raw-colour guard), e2e theme spec | K.11 |
| K7 Pictures | Sonnet low, 30–45 min | `design/shots/tools/` → `design/shots/compare/6k/` | K.12 |
| K10 Docs | Sonnet medium, 30 min | see K.14 | K.14 |

Order: K3 and K4 side by side (different files; the contract between them is `html[data-theme="dark"]`, `data-theme-choice`, and the token names in K.6). Then K5 and K6 side by side. Then K7. Checks K8 (Fable high) and K8m (Fable medium), fix rounds K9, final verdict K11 (Fable xhigh).

## Fixed points

- `decideTheme` exactly as in K.2 (device rule, no clock). The head script must give the same answer; the parity test proves it.
- One `localStorage` key, `theme`, written only after a toggle press; every access in `try/catch`.
- One head script (extend `FLAGS_SCRIPT`); `scripts/csp.mjs` regenerates the hashes at build. Do not hand-edit hashes or add `unsafe-inline`.
- `suppressHydrationWarning` on the `theme-color` meta; the toggle's look comes from CSS on the `<html>` `data-theme` attribute; React state through `useSyncExternalStore` with server snapshot `"light"`.
- A theme flip never rebuilds the 3D stage: `applyPalette()` in place, one frame. No new lights, passes or draw calls.
- Raw colours live only in `tokens.css` (and the small allowlist in the guard test). This is what keeps the `GLASS_LOOK` / `AREAS_LOOK` winner dark-ready (K.9).
- Share images, PNG favicon, apple-touch icon and the manifest stay as they are (K.10).

## Done when

- Unit, parity, token, contrast and e2e tests of K.11 are green; full CI and e2e run once by the orchestrator before the commit; CodeRabbit run on the staged change.
- Dark fps within 2 of light at 1440 in the hero, loop, run and contact; draw calls equal; no frame over 20 ms during a flip. Report the measured numbers.
- No flash: `data-theme` takes exactly one value on load in all four start cases; no hydration warning; no CSP violation.
- Pictures (K.12): no pair "worse"; light equal to today's light apart from the approved additions (the toggle and the focus outer line).
- Docs of K.14 updated. Then **Stop C**: the owner looks at both themes on his Mac and phone.

## Report back with

Files changed, test counts, the measured numbers above, the picture index path, anything that differs from the demo and why, and anything left open.
