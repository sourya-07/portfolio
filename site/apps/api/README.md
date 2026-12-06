# @portfolio/api

The contact API (Express 5), the visitor count and like button, and the email sender, sharing one
Postgres database. A message is saved
with its outbox row in one transaction; the mail is sent from that row (the outbox pattern), either by the
server itself right after the commit (`WORKER_MODE=inline`, the default) or by the worker loop (`WORKER_MODE=listen`). Commands run
from `site/` with `-w @portfolio/api`, or from this folder without it.

## Setup

1. Copy the API block of `site/.env.example` to `apps/api/.env` and fill in real values. Never commit it.
2. Apply the migrations (numbered files in `migrations/`, each applied once, in order):

   ```sh
   npm run db:migrate -w @portfolio/api          # development (tsx)
   npm run db:migrate:prod -w @portfolio/api     # after npm run build
   ```

## Run

| What | Development | Production build (`npm run build` first) |
| --- | --- | --- |
| API server on `PORT` (5181) | `npm run dev` | `npm run start` |
| Email worker (`WORKER_MODE=listen` only) | `npm run worker` | `npm run start:worker` |
| Vercel function bundle | | `dist/vercel/` (part of `npm run build`; `npm run bundle:vercel` alone) |

**As a Vercel function (`src/vercel.ts`, the live $0 setup).** The whole Express app is one function; the site
routes `/api` and `/api/*` to it on its own origin (`site/deploy/README.md`). `scripts/bundle-vercel.mjs` bundles it
with esbuild into `dist/vercel/index.mjs` (one ES module, about 1 MB, no `node_modules`; nodemailer is a split-off
chunk loaded only for SMTP or json mail). For a fast cold start nothing runs at import: the configuration (from the
environment only, never a `.env` file), the pool and the app are made on the first request and reused by every later
request on the same instance. There is no `listen`, no worker loop and no timer: mail goes inline, and the work after
the response (the send after `POST /api/contact`, the retry nudge after other requests) runs under the request's
`waitUntil`, read from Vercel's request context the way `@vercel/functions` does (`src/wait-until.ts`; one promise is
handed over while the request is in flight and settles when the response has closed and the work is done). Off
Vercel that work just runs on in the process. A bad configuration is logged once (names only) and every request
answers `500 { error: "internal" }`. Vercel sets `VERCEL=1`, which changes these defaults: `RATE_LIMIT_STORE=postgres`,
`DB_POOL_MAX=2`, `DB_IDLE_TIMEOUT_MS=5000`, `TRUST_PROXY=1`; it refuses `MAIL_TRANSPORT=json`, `WORKER_MODE=listen`,
`WORKER_IN_SERVER=true` and `RATE_LIMIT_STORE=memory`. `scripts/smoke.mjs` imports the bundle, times the import and
answers one request through it.

**Two ways to send (`WORKER_MODE`):**

- **`inline` (default; the live $0 setup on Render free + Neon free).** No worker process, no LISTEN connection,
  no timer: nothing keeps a sleeping host or a scale-to-zero database awake. `POST /api/contact` commits the
  message and its outbox row, answers `202`, then sends the mail from the same process (so the tracker shows
  each true stage). Retries happen without a timer: after any request except `/api/health` (and at most every
  30 s) the server runs what a timer tick would (sweep, retention when due, then claim and send what is due),
  and once at start, so a row waiting out its backoff, held by a cap, or stuck from a previous run goes on the
  first request after it is due. Backoff, caps, the pause and the sweep are the same as below.
- **`listen` (the paid, always-awake Fly setup).** The worker loop below. With `WORKER_IN_SERVER=true` it runs
  inside the server process (for hosts that give one process); then do not also start the worker. Unset
  `WORKER_MODE` with `WORKER_IN_SERVER=true` means `listen`; `inline` with `WORKER_IN_SERVER=true` is refused.

On `SIGTERM` the sender finishes the send in progress and exits. Both modes claim rows the same locked way, so
a worker process running next to an inline server never sends a row twice.

**A cold database:** the pool waits `DB_CONNECT_TIMEOUT_MS` (10 s) for a connection, the server and the
migrate script first wait for `select 1` (4 tries, 1, 2, 4 s apart), and `/api/health` answers within 3 s
(`degraded` while the database has not answered; the late answer fills its cache). A Neon string works as it
comes (`sslmode=require`, which pg checks like `verify-full`). pg itself ignores `channel_binding=require` in a URL;
`createPool` reads it and sets pg's `enableChannelBinding` option, so channel binding is used when the URL asks for it.
On a long-lived host (Render, Fly) use Neon's **direct** host. On Vercel use the **pooled** host (`-pooler`): many
short-lived instances then share Neon's PgBouncer instead of each holding connections. The pooler is transaction
mode: it cannot LISTEN (inline mode never does) and refuses session settings sent at connect, so for a `-pooler`
host the pool leaves out `statement_timeout` (set it on the role instead, `docs/GOING-LIVE.md`); the client-side
7 s `query_timeout` stays. Migrations take a session lock, so they always run with the direct host.

