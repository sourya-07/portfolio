# Phase 7c — Email worker: sweep, caps, tools (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12 and **section 5.2 steps 3, 7, 8 and 10**, plus "Emails" (acknowledgement off by default). Phases 7a and 7b built the API and the worker in `site/apps/api`. Read that code first. All paths under `/Users/souryagupta/Desktop/Portfolio/`. Work only inside `site/apps/api/`. Do not commit. Database rules as before (tests only on `portfolio_test`).

## Build

1. **Caps inside the claim** (step 3): replace 7b's always-true cap fragment with a condition that counts rows of the same kind with `sent_at > now() - interval '24 hours'` and requires it to be under the cap: `owner_notify` 50, `visitor_ack` 20 (configurable: `CAP_OWNER_24H`, `CAP_ACK_24H`). A row held by the cap is never claimed and never loses an attempt. While an `owner_notify` row is held by the cap, the status endpoint shows `delayed` (adjust the stage mapping if needed: a pending row with attempts 0 that is older than its `created_at + 20 s` is still `received` from the API's point of view; the web turns long `received` into the delayed text — keep the API honest and document it).
2. **Sweep** (step 7), run on every timer tick before draining: rows in `sending` with `locked_at < now() - interval '2 minutes'`: `owner_notify` → `pending` if attempts < 8 else `dead`; `visitor_ack` → `dead`. Pending `visitor_ack` rows → `cancelled` when `VISITOR_ACK` is false.
3. **Retention** (step 10): once a day (track the last run in a tiny `worker_state` table or by checking on each tick whether 24 h passed since the last run), delete `contact_messages` older than `RETENTION_MONTHS` (default 12); the outbox rows go with them by cascade.
4. **Tools** (step 8): `npm run outbox:list -w @portfolio/api` prints counts by status and kind and the ids of `dead` rows — **no names, emails or message text**. `npm run outbox:requeue -w @portfolio/api -- <id>` and `-- --all-dead` set rows back to `pending`, `attempts=0`, `next_attempt_at=now()`, clear `last_error_code` and the dead time. Both refuse to run without `DATABASE_URL` and print which database they are connected to (name only).
5. **Health** (step 8): `degraded` while sending is paused, the database is unreachable, or an `owner_notify` row died in the last 7 days. Otherwise `ok`. Still only `{ status }` in public.
6. A short `apps/api/README.md`: how to run migrations, the server, the worker, the one-process switch, the tools, where dev mail files go, and every environment variable.

## Tests (Vitest, single worker, real `portfolio_test`)

Prove each rule of steps 3, 7, 8 and 10:
- With 50 `owner_notify` rows sent in the last 24 h, a new pending one is not claimed and its attempts stay 0; a row sent 25 h ago does not count. Same for `visitor_ack` with 20. The two caps are independent.
- Sweep: a stuck `owner_notify` (locked 3 min ago, attempts 2) → `pending`; with attempts 8 → `dead`; a stuck `visitor_ack` → `dead`; a row locked 1 min ago is untouched; pending acks are cancelled when the switch is off.
- Retention deletes a 13-month-old message and its outbox rows, keeps an 11-month-old one, and runs at most once per 24 h.
- `outbox:list` output contains no `@` character and no message text (seed rows with recognisable text and assert); `outbox:requeue <id>` and `--all-dead` reset the fields.
- Health states: ok; paused → degraded; DB down → degraded; recent dead → degraded; dead 8 days ago → ok.
- End to end in one test: `POST /api/contact` → worker drains → **exactly one mail file** appears in a temp `MAIL_OUT_DIR` → status endpoint returns `sent`.

## Rules

One heavy command at a time; no process left running; no commit; exact pins; no outside request; never print secrets.

## Report back (short)

Test list and pass count; `npm run ci` tail; the `outbox:list` output on a seeded test DB (to show it has no personal data); anything you could not prove.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`, which breaks the web build. After installing, check that `git diff package-lock.json` only adds entries; if binding entries were removed, restore them from `git show HEAD:package-lock.json`. Then run the root `npm run ci`.

## Added after the phase 7b check

- `owner_notify` dies on the 9th failed attempt (all 8 waits used, about two days): the sweep's "attempts remain" check must use the worker's `OWNER_MAX_ATTEMPTS` constant (9), not 8. Use the constant everywhere; update the test numbers ("attempts 8 → dead" becomes "attempts 9 → dead").
- A row the sweep takes back can still carry an old `config:` error code, which keeps health at degraded (7b added: a pending row with `last_error_code` starting `config:` means degraded). The sweep must overwrite `last_error_code` (e.g. `sweep:stuck`).
- requeue clears `dead_at` together with the status (the check constraint requires it) and clears `last_error_code`.
