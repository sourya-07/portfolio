# Phase 7d — Unique visitor count and the like button: the API side (builder: Opus, high)

Owner, 5 Dec: show a **unique view count** and a **like button** in the hero's bottom line ("1,284 visitors" and a heart pill "♥ 312"). Decisions: **no cookies** — a visitor is the same scrambled IP (`ip_hmac`, the HMAC the contact form already uses with `IP_HMAC_SECRET`); **one like per visitor, pressing again removes it**. The web side and the look come later from the demo (designer); this phase is the API and its tests only. Read `PLAN.md` section 5 (API, security, privacy), `apps/api/README.md`, and the current API code (`src/app.ts`, `src/security.ts`, `src/config.ts`, migrations) in `/Users/souryagupta/Desktop/Portfolio/site`. Work only in `site/apps/api`, `site/packages/shared` (types/limits only) and docs. Do not commit.

## Build

1. **Migration 005** (new file; never edit applied ones): `site_visitors (ip_hmac text primary key, first_seen timestamptz not null default now())` and `site_likes (ip_hmac text primary key, liked_at timestamptz not null default now())`; plus a tiny counter cache only if needed for speed (prefer plain `count(*)` with the primary-key index — it is a small site; measure).
2. **`POST /api/visit`** — counts the caller once ever: `insert … on conflict do nothing`. Returns `204`. Bot filter: refuse to count (still `204`) when the User-Agent looks like a bot/crawler/headless (`bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python-requests` etc., case-insensitive) or is missing. The User-Agent is read, never stored or logged.
3. **`GET /api/stats`** — `{ visitors: number, likes: number, liked: boolean }` (`liked` = this caller's ip_hmac has a like). `Cache-Control: no-store` (it carries per-caller `liked`). 
4. **`PUT /api/like`** → like (idempotent), **`DELETE /api/like`** → unlike (idempotent); both return the new `{ likes, liked }`. Only callers already in `site_visitors` may like (a like without a visit → `409`), so a script cannot like without first looking like a page view.
5. **Abuse limits**: its own rate limiter for these routes (separate from the contact limiter): e.g. visit 30/hour, like/unlike 30/hour per IP, stats 120/hour; env-configurable like the contact one; `429` JSON on excess. Body: none accepted (reject bodies over a few bytes). CORS: same single `WEB_ORIGIN`, methods GET/POST/PUT/DELETE as needed, no credentials.
6. **Privacy**: `ip_hmac` is the only per-visitor value stored; retention follows `RETENTION_MONTHS` for `site_likes`? — No: visitors and likes are kept as counts forever but the `ip_hmac` rows older than `RETENTION_MONTHS` are **folded**: add `folded_visitors` / `folded_likes` integers in a one-row table (or `worker_state`) and, in the daily retention sweep, delete old rows and add their number to the folded counts in the same transaction, so totals never drop. A folded visitor coming back counts again (acceptable; note it in the README). Likes whose rows are folded can no longer be undone by that visitor (note it).
7. **Docs**: README section with the routes, the bot filter, limits, the folding rule, and the exact privacy sentence the web must show near the counter: "Visits and likes are counted with a scrambled IP address. No cookies." (owner's wording style; the owner will see it in the demo).

## Checks you run

- Tests (`npm test -w @portfolio/api`, on `portfolio_test` only — you are the only job using it during your run; if a test run fails with row-count chaos, wait and rerun rather than changing tests): visit counted once; bot UA not counted; stats counts and `liked`; like/unlike idempotent; like without visit → 409; rate limits → 429; no-store header; CORS preflight for PUT/DELETE; folding keeps totals and is one transaction; the User-Agent never reaches the database or the logs (spy the logger).
- `npm run typecheck`, `npm run lint`, shared build. Do NOT run the root CI (the orchestrator does) and do not open browsers.
- Never print `.env`. Keep `package-lock.json` add-only.

## Report back (short)

Routes and status codes, the bot filter, the folding rule, test count, files changed.