**Where dev mail goes:** with `MAIL_TRANSPORT=json` (the default) nothing leaves the machine. Every
mail is written to `MAIL_OUT_DIR` (default `mail-out`, relative to `apps/api`, ignored by git) as
`<time>-<outbox id>.json`. SMTP or Resend is configured only at hosting time.

**Resend (`MAIL_TRANSPORT=resend`):** one `POST https://api.resend.com/emails` per mail with plain fetch
(`Authorization: Bearer RESEND_API_KEY`, 30 s deadline), the same From, To, Reply-To, subject and text as the
other transports. For hosts that block SMTP ports. Only codes are kept from a failure (HTTP status, Resend's
error name, the network code), never its message, the key or an address. Classes: `401` (no or a wrong key),
a `403` naming the key or account (`invalid_api_key`, `restricted_api_key`, `suspended_api_key`) and `404`/`405`
(a wrong `RESEND_API_URL`) pause sending like a login error; other `400`, `403` (for example an
unverified domain, or a recipient other than the account's own address while no domain is verified) and `422`
are permanent (dead at once, no retry loop); `429` is temporary and was refused before Resend took the mail;
`409`, `5xx`, a timeout or a dropped connection are temporary with an unknown result (a `visitor_ack` is then
not retried); a refused connection is temporary, before the body.

## What the worker does

The same steps run in both modes; only what starts them differs.

- `listen`: wakes on `LISTEN email_outbox` (sent by `POST /api/contact`) and on a timer every 30 s.
  `inline`: after a commit (drain only), after other requests (a tick, at most every 30 s), and at start (a tick).
- Each timer tick first does housekeeping, then claims and sends until nothing is claimable:
  - **Sweep:** a row in `sending` locked more than 2 minutes ago is taken back: `owner_notify` returns to
    `pending` (it waits the backoff for its attempt) while it has attempts left (9 in all), else `dead`;
    `visitor_ack` goes to `dead` (a visitor never gets the same mail twice). Its `last_error_code`
    becomes `sweep:stuck`. With `VISITOR_ACK=false`, pending `visitor_ack` rows become `cancelled`.
  - **Retention:** once a day (the last run is kept in the `worker_state` table), messages older than
    `RETENTION_MONTHS` are deleted, with their outbox rows, and visitor and like rows older than that
    are folded into the totals (see "Visitor count and likes" below), and rate-limit rows whose window is
    over are deleted, all in one transaction.
- **Caps:** a row is claimed only while its kind is under its cap: mails of that kind sent in the last
  24 hours (rolling) plus any being sent right now. A row held by the cap is not claimed and keeps its
  attempts; it goes as soon as the window frees.
- Failures: a login or configuration error pauses sending (retried every 5 minutes, attempt not used);
  a temporary error on `owner_notify` retries after 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h,
  then `dead`; a temporary error on `visitor_ack` is retried (three attempts at most) only when it
  happened before the message body was handed to the mail server, otherwise the result is unknown and
  the row goes to `dead` (a visitor never gets the same mail twice); a permanent rejection is `dead` at once.

## Tools

On a host with no shell (Render free), run them from your Mac with the live database's direct URL in the
environment: `DATABASE_URL=<neon direct url> npm run outbox:list -w @portfolio/api`.

Both need only `DATABASE_URL` (from `.env` or the environment), refuse to run without it, and print
the database name (never the URL). They print statuses, kinds, counts, ids, times and error codes:
never a name, an address or message text.

```sh
npm run outbox:list -w @portfolio/api                       # counts by status and kind, ids of dead rows
npm run outbox:requeue -w @portfolio/api -- <outbox id>     # one dead, cancelled or pending row
npm run outbox:requeue -w @portfolio/api -- --all-dead      # every dead owner_notify row
```

Requeue sets `status=pending`, `attempts=0`, `next_attempt_at=now()`, and clears `dead_at`,
`locked_at` and `last_error_code`, then wakes the worker (`listen`; with `inline` the row goes on the next request to the API). It refuses a `sent` row (it would mail twice)
and a `sending` row (in flight; the sweep handles a stuck one). `--all-dead` takes only `owner_notify`
rows: a dead `visitor_ack` may already have reached the visitor, so it stays dead and the tool prints
how many were left; requeue one by id only if you are sure it never arrived. After a build, `outbox:list:prod` and
`outbox:requeue:prod` run the compiled versions.

## Endpoints

| Method and path | Answer |
| --- | --- |
| `GET /api/contact/ticket` | `{ ticket }`, a signed timestamp the form sends back |
| `POST /api/contact` | `202 { id, token }`; `400` field errors; `429` over `RATE_LIMIT_PER_HOUR` per address |
| `GET /api/contact/:id/status` | `{ stage }`, token in `X-Status-Token`; unknown, wrong or expired all `404`; `429` over 120 a minute per address |
| `GET /api/health` | `{ status: "ok" \| "degraded" }`, within 3 s |
| `POST /api/visit` | `204`, always (also for a bot or another origin, which are not counted); `413` body over 16 bytes; `429` over `VISIT_LIMIT_PER_HOUR` |
| `GET /api/stats` | `{ visitors, likes, liked }`, `no-store`; `429` over `STATS_LIMIT_PER_HOUR` |
| `PUT /api/like` | `{ likes, liked }` (idempotent); `403 { error: "forbidden_origin" }` without `Origin: WEB_ORIGIN`; `409 { error: "visit_first" }` if this address never visited; `413`; `429` |
| `DELETE /api/like` | `{ likes, liked }` (idempotent); `403` without `Origin: WEB_ORIGIN`; `413`; `429` (shares the budget with `PUT`, `LIKE_LIMIT_PER_HOUR`) |

**Stages** (for the `owner_notify` row): `received` (saved, not tried yet), `sending`, `sent`,
`delayed` (a try failed and another is scheduled, or the owner_notify cap is full right now),
`saved` (dead or cancelled: the message is kept, the mail is not coming). The API reports only what is
true of the row: a row that has simply waited stays `received`. The web shows `received` for more than
20 seconds (or `sending` for more than 30) with the delayed text.

**Health** is `degraded` while sending is paused (in this process, or a pending row carries a `config:`
error code, which is how a separate worker process shows it), while the database is unreachable, or
when an `owner_notify` row died in the last 7 days. Otherwise `ok`. The database part is cached
`HEALTH_DB_CACHE_SECONDS` (5 s; 1800 on Render + Neon, so the host's health checks let the database sleep),
and a database that has not answered within 3 s counts as `degraded` for that answer.

## Visitor count and likes

No cookies. A visitor is their address as an HMAC, kept in an `ip_hmac` column: `HMAC(IP_HMAC_SECRET,
"counter:" + address)`.

- **The address:** IPv4 as it is; an IPv4-mapped IPv6 address (`::ffff:1.2.3.4`) counts as its IPv4;
  any other IPv6 address is cut to its /64, so a device that rotates its privacy addresses is one
  visitor with one like (`counterAddress` in `src/security.ts`). Everyone behind one shared address or
  /64 (an office, some mobile carriers) counts as one visitor.
- **Not joinable to the contact form:** the `counter:` prefix makes this value different from the
  contact form's `ip_hmac` for the same address, so a visit or a like can never be matched to a named
  contact message, even by someone holding both tables. The contact form's value is unchanged.

`ip_hmac` and the time are the only things kept per visitor. Two tables
(migration 005): `site_visitors` and `site_likes`, each one row per `ip_hmac`, plus `site_counts`, one
row holding the folded totals. Counts are plain `count(*)` over the primary keys plus the folded totals
(about 5 to 10 ms at 100,000 visitors, measured; no counter cache).

- **`POST /api/visit`** counts the caller once ever (`insert ... on conflict do nothing`) and always
  answers `204`. The web calls it once per page load.
- **Origin check:** a visit counts only when `Origin` equals `WEB_ORIGIN` (otherwise still `204`, not
  counted); `PUT` and `DELETE /api/like` without it are `403 { error: "forbidden_origin" }`. The browser
  always sends `Origin` on a `POST`, `PUT` or `DELETE`, whether the API is on another origin or at `/api` on
  the site's own (Vercel), also for `sendBeacon` and a `no-cors` fetch; another site's page sends its own
  origin and is not counted. On Vercel only the production address is `WEB_ORIGIN`: preview addresses are not counted.
  `GET /api/stats` is a read and needs none.
- **Bot filter:** the visit is not counted (still `204`, so a bot learns nothing) when the User-Agent
  is missing, blank, or matches (any case) one of the tokens in `BOT_TOKENS` (`src/security.ts`):
  `bot` at the end of a word but never in the CUBOT phone brand (`Googlebot/2.1`, `bingbot`,
  `Slackbot-LinkExpanding`, `GPTBot`, `AhrefsBot`), `crawl`, `spider`, `slurp`, `headless`,
  `lighthouse`, `pagespeed`, Google's inspection and ads fetchers, link previewers by name
  (`facebookexternalhit`, `embedly`, `iframely`, `link preview`, `web preview`, `bingpreview`,
  `skypeuripreview`, `WhatsApp/` at the start), HTTP libraries (`curl`, `wget`, `python-requests`,
  `python-urllib`, `aiohttp`, `httpx`, `go-http-client`, `okhttp`, `Java/` at the start, `libwww`,
  `httpclient`, `axios`, `node-fetch`, `undici`, `scrapy`), automation (`phantomjs`, `selenium`,
  `puppeteer`, `playwright`), uptime monitors by name (`pingdom`, `uptimerobot`, `uptime-kuma`,
  `statuscake`, `site24x7`, `newrelicpinger`, `freshping`, `hetrixtools`, `checkly`,
  `datadogsynthetics`), `w3c_validator`, `validator.nu`, `ia_archiver`, `feedfetcher`. Plain words such
  as "monitor" or "preview" inside a browser string do not match. The User-Agent is read for this test
  only: never stored, never logged.
- **`GET /api/stats`** returns `{ visitors, likes, liked }`; `liked` is whether this address has a
  like. `Cache-Control: no-store`, because `liked` is per caller.
- **Like:** `PUT /api/like` likes, `DELETE /api/like` takes it back; both are idempotent and return
  the new `{ likes, liked }`. One like per address. Only an address already counted as a visitor may
  like, so a script cannot like without first looking like a page view (and a bot's visit does not
  count): otherwise `409 { error: "visit_first" }`.
- **Limits** per address per hour, each route its own limiter, separate from the contact one: visit 30
  (`VISIT_LIMIT_PER_HOUR`), like and unlike together 30 (`LIKE_LIMIT_PER_HOUR`), stats 120
  (`STATS_LIMIT_PER_HOUR`). Over the limit: `429 { error: "rate_limited" }`. Bot visits count toward the
  limit too. Counted where the contact limiter counts (`RATE_LIMIT_STORE`, below).

**Where the limits are counted (`RATE_LIMIT_STORE`, `src/rate-limit.ts`).** Every limiter (contact, status, visit,
like, stats) uses one of two stores, with the same limits, the same `429` body and the same `RateLimit` headers:
`memory` (express-rate-limit's memory store; right for one long-lived process; the default off Vercel) or
`postgres` (the default on Vercel, where each instance has its own memory). The postgres store keeps one row per
limiter and caller in `rate_limits` (migration 006), with a fixed window that starts at the caller's first request,
exactly like the memory store; one upsert per limited request. The caller is stored only as
`HMAC(IP_HMAC_SECRET, key)`, the contact form's `ip_hmac` (the key is express-rate-limit's: the address, IPv6 cut to
its /56), never the address. Rows whose window is over are deleted by the daily retention sweep.
- **No body:** these routes take none; a body over 16 bytes is `413 { error: "payload_too_large" }`.
- **CORS:** the one `WEB_ORIGIN`, no credentials; the preflight for `/api/like` allows `PUT, DELETE`,
  every other path `GET, POST`.
- **Folding (retention):** the totals are kept forever, the rows are not. In the daily retention sweep,
  `site_visitors` and `site_likes` rows older than `RETENTION_MONTHS` are deleted and their number is
  added to `site_counts.folded_visitors` / `folded_likes` in the same transaction as the message delete,
  so the totals never drop and a failure changes nothing. The add is an upsert, so a missing
  `site_counts` row is created, never skipped. Two results of this, both accepted:
  - a visitor whose row was folded and who comes back is counted again;
  - a like whose row was folded can no longer be taken back by that visitor (their heart shows
    unliked; pressing it adds a new like).

**Deploy note:** behind a proxy or load balancer, `TRUST_PROXY` must be set for the host (a hop count
or an address list). On Vercel it defaults to `1`: Vercel's edge sets `X-Forwarded-For` to the visitor's address
itself (it does not pass on a value the client sent), and Express takes the right-most hop. Not yet checked on a real
deploy (`docs/GOING-LIVE.md`, TRUST_PROXY check). With it off, every request has the proxy's address: the counter sticks at 1 and
every visitor shares one rate limit. The server logs a warning once when a request arrives with
`X-Forwarded-For` while `TRUST_PROXY` is off.

**The privacy line** the web shows near the counter (exact words):

> Visits and likes are counted with a scrambled IP address. No cookies.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `DATABASE_URL` | required | `postgres://` URL, role `portfolio_app`, database `portfolio_dev` in development |
| `TEST_DATABASE_URL` | tests only | Must point at `portfolio_test`; tests refuse any other database |
| `PORT` | `5181` | HTTP port |
| `WEB_ORIGIN` | required | The site's origin; the only CORS origin allowed |
| `TICKET_SECRET` | required | 32+ characters; signs form tickets. Not `CHANGE_ME...` |
| `IP_HMAC_SECRET` | required | 32+ characters, different from `TICKET_SECRET`; the visitor address is stored only as an HMAC |
| `RATE_LIMIT_PER_HOUR` | `5` | `POST /api/contact` per address per hour |
| `VISIT_LIMIT_PER_HOUR` | `30` | `POST /api/visit` per address per hour |
| `LIKE_LIMIT_PER_HOUR` | `30` | `PUT` and `DELETE /api/like` together, per address per hour |
| `STATS_LIMIT_PER_HOUR` | `120` | `GET /api/stats` per address per hour |
| `TRUST_PROXY` | `false` (`1` on Vercel) | Express `trust proxy`: `false`, a hop count (e.g. `1`), or an address list (e.g. `loopback`); set for the host. `true` is refused: Express would take the left-most `X-Forwarded-For`, which the client writes. Must be set behind a proxy, or the visitor counter sticks at 1 |
| `MAIL_TRANSPORT` | `json` | `json` (files, nothing leaves the machine), `smtp`, or `resend` (HTTPS API). With `NODE_ENV=production` it has no default: it must be set, or the start fails |
| `MAIL_OUT_DIR` | `mail-out` | Folder for json mail files (relative paths are under `apps/api`) |
| `OWNER_EMAIL` | required | Where `owner_notify` goes |
| `MAIL_FROM` | required | The From header of both mails |
| `VISITOR_ACK` | `false` | Send the visitor a short acknowledgement. Off by default: an open form that mails any address can be abused |
| `WORKER_MODE` | `inline` | `inline`: the server sends after storing and retries on start and later requests (no LISTEN, no timer). `listen`: the worker loop. Unset with `WORKER_IN_SERVER=true` means `listen` |
| `WORKER_IN_SERVER` | `false` | `listen` only: run the worker loop inside the server process (refused with `WORKER_MODE=inline`) |
| `DB_CONNECT_TIMEOUT_MS` | `10000` | Wait for a new database connection (1000 to 60000); a cold database needs a few seconds |
| `DB_POOL_MAX` | `5` (`2` on Vercel) | Database connections per process (1 to 20) |
| `DB_IDLE_TIMEOUT_MS` | `30000` (`5000` on Vercel) | An unused connection is closed after this long (1000 to 600000) |
| `RATE_LIMIT_STORE` | `memory` (`postgres` on Vercel) | Where the rate-limit counters live: `memory` (this process) or `postgres` (the `rate_limits` table, shared by every instance). `memory` is refused on Vercel |
| `VERCEL` | set by Vercel | `1` on Vercel: changes the defaults above and refuses what cannot work in a function (json mail, the listen worker, memory rate limits) |
| `HEALTH_DB_CACHE_SECONDS` | `5` | How long `/api/health` reuses its database answer (1 to 86400) |
| `CAP_OWNER_24H` | `50` | `owner_notify` mails per rolling 24 hours (at least 1) |
| `CAP_ACK_24H` | `20` | `visitor_ack` mails per rolling 24 hours (0 holds them all) |
| `RETENTION_MONTHS` | `12` | Messages older than this are deleted by the daily retention sweep, and visitor and like rows are folded into the totals (1 to 120) |
| `SMTP_HOST` | (smtp only) | Required when `MAIL_TRANSPORT=smtp` |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_SECURE` | `false` | `true` only for port 465; on any other port STARTTLS is required |
| `SMTP_USER`, `SMTP_PASS` | unset | SMTP login; `SMTP_PASS` is required with `SMTP_USER` |
| `RESEND_API_KEY` | (resend only) | Required when `MAIL_TRANSPORT=resend`; only ever sent in the `Authorization` header, never logged |
| `RESEND_API_URL` | `https://api.resend.com` | Resend's API base (resend only) |

Logs are JSON lines on stdout (pino, level `info`) with name, email, message, company and the status token redacted.

The server and the worker refuse to start on a missing or bad value and name the variable, never its value.

## Tests

`npm run test -w @portfolio/api` runs Vitest in one worker against the real `portfolio_test`
database (from `TEST_DATABASE_URL`); every connection checks the database name first.
