# Phase 7b — Email worker: claim, send, retry (builder: Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12 and **section 5.2 "How a message flows" steps 1, 2, 4, 5, 6, 9 and "Emails" and "Mail in development and tests"**. Phase 7a built `site/apps/api` (config, migrations, the four endpoints, tests against `portfolio_test`). Read that code first. All paths under `/Users/souryagupta/Desktop/Portfolio/`. Work only inside `site/apps/api/` (and `site/.env.example`). Do not commit. Same database rules as 7a: only the URLs in `apps/api/.env`; tests abort unless the database is `portfolio_test`.

## Build

1. `src/mail/transport.ts`: build the Nodemailer 10 transport from config. `MAIL_TRANSPORT=json` → `jsonTransport: true`, and each sent message is also written as a file to `MAIL_OUT_DIR/<timestamp>-<outboxId>.json` (so a person can check it; nothing leaves the machine). `MAIL_TRANSPORT=smtp` → SMTP with host/port/secure/user/pass from config (add to config and `.env.example` as optional unless smtp is chosen) and connection, greeting and socket timeouts ≤ 30 s (**look up the exact option names in the Nodemailer 10 docs**). A test-only transport that can be told to fail in each way below.
2. `src/mail/messages.ts`: `owner_notify` — to `OWNER_EMAIL`, from `MAIL_FROM`, plain text, subject a fixed string like "New message from your portfolio" (no user text in any header), `replyTo` the visitor's validated address, body with name, email, company and message. `visitor_ack` — to the visitor, short fixed text "Thanks, I got your message and will reply soon. — Sourya", **none of the visitor's text echoed**.
3. `src/worker/claim.ts`: the claim exactly as step 2: one short transaction: `pg_advisory_xact_lock(<constant>)`, then `UPDATE email_outbox SET status='sending', locked_at=now(), attempts=attempts+1 WHERE id = (SELECT id FROM email_outbox WHERE status='pending' AND next_attempt_at <= now() AND <kind under its cap> ORDER BY (kind='owner_notify') DESC, created_at LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`. The cap condition is a placeholder in this phase that is always true; **7c fills it in** — write it as a clearly separated SQL fragment so 7c only changes that.
4. `src/worker/send.ts`: load the message row, build the mail, send, then finish with the conditional update of step 5 (`... WHERE id=$1 AND status='sending' AND locked_at=$2`); if 0 rows, log "row was taken back" and do nothing.
5. **Failure classes** (step 6) in `src/worker/errors.ts`: classify Nodemailer errors by `code`/`responseCode`/`command`:
   - *Auth/config* (`EAUTH`, `EENVELOPE` from our own config, DNS not found for the host, `ECONFIG`…): put the row back to `pending` **without using up the attempt** (`attempts = attempts - 1`), set the module-level "sending paused" flag (the hook 7a left for health), log loudly, and retry sending every 5 minutes; the first success clears the flag.
   - *Temporary* (network errors, timeouts, 4xx SMTP responses): `owner_notify` → back to `pending` with `next_attempt_at = now() + backoff[attempts-1]` where backoff = 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h; after the 8th failure → `dead`. `visitor_ack` → retried (at most 3 attempts) **only if the failure clearly happened before the server accepted the message body** (connection, greeting, auth stage — use the error's `command` field: anything before `DATA` / message transmission); a failure or timeout during or after `DATA` → `dead`, never resent.
   - *Permanent* (5xx SMTP rejection of the recipient or message) → `dead`.
   - Store only an error class/code in `last_error_code` — never an address or message text. Set the `dead` timestamp the way 7a chose.
6. `src/worker/loop.ts` + `src/worker.ts` entry: a **direct** `pg.Client` (not the pool) that runs `LISTEN email_outbox`; on a notification or every 30 s timer tick, drain: claim → send → repeat until nothing is claimable. Only one drain runs at a time inside the process. On `SIGTERM`/`SIGINT`: stop claiming, finish the current send, close connections, exit 0. If the LISTEN connection drops, reconnect with a backoff and keep the timer running. Config switch `WORKER_IN_SERVER=true` starts the same loop inside `server.ts` (for one-process hosts).
7. Scripts: `worker` (tsx src/worker.ts in dev), `start:worker` (node dist/worker.js).

## Tests (Vitest, single worker, real `portfolio_test`, test transport)

Prove, each with its own test:
- One message → exactly one `owner_notify` mail and the row ends `sent` with `sent_at` and `provider_message_id`.
- Two worker loops draining at once (two claim calls in parallel on separate connections) never send the same row twice.
- Temporary failure on `owner_notify` → `pending`, `attempts=1`, `next_attempt_at` ≈ now + 1 min; then success → `sent`. The 8th temporary failure → `dead`.
- Auth failure → row back to `pending` with attempts unchanged, paused flag set, health returns `degraded`; next success clears it.
- `visitor_ack`: failure before DATA → retried up to 3 attempts; failure during DATA → `dead` immediately.
- Permanent rejection → `dead`.
- Conditional finish: if `locked_at` was changed underneath (simulate the sweep), the finish updates nothing.
- The mail's headers contain no visitor text except `Reply-To`; header injection attempt in `name` (e.g. `"x\r\nBcc: a@b.c"`) cannot add a header (the schema should already reject control characters in `name` — if 7a's schema doesn't, add that rule in `packages/shared` and a test).
- SIGTERM during a send waits for it to finish (use a slow test transport).
- LISTEN: inserting via `POST /api/contact` wakes the worker without waiting for the 30 s timer.

## Rules

One heavy command at a time; no process left running (kill test workers); no commit; exact pins; read the Nodemailer 10 docs (error fields, timeouts, jsonTransport) and node-postgres docs (LISTEN/NOTIFY with `Client`) instead of memory. No real mail is sent; no outside request.

## Report back (short)

How each failure class is detected (which fields); test list with pass count; `npm run ci` tail; anything you could not prove.

## Lockfile warning

`npm install` on this Mac tends to prune the optional `@rolldown/binding-*` entries from `site/package-lock.json`, which breaks the web build. After installing, check that `git diff package-lock.json` only adds entries; if binding entries were removed, restore them from `git show HEAD:package-lock.json`. Then run the root `npm run ci`.

## Added after the phase 7a check

- Migration 002 added `email_outbox.dead_at` with a check constraint `(status = 'dead') = (dead_at is not null)`. **Every move to `dead` must set `dead_at = now()`**, and requeue (7c) must clear it; the constraint makes a missed spot fail loudly. Health reads `dead_at`.
- A name containing CR/LF passes the schema: it must never reach a mail header. Only the validated email goes into `Reply-To`; the name goes only into the body. Test with `\r\n` and `%0d%0a` in name and message.
- The api starts with `node --conditions=compiled dist/server.js` (shared is compiled); give the worker the same: `node --conditions=compiled dist/worker.js`.
