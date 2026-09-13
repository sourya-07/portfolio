# Phase 8 — Contact form, live tracker and the sent message as a 3D token (builder: Opus, high)

Runs after 6e (the contact scene and its `cheer()` hook) and 7a–7c (the API and the email worker). Read first: `PLAN.md` Part 2 rules 0.1–0.12, section 2.2 (Contact), section 2.3 row 7, **section 5.2 "What the tracker shows" and the client rules under it** (that is the spec), section 8. Reference: `design/demo/src/app.js` lines 158–190 (form check, `setStage`, the three outcomes, "Send another") and the `.form-card`, `.field`, `.tracker*` rules (already in `site/apps/web/app/styles/`). All under `/Users/souryagupta/Desktop/Portfolio/`. Read the current site code first: `components/sections/Contact.tsx`, `content/src/contact.ts`, `packages/shared` (schema, limits, stage union), `apps/api/README.md`, `three/stage.client.ts` (`cheer()`), `three/dark.client.ts` (drifting contact tokens), `three/tokens.client.ts` (token kinds; the mail token). Work inside `site/apps/web/`, `site/content/` and, only if a test hook is needed, `site/apps/api/` (say so). Do not commit.

## Build

1. **Form, as the demo**: same fields, labels, error texts and focus order. Validation uses the limits exported by `packages/shared` (name 1–80, email ≤ 254 and valid, message 10–2,000, company ≤ 120 if the form has it), checked on submit like the demo (red border, error line, focus the first bad field) and also cleared as the visitor fixes a field. The hidden trap field from the shared schema: out of the tab order, `aria-hidden`, `autocomplete="off"`, visually hidden (not `display:none` — some bots skip those). Inputs 17 px (no zoom on phones), touch targets ≥ 44 px.
2. **Ticket**: on the form's first `focusin`, `GET {API}/api/contact/ticket` and keep it with the time it was fetched. Fetch a new one when it is older than 90 minutes, or if the fetch failed, before submitting. Hold the submit (button shows it is sending) until the ticket is at least 3 s old, so a fast real visitor is never treated as a bot. A `400` on `ticket` (the API's answer for a ticket older than 2 h) → fetch a new ticket and resend once, silently. The API address comes from `import.meta.env.VITE_API_URL` (dev default `http://localhost:5181`; add `VITE_API_URL` to `site/.env.example`).
3. **Send**: `POST {API}/api/contact` with JSON, an 8 s timeout (`AbortController`). Results:
   - `202 { id, token }` → tracker (item 4). Keep the token in memory only (never in the URL, storage or logs).
   - `400 { errors }` → show each field error on its field, focus the first; no tracker.
   - `429`, any other status, a network error or the 8 s timeout → the form stays filled and shows a short line: "I couldn't send this right now." with a `mailto:` link "Email it to me instead" whose subject and body are filled in (`Message from <name>` and the name, email, company and message; `encodeURIComponent`; cut the body so the whole link stays under 1,800 characters). No error shows internals.
