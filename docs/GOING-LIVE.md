# Going live

Free terms below were read on **6 Dec 2026** from each host's own page (links next to them). Terms change, so look again before you start. Nothing has been signed up for, deployed or uploaded.

## The easy part

**What "going live" means.** Right now the site only runs on your Mac. Going live puts it on the internet. Two parts go up:

1. **The pages** (what people see). Plain files.
2. **The API** (contact form, visitor count, like button, and the mail sender), with its database.

**The pick: $0 a month.** Your decision of 6 Dec 2026: no paid platforms.

| Part | Where | Cost | What the free plan means (read 6 Dec 2026) |
| --- | --- | --- | --- |
| Pages | Cloudflare Pages | $0 | Static files, generous limits. https://developers.cloudflare.com/pages/platform/limits/ |
| API | Render free web service, Singapore | $0 | Sleeps after 15 minutes with no visitors. The first visit after that waits about **1 minute**. No mail ports (SMTP blocked). One instance, no disk, can restart any time. https://render.com/docs/free |
| Database | Neon free Postgres, Singapore (`aws-ap-southeast-1`) | $0 | Sleeps after 5 minutes idle (cannot be turned off), wakes in a moment. https://neon.com/docs/introduction/plans |
| Mail | Resend free | $0 | 100 mails a day, 3,000 a month, sent over HTTPS (not SMTP). https://resend.com/docs/knowledge-base/account-quotas-and-limits |
| **Total** | | **$0** | |

**What visitors get (nothing is lost):**

- The pages open fast at any time (Cloudflare never sleeps).
- If the API was asleep, the first thing that talks to it waits up to about a minute. The visitor count and the heart stay hidden until the real numbers come (never a fake number). Nothing else on the page waits.
- The contact form: if the API is asleep, the button shows **Sending** while it wakes (it waits up to 90 seconds), then the tracker shows **Received, Sending, Sent** as they really happen.
- The mail is sent right after the message is saved. If a send fails, the message stays saved and is tried again later (on the next visit after the wait time).

**Limits to know:**

- **Without your own domain, Resend can only mail your own address** (the one you signed up with), from `onboarding@resend.dev`. That is fine: only you get the "new message" mail. https://resend.com/docs/api-reference/emails/send-email
- So the "thanks, I got your message" mail to the visitor stays **off** (`VISITOR_ACK=false`). It needs a domain verified in Resend first.
- Render needs the code on **GitHub or GitLab** (a private repository is fine). Pushing is your call.

### What only you can do

1. Make free accounts: **Cloudflare**, **Render**, **Neon**, **Resend**. No card needed for the free plans.
2. Put the `site/` repository on GitHub (private), or say "go" and tell me to (I never push without your yes).
3. Make the secrets yourself (step 4) and type them into Render. Never paste them into a chat or a file.
4. Say **"go"**.

### Optional

- A domain: about $8 to $11 a year (Cloudflare Registrar is easiest). Then the visitor "thanks" mail can be turned on.
- **If you ever want it always awake** (no 1-minute wait): the paid Fly.io path, about $4 a month, is at the end of this file. The code already supports it.

### Run it on your Mac

- From `site/`: `npm run dev` (or `npm start`). Web on 5180, API on 5181.
- Install with `npm ci`. **Never `npm install` in this repo** (it removes the Mac rolldown binary).
- Locally no mail leaves the Mac: `MAIL_TRANSPORT=json` writes each mail as a file in `apps/api/mail-out/`.

---

## Work sheet ($0 path, after you say "go")

Do the steps in order. Commands run from `site/`. Never paste a secret into a chat or a file in the repo.

### 1. Before you start

- [ ] The four accounts exist (Cloudflare, Render, Neon, Resend).
- [ ] `npm run ci` is green on the Mac.
- [ ] Names picked: the pages address (`https://<name>.pages.dev`) and the API address (`https://<name>.onrender.com`).

### 2. Database: Neon

1. New project, region **AWS Asia Pacific (Singapore)**.
2. Copy the **direct** connection string: its host has **no `-pooler`**. Keep `?sslmode=require` on it. The pooled one is for many short connections and cannot do what our migrations and pool settings need. https://neon.com/docs/connect/connection-pooling
3. This string is `DATABASE_URL`. It is a secret.

### 3. Mail: Resend

1. Make an API key ("Sending access" is enough). This is `RESEND_API_KEY`, a secret.
2. Without a domain: `OWNER_EMAIL` = the address you signed up to Resend with. `MAIL_FROM` = `Portfolio <onboarding@resend.dev>`.
3. With a domain later: add it in Resend, add the DNS records it shows (SPF, DKIM, and `_dmarc` with `v=DMARC1; p=none`) in Cloudflare, wait for "Verified", then set `MAIL_FROM` to an address on it. Only then may `VISITOR_ACK` become `true`.

What happens on errors: a wrong or blocked key (401, or a 403 that names the key) pauses sending and tries again every 5 minutes; any other refusal (403 or 422, for example sending to an address Resend does not allow) marks that mail failed at once, no endless retries (the message stays saved); "too many" (429) or a Resend outage (5xx) is retried with the usual waits (1 min, 5 min, 15 min ... up to about 2 days).

### 4. Secrets

Make two fresh values on your Mac, one for each, they must differ:

```sh
openssl rand -hex 32
```

They are `TICKET_SECRET` and `IP_HMAC_SECRET`. Keep them in your password manager.

### 5. API: Render

