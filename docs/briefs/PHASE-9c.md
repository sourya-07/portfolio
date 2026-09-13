# Phase 9c — Security check (checker: Fable, high; fixes by Opus, high)

Read first: `PLAN.md` Part 2 rules 0.1–0.12 (0.4 database safety, 0.7 privacy), **section 5.2** (trap rules, status token, rate limits, headers, redaction, "Emails"), section 8 "Security pass". All under `/Users/souryagupta/Desktop/Portfolio/`. Phases 4–9b are committed in `site/`.

## The check (Fable runs it; read-only on the code, may run the API locally on `portfolio_test` only)

Run the API with `DATABASE_URL` set to the `TEST_DATABASE_URL` from `site/apps/api/.env` (never print it), `MAIL_TRANSPORT=json`, a temp `MAIL_OUT_DIR`, on port 5181, and probe it with a one-off script under `design/shots/tools/security-9c.mjs`:

1. **Dependencies**: `npm audit --omit=dev` and `npm audit` in `site/`; list every advisory with its path and whether it is reachable at runtime.
2. **Headers**: the API's response headers (helmet defaults, CORS only for `WEB_ORIGIN`, `Access-Control-Allow-Headers` exactly `Content-Type, X-Status-Token`, no `X-Powered-By`, `Cache-Control: no-store` on status); the web build's recommended headers for the static host (CSP with no inline script except the flags script by hash, `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`), written as a ready-to-use list for Phase 10.
3. **Mail header injection**: names and emails with `\r\n`, `%0d%0a`, `Bcc:`, very long values, Unicode line separators → the mail files in `MAIL_OUT_DIR` must show user text only in the body and the validated `Reply-To`; no extra header.
4. **Rate-limit bypass**: `X-Forwarded-For` spoofing with `TRUST_PROXY=false` must not give a new bucket; the status endpoint's own limit (120/min) holds.
5. **Oversized bodies**: 10 KB + 1 byte → `413`; deeply nested JSON; wrong content type; malformed JSON → a short JSON error, no stack, no internals.
6. **Status-token guessing**: wrong token, expired token (move `status_token_expires_at` in `portfolio_test`), unknown id, non-UUID id → all the same `404` body and similar timing (constant-time compare); the token never appears in logs (grep the pino output) or in any URL.
7. **Trap and ticket**: forged ticket, ticket from the future, ticket older than 2 h, ticket younger than 3 s, trap field filled → normal-looking `202`, nothing stored, no mail file.
8. **Privacy**: logs contain no name, email, message or company (seed recognisable values and grep); `ip_hmac` is an HMAC, not a plain hash; `outbox:list` prints no personal data.
9. **Secrets scan** of `site/` (tracked files and git history): `.env` never committed, no keys or passwords in code, tests or fixtures; `.env.example` holds placeholders only.
10. **Web**: no `innerHTML`/`dangerouslySetInnerHTML` with user text (tracker lines, mailto builder); external links have `rel="noopener noreferrer"`; the `mailto:` link is built with encoding; the debug probe is absent from the default build.

Write the findings to `design/shots/compare/9c/security.md`: each with severity (high, medium, low), evidence (the request and response, or the file:line), and a concrete fix.

## Fixes (Opus, high, one run)

An Opus builder fixes every high and medium finding, adds a test for each, runs `npm run ci`, and reports. Low findings are fixed when cheap, else listed for the owner. Same rules: no commit by the builder; database only `portfolio_test` for tests; never print secrets.

## Report back (short)

Findings table; what was fixed; what is listed for the owner.