4. **Live tracker** (spec: section 5.2): poll `GET {API}/api/contact/:id/status` with the `X-Status-Token` header once a second, for at most 30 s, then stop.
   - A small stage queue shows stages **in order, each for at least 700 ms**, and **never a stage the server did not report**. Received is shown at once on the 202 (the 202 itself proves `received`). Sending is shown if a poll returned it, or if a poll returned `sent` (a sent mail was claimed by the worker first, so Sending really happened; this is how the plan's "a send that takes one second still plays Received, Sending, Sent" stays true). `delayed` and `saved` do not imply Sending (a capped row is never claimed). Write this rule as a pure function with unit tests.
   - Visuals exactly as the demo's `setStage(0|1|2)`: fill `scaleX(0.02 | 0.5 | 1)`, the DOM token at 0 / 50 / 100 % rotating 0 / 180 / 360°, steps lit up to the current one, titles and lines from `content/src/contact.ts` (add any missing line there, words as the demo and section 5.2).
   - `sent` → title "Sent.", line "Thank you, <name>. I will reply to <email>." built with text nodes (never `innerHTML`), DOM token turns accent, and the stage's `cheer()` runs.
   - `delayed`, or `received` for more than 20 s, or `sending` for more than 30 s → "Your message is saved." / "Saved. It will be sent shortly."
   - `saved` → "Your message is saved." / "Your message is saved, but my mailbox is not answering. Please email me directly" with the `mailto:` link (same builder as item 3).
   - A `404` on the first status poll (the id is unknown: should not happen for a real send) → show the `mailto:` line so nothing is lost.
   - Poll errors: keep showing the last good stage; after the 30 s cap with no `sent`, show the delayed text (honest: the message is stored).
   - "Send another" (as the demo's `#againBtn`): back to an empty form, focus the name field, tracker reset, any running poll stopped.
   - The tracker region is `aria-live="polite"`; announce only stage changes, not every poll. Focus moves to the tracker title (tabIndex −1) when it appears.
5. **The sent message as a 3D token (our version; the demo does not have it, the plan requires it)**. Only when the 3D stage is running (not Still, not reduced motion, not the no-WebGL path); otherwise the DOM tracker alone is the complete experience.
   - On `202`, a mail token (the existing mail/envelope token kind and materials) appears in the dark scene **in open space beside the form card** (wide: in the gap between the avatar's rest spot and the card; narrow: just above the card), growing from scale 0 with the hero hand-off's easeOutBack over 0.5 s. Work out the spot from the card's screen rect projected into the contact scene each frame, so resize and scroll keep it in place.
   - `received`: it hovers with a slow bob. `sending`: it travels along a short arc toward the avatar while turning (duration = the time the Sending stage is shown, at least 700 ms). `sent`: it lands at the avatar, the avatar's `cheer()` plays, the token gets a brief accent glow and then joins the drifting contact tokens (it stays in the drift set until the visitor leaves the page or presses "Send another"). `delayed`/`saved`: it settles back beside the card and dims slightly; no cheer.
   - It must never pass over the heading, the links, the form fields or the tracker text: those are DOM above the canvas, but check the token's projected rect against them at 1440, 768, 390, 1280×720 and 375×667 and keep the path in open space.
   - Keep the scene's numbers and look: same token size as the drifting ones, same light, the two easing curves. No new heavy assets.
6. No layout shift when the form switches to the tracker (keep the card's height, as the demo does, or animate it smoothly).

## Checks you run

- `npm run ci` green. Unit tests: the stage queue (ordering, 700 ms minimum, never inventing a stage, 20 s / 30 s delayed rules, 30 s cap), the `mailto:` builder (encoding, length cap), the 8 s timeout path, the field-error mapping.
- **End to end** (Playwright, headed Chrome, one-off script under `design/shots/tools/`), against the real API with the worker in-process (`WORKER_IN_SERVER=true`, `MAIL_TRANSPORT=json`, a temp `MAIL_OUT_DIR`), **on `portfolio_test` only** (`DATABASE_URL` set from `TEST_DATABASE_URL` for that process; never `portfolio_dev` for tests), the rate limit relaxed by its env var. Cases:
  1. Sent: fill, wait past the 3 s ticket age, submit → Received, then Sending if reported, then Sent, each visible ≥ 700 ms; exactly one mail file in `MAIL_OUT_DIR`; `cheer()` called (expose a read-only counter in dev builds only, or spy).
  2. Field errors: an empty name and a 5-character message → both fields red, focus on name, no request sent.
  3. API stopped: submit → within 8 s the mailto line appears; the link's body holds the message.
  4. Delayed: worker off (`WORKER_IN_SERVER=false`) → after 20 s the delayed text; no Sent.
  5. Saved: set the outbox row to `dead` in `portfolio_test` → the saved text and the mailto link.
  6. Trap: fill the trap field via script → the visitor still sees a normal tracker (the API returns a normal 202), and no mail file appears. (The tracker then shows the honest outcome its polls report — the fake id returns 404 → keep Received, then the delayed text at the cap. Note what is shown.)
  7. 429: lower the limit to 1, send twice → the second shows the mailto line.
  8. Phone (390×844, touch): fill and send with taps; nothing overflows; the keyboard-safe layout keeps the send button reachable.
- Pictures (`design/shots/compare/8/`), demo vs site at 1440, 768, 390: the empty form, the form with errors, the tracker on each outcome (sent, delayed, saved; the demo switches outcome with its controls state `result`). Site only: three frames of the 3D token (on 202, mid-Sending, at Sent with the cheer) at 1440 and 390, and the mailto line.
- Stop the API, the worker, servers and browsers. Leave `portfolio_test` truncated.

## Rules

One heavy command at a time; no commit; no outside request (mail goes to files); never print secrets or the status token; keep the demo's numbers and words.

## Report back (short)

What was built; how the stage queue decides what to show; e2e results per case; differences seen in the pictures; the 3D token path at each size; path of `design/shots/compare/8/index.html`.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`, which breaks the web build. After installing, check that `git diff package-lock.json` only adds entries; if binding entries were removed, restore them from `git show HEAD:package-lock.json`. Then run the root `npm run ci`.