1. Render: **New > Blueprint**, pick the repository, set **Blueprint Path** to `deploy/render.yaml`.
2. Render asks for the secrets: `DATABASE_URL`, `WEB_ORIGIN` (the pages address, exact, no trailing slash), `TICKET_SECRET`, `IP_HMAC_SECRET`, `RESEND_API_KEY`, `OWNER_EMAIL`, `MAIL_FROM`.
3. The rest is already in `render.yaml` (plain values, no secrets): free plan, Singapore, Node 24, `NODE_ENV=production`, `WORKER_MODE=inline`, `MAIL_TRANSPORT=resend`, `VISITOR_ACK=false`, `TRUST_PROXY=1`, `HEALTH_DB_CACHE_SECONDS=1800`, health check `/api/health`. Render sets `PORT` itself.
4. The build installs, compiles, then runs the database migrations (they only go forward). A failed migration stops the deploy and the old version keeps running.
5. Open `https://<name>.onrender.com/api/health`. It must say `{"status":"ok"}` (the first call after a sleep takes about a minute). `degraded` means sending is paused, a mail failed for good this week, or the database did not answer: read the Render logs.

How the API copes with sleeping (`WORKER_MODE=inline`): there is no always-on worker. Each message is saved with its "mail to send" row, the API answers, then sends the mail itself. A failed mail waits its turn and goes on the first request after it is due, or when the API starts. Nothing polls the database, so Neon can sleep when nobody visits. Health checks reuse their database answer for 30 minutes for the same reason.

### 6. Pages: build

```sh
VITE_API_URL=https://<name>.onrender.com VITE_SITE_URL=https://<name>.pages.dev npm run build -w @portfolio/web
npm run release-check -w @portfolio/web
```

- The build writes `404.html` and `_headers` itself, with one CSP per page. Its `connect-src` is exactly the `VITE_API_URL` origin, so the browser may talk to the API and nothing else.
- `VITE_API_WAKE_MS` (optional, default `90000`) is how long the form and the counter wait for a sleeping API.

### 7. Pages: deploy (Cloudflare Pages)

Upload `apps/web/build/client` whole, for example `npx wrangler pages deploy apps/web/build/client --project-name <name>` (it opens a browser to log in the first time), or drag the folder into the Cloudflare dashboard.

### 8. Headers and CSP check

`curl -sI https://<name>.pages.dev/` must show:

- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`
- `Strict-Transport-Security: max-age=31536000`
- A `Content-Security-Policy` with `connect-src 'self' https://<name>.onrender.com`

Open the browser console on `/` and on a `/work/<slug>` page: **no CSP or CORS errors**. If the form, counter or like fail, first check that `connect-src` and `WEB_ORIGIN` match the real addresses.

### 9. Smoke test

- [ ] `/api/health` says `ok`.
- [ ] Home and each `/work/<slug>` open; an unknown address shows the 404 page.
- [ ] Wait 20 minutes (so the API sleeps), open the site: the count and heart appear after about a minute, nothing else waits.
- [ ] Send a test message: **Sending** on the button while it wakes, then Received, Sending, Sent. The mail arrives at `OWNER_EMAIL` (check spam).
- [ ] From the Mac: `DATABASE_URL='<neon direct url>' npm run outbox:list -w @portfolio/api` shows it sent, nothing dead.
- [ ] The like button works (press twice to undo).
- [ ] Lighthouse on the live address.

### 10. TRUST_PROXY check

Open the site from your phone on mobile data, then from the laptop on Wi-Fi. The visitor count must go up by **2**. If it stays at 1, `TRUST_PROXY=1` is wrong for Render (try `2`). The Render logs must not show the line "TRUST_PROXY is false".

### 11. Backups, roll back, take down

- **Backups:** Neon free keeps a short history to restore from (see its plans page). Before any release with a new migration, take a dump from the Mac: `pg_dump '<neon direct url>' > backup.sql`. Messages are deleted after 12 months by design; the mails are in your inbox too.
- **Roll back the API:** Render dashboard, the service, Events, pick the earlier deploy, "Rollback".
- **Roll back the pages:** Cloudflare dashboard, Deployments, pick the earlier one.
- **Database:** migrations only go forward. To undo one, restore the dump (loses newer data) or write a new migration.
- **A mail failed for good:** from the Mac, `DATABASE_URL='<neon direct url>' npm run outbox:requeue -w @portfolio/api -- <id>` (or `-- --all-dead`). It goes on the next visit to the API.
- **Take down:** suspend or delete the Render service, delete the Cloudflare Pages project, delete the Neon project, delete the Resend API key.

---

## If you ever want it always awake (paid, about $4 a month)

The old pick still works and is kept in `site/deploy/` (`Dockerfile`, `fly.toml`, `.dockerignore`): Fly.io in Singapore (about $4.70 machine + $4 Fly Managed Postgres, minus Fly's $5 monthly allowance once a card is added; https://docs.fly.io/about/pricing, read 6 Dec 2026). No 1-minute wait, and the mail worker runs all the time.

- `fly.toml` sets `WORKER_MODE=listen` and `WORKER_IN_SERVER=true`: the worker loop inside the server, woken by `LISTEN` plus a 30-second timer. Use a **direct** database connection (LISTEN needs it).
- Mail: Fly allows SMTP, so `MAIL_TRANSPORT=smtp` with a Gmail app password works (`smtp.gmail.com`, `587`, `SMTP_SECURE=false`, `SMTP_USER` your address, `SMTP_PASS` the app password). `MAIL_TRANSPORT=resend` works there too.
- The commands are in `site/deploy/README.md` (`fly launch --no-deploy ...`, `fly secrets set ...`, `fly deploy ...`, then `fly scale count 1`: the rate limits live in memory, so only one machine).
- Point `VITE_API_URL` and the DNS at `https://<app>.fly.dev` (or `api.<domain>`, DNS only, grey cloud, then `fly certs add`). A short `VITE_API_WAKE_MS` (e.g. `8000`) is fine there.

Full comparison and every source: `docs/HOSTING-OPTIONS.md`.
