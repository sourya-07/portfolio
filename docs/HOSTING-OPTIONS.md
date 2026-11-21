# Hosting options for going live (Phase 10)

> **Update, 6 Dec 2026:** the owner chose the all-free setup (E: Cloudflare Pages + Render free + Neon free + Resend free). The code was changed so it works there: mail is sent by the API right after a message is saved (`WORKER_MODE=inline`, no always-on worker, no LISTEN, no 30-second polling), Resend is used over HTTPS (`MAIL_TRANSPORT=resend`), and the web waits up to 90 s for a sleeping API. The steps are in `docs/GOING-LIVE.md`. The comparison below is from before that change.

Prices and free tiers checked on **6 Dec 2026**. They change often, so check again before paying. Every number links to its source (list at the end).
Nothing was signed up for, bought or deployed.

## The easy part

**What the site needs:** the pages are plain files (any free static host works). The API is the hard part: it must **stay awake all the time** (the live "Received, Sending, Sent" tracker and the email worker's `LISTEN` break if it sleeps), it needs a **Postgres with a direct connection**, and it must be **allowed to send mail on port 587 or 465**.

**My pick: about $4 a month (around ₹350, plus your card's foreign-currency fee).**

- Pages: **Cloudflare**, free.
- API (with the email worker inside it) and the database: **Fly.io, Singapore region**, about $9 a month in use, minus Fly's free $5 a month, so about **$4**.
- Mail: your own **Gmail with an app password** (free, about 500 a day; we send at most 50). Move to **Resend** (free, 100 a day) if you buy a domain.

**Backup pick: $7 a month.** Cloudflare for the pages, **Render** "Starter" in Singapore for the API, **Supabase** free Postgres in Singapore, same mail.

**Why not fully free:** every free API host checked either sleeps (Render free sleeps after 15 minutes, Railway free after 5–10), blocks mail ports (Render free, Railway up to Hobby), or deletes the free database (Render after 30 days). Neon's free database also falls short: it sleeps after 5 minutes, and our worker checks the database every 30 seconds, which would use about 180 of its 100 free hours a month.

**What you must do yourself** (nothing is done until you say so): make the accounts, add a card, pick a domain or skip it, make the Gmail app password, and say "go". The full list is at the end.

| | Pages | API + database | Mail | Per month now | When it grows | Main risk |
| --- | --- | --- | --- | --- | --- | --- |
| **A (pick)** | Cloudflare | Fly.io Singapore + Fly Postgres | Gmail, later Resend | **~$4** | ~$8 | Needs a card; Fly changed its prices in Oct 2026 |
| **B (backup)** | Cloudflare | Render Starter Singapore + Supabase free | Gmail, later Resend | **$7** | $13–32 | Supabase free pauses if it sees no use for a week |
| C | Cloudflare | Your own small server (Lightsail Mumbai, or Oracle free) | Gmail or Resend | **$0–7** | $7–12 | You look after the server yourself |
| D | Cloudflare | Railway Hobby (API + Postgres) | Mail ports blocked | **~$8–12** | $20+ | Needs the $20 Pro plan for mail, or a code change |
| E | Cloudflare | Render free + Neon free | Resend free (HTTPS) | $0 | — | **The pick since 6 Dec 2026**, after the code change above (first visit after a sleep waits about a minute) |

---

## Details

### 1. What our code needs from a host

Taken from `PLAN.md` 5.2 and 5.3 and `site/apps/api/README.md`:

1. **Static web build** (`site/apps/web/build/client`): prerendered HTML for `/`, `/work/<slug>`, `/404/`. The host must send **our own headers** (CSP and the rest) and show the 404 page for unknown paths.
2. **One Node 24 process that never sleeps**, with `WORKER_IN_SERVER=true`. The rate limits are kept in memory, so run **exactly one copy**.
3. **Postgres with a direct (session) connection.** `LISTEN email_outbox` does not work through a "transaction" pooler. The worker also queries every 30 seconds, so a database that "scales to zero" is woken up all the time.
4. **Outbound SMTP on 587 (STARTTLS) or 465.** Our code has `json` and `smtp` transports only, no HTTP mail API.
5. **`TRUST_PROXY`** set for the host's proxy. If it is wrong, the visitor counter sticks at 1 and everyone shares one rate limit, or visitors can fake their address.
6. **Volume is tiny**: `CAP_OWNER_24H=50`, `CAP_ACK_24H=20` (and `VISITOR_ACK=false`, so the ack cap is not used).

### 2. Pages (static host)

| Host | Free tier that matters | Custom headers / CSP | 404 page | Near India | Verdict |
| --- | --- | --- | --- | --- | --- |
| **Cloudflare** (Workers static files, or Pages) | Static file requests "free and unlimited"; Pages: 500 builds a month, 20,000 files, 25 MiB a file | `_headers` file in the build folder: up to 100 rules, **each line at most 2,000 characters** | A root `404.html` is used for unknown paths. Without one, Pages serves `index.html` (wrong for us) | Many Indian cities | **Pick** |
| Vercel Hobby | 100 GB transfer, 1M requests a month | `vercel.json` `headers` | Root `404.html` | Has Mumbai | Good second choice |
| Netlify Free | 300 credits; transfer costs 20 credits a GB (about 15 GB) | `_headers` file | `404.html` | Global CDN | Credit cap is small |

Cloudflare's docs now point new projects to **Workers with static files** rather than Pages. Both read the same `_headers` file. With Workers, set `not_found_handling = "404-page"`. Either way, the deploy step must **copy `404/index.html` to `404.html`** at the root of the build.

### 3. API + database: the setups compared

#### A. Fly.io, Singapore (pick)

- **Cost:** a 512 MB machine (shared-cpu-1x) is $3.69 a month in Fly's cheapest US region. Singapore costs more: Fly's own example puts a 1 GB machine at $8.50 there, against $6.70 in the US, so expect about **$4.70**. Managed Postgres "Developer" (shared CPU, 256 MB, storage up to 5 GB included) is **$4**. Transfer out in Asia is $0.04 a GB (a few cents for us). Total about $8.70. **Fly's Free plan gives $5 of use a month once a card is added**, so you pay about **$3.70**. If it grows to a 1 GB machine: about $8.50 + $4 − $5 = **~$7.50**.
- **Stays awake?** Yes, if `fly.toml` says `auto_stop_machines = "off"` and `min_machines_running = 1`. `fly launch` makes **2 machines** by default: scale to **1** (`fly scale count 1`), because our rate limits live in memory.
- **LISTEN:** yes. The Developer plan has **no connection pooler**, so every connection is direct. It runs in the same region over Fly's private network, and that traffic is free.
- **Mail ports:** 587 is not blocked by Fly. Fly staff advise sending through a mail service; Gmail and Resend are such services.
- **Region:** Singapore (`sin`). There is no Mumbai region on Fly today. Rough round trip from India is 50–100 ms; the pages themselves come from Cloudflare in India.
- **HTTPS / domain:** free certificate on `<app>.fly.dev`. For `api.<your-domain>`, run `fly certs add` and add a DNS record (see section 6).
- **`TRUST_PROXY=1`.** Fly's proxy adds the visitor's address to `X-Forwarded-For`, and the app is reachable only through that proxy. Keep the `api` DNS record **"DNS only" (grey cloud)** in Cloudflare. If the orange cloud (Cloudflare proxy) sits in front, it becomes 2 hops. **Test it after deploy** (section 7, step 12).
- **Migrations:** `release_command` in `fly.toml` runs `npm run db:migrate:prod -w @portfolio/api` in a short-lived machine before each new version goes live.
- **Risks:** a card is needed (Indian cards must allow international online payments; recurring foreign charges sometimes fail, so watch the first bill). Fly changed prices on 1 Oct 2026. The Developer database is a single small instance, fine for a portfolio. Check its backup terms when you sign up.

#### B. Render Starter + Supabase free, Singapore (backup)

- **Cost:** Render web service with less than 1 CPU and 512 MB: **$7**. Supabase Free: **$0** (500 MB database, 2 projects, 5 GB egress). Growth: Render Postgres from $6 (**$13** total), or Supabase Pro $25 (**$32**).
- **Stays awake?** Paid Render services do not sleep. Supabase Free **pauses a project after a week with too little database use**. Our worker queries every 30 seconds, which should count, but Supabase's wording is not exact.
- **LISTEN:** Supabase's direct connection is **IPv6 only** (IPv4 is a paid add-on), and Render needs IPv4. Use the **Supavisor session pooler (port 5432)**, which Supabase says supports LISTEN/NOTIFY. Never use port 6543 (transaction mode). There was one 2024 report of LISTEN breaking in session mode, so test it before relying on it.
- **Mail ports:** paid Render services may use 465 and 587. Free ones may not. Port 25 is blocked everywhere.
- **Region:** both have Singapore. Put both there, or every query crosses the sea.
- **`TRUST_PROXY=1`** is what Render users report. Render publishes no official hop count, so test it (section 7, step 12).
- **Migrations:** Render's "Pre-Deploy Command" (paid services) runs `npm run db:migrate:prod -w @portfolio/api`.
- **Why it is not the pick:** about twice the price of A, and it depends on two companies and the free tier's pause rule.

#### C. Your own small server

- **Options:** AWS Lightsail Mumbai, **$7** for 1 GB with IPv4 ($5 for 512 MB is too tight for Postgres and Node together; Mumbai plans get half the usual transfer). Oracle Cloud Always Free (Mumbai or Hyderabad as your home region): Arm with 2 CPUs and 12 GB, **$0**. DigitalOcean Bangalore, $4, but it **blocks 25, 465 and 587**, so mail would have to go over Resend's port 2587.
- **Stays awake / LISTEN / mail:** all yes. Postgres runs on the same box (direct connection). Lightsail and Oracle block only port 25.
- **`TRUST_PROXY=loopback`.** Caddy runs on the same box and gives free automatic HTTPS. This is the cleanest and most certain setting of all the options.
- **Fastest for Indian visitors** (Mumbai).
- **Risks:** you do the OS updates, firewall, Postgres backups and restarts yourself. Oracle **may stop "idle" free machines**: under 20% CPU, network and memory over 7 days, which describes our site. Moving the account to Pay As You Go (still free within limits) is reported to stop this. Oracle also often says "out of capacity" when you create the machine.

#### D. Railway Hobby

- **Cost:** $5 a month including $5 of use. RAM costs about $10 per GB a month, so a 512 MB API plus a small Postgres comes to **~$8–12**. It has a Singapore region and does not sleep on Hobby.
- **Blocker:** "SMTP is only available on the Pro plan and above" ($20). Our code sends only by SMTP, so this needs Pro, or new code for an HTTP mail API. **Not recommended.**

#### E. All free (Render free + Neon free)

- Render free sleeps after 15 minutes with no traffic and takes about a minute to wake. The tracker would stall, and `LISTEN` drops when it sleeps. It also blocks 25, 465 and 587.
- Render's free Postgres is deleted 30 days after it is made.
- Neon free sleeps after 5 minutes and gives 100 compute hours a month. Running all month at the smallest size needs about 180. Neon's paid plan would be about $19 a month for that.
- **Does not work for this site.**

### 4. Mail

| Service | Free | Daily cap vs our 50 | Needs a domain? | SMTP settings |
| --- | --- | --- | --- | --- |
| **Gmail + app password** (pick while there is no domain) | Free | About 500 a day for a normal account (Google publishes exact numbers only for Workspace) | No | `smtp.gmail.com`, 587 STARTTLS or 465. Needs 2-Step Verification on, then an app password |
| **Resend** (pick once there is a domain) | 3,000 a month, **100 a day** | Fine (50 + 0 acks) | Yes (verify the domain with DNS records) | `smtp.resend.com`, user `resend`, password = API key; ports 465, 587, **2465, 2587** |
| Brevo | 300 a day | Fine | A verified sender (domain best) | `smtp-relay.brevo.com`, 587 (also 465, 2525); login with an SMTP key |
| Amazon SES | $0.10 per 1,000 | Fine | Yes, plus the AWS account setup | Too much setup for 50 mails a day |

With Gmail, `MAIL_FROM` must be your own Gmail address. That is fine, because the owner notification goes to you.

### 5. Security headers and the generated CSP

The API already sends its own headers (helmet, CORS for `WEB_ORIGIN` only). The **static pages** need a `_headers` file. It does **not exist yet**: `app/root.tsx` says the CSP hash "is added in the hosting phase" (9c item F2 is still owed). Plan for it:

- A small script runs **after `npm run build`**. It reads each prerendered HTML file (`index.html`, `work/*/index.html`, `404/index.html`), takes the **SHA-256 of every inline `<script>`** (each page has about 9 script tags: the flags script plus React Router's own), and writes `build/client/_headers`.
- **One rule per page** (match both `/work/x` and `/work/x/`), because one page's hashes differ from another's. Putting all of them on one `/*` line would pass Cloudflare's 2,000-character line limit.
- What it should write:

```
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  X-Frame-Options: DENY
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=31536000; includeSubDomains

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-…' 'sha256-…'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://api.<domain>; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
```

- **`connect-src` must hold the exact `VITE_API_URL` origin**, or the form, tracker, counter and like button break.
- **`style-src 'unsafe-inline'`** stays only until 9c item F10 (inline `style="…"` attributes) is fixed. Hashes cannot cover style attributes.
- The build loads nothing from other sites (checked: the outside URLs in the build are only links), so `'self'` covers fonts, images and scripts.

### 6. Domain and HTTPS

- **No domain:** the site is `https://<name>.pages.dev` (or `.workers.dev`) and the API is `https://<app>.fly.dev`, both with free HTTPS. It works, it just looks less personal.
- **With a domain:** at Cloudflare Registrar (sold at cost) `.com` is about $10.46 a year, and `.dev` is $8.20 the first year, then $12.20 (these prices come from a third-party tracker, so check at checkout). Cloudflare does not sell `.in`; buy that elsewhere and point its nameservers to Cloudflare.
- **DNS records:**
  - `@` → the Cloudflare static site (added for you when you attach the custom domain).
  - `www` → redirect to `@` with a Cloudflare redirect rule. `WEB_ORIGIN` is **one** origin, so the browser must always be on the same one.
  - `api` → CNAME to `<app>.fly.dev`, **DNS only (grey cloud)**, then `fly certs add api.<domain>`.
  - For Resend: the SPF (TXT) and DKIM records it shows you, plus a DMARC TXT (`v=DMARC1; p=none`) to start.

### 7. Deploy checklist for pick A (after the owner says "go")

No secrets are written here. Generate each secret fresh and put it only into the host's secret store.

1. **Accounts (owner):** Cloudflare; Fly.io with a card; optionally a domain.
2. **Mail (owner):** Google Account → turn on 2-Step Verification → App passwords → make one called "portfolio". Keep it secret; you will paste it at step 6.
3. **Fly app:** `fly launch --no-deploy` in `site/`, region `sin`. Add a `Dockerfile` (Node 24, `npm ci`, build `@portfolio/shared` and `@portfolio/api`, start with `npm run start -w @portfolio/api`). In `fly.toml`: `internal_port` = `PORT`, `auto_stop_machines = "off"`, `min_machines_running = 1`, `[deploy] release_command = "npm run db:migrate:prod -w @portfolio/api"`, and a health check on `/api/health`. (Under Phase 10 these files go in `site/deploy/`.)
4. **Database:** create Fly Managed Postgres, Developer plan, region `sin`, and attach it to the app. That sets `DATABASE_URL`. If you use a direct URL, keep the `sslmode` the provider gives.
5. **Make the secrets:** `openssl rand -hex 32` twice: one for `TICKET_SECRET`, a different one for `IP_HMAC_SECRET`.
6. **Set the API settings** (`fly secrets set …` for the secret ones):

   | Variable | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `PORT` | the same as `internal_port` in `fly.toml` (for example `5181`) |
   | `DATABASE_URL` | set by the attach in step 4 |
   | `WEB_ORIGIN` | `https://<domain>` (or `https://<name>.pages.dev`): exact, no trailing slash |
   | `TICKET_SECRET`, `IP_HMAC_SECRET` | the two values from step 5 |
   | `TRUST_PROXY` | `1` (Fly, `api` record grey-cloud). Render: `1`. Own server with Caddy: `loopback` |
   | `WORKER_IN_SERVER` | `true` |
   | `MAIL_TRANSPORT` | `smtp` |
   | `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `smtp.gmail.com` / `587` / `false` (Resend: `smtp.resend.com` / `587` / `false`) |
   | `SMTP_USER` / `SMTP_PASS` | your Gmail address / the app password (Resend: `resend` / API key) |
   | `OWNER_EMAIL` | your inbox |
   | `MAIL_FROM` | `Portfolio contact form <your Gmail address>` (Resend: an address on your domain) |
   | `VISITOR_ACK` | `false` |
   | `CAP_OWNER_24H`, `CAP_ACK_24H`, `RETENTION_MONTHS` | `50`, `20`, `12` (the defaults) |
   | `RATE_LIMIT_PER_HOUR`, `VISIT_…`, `LIKE_…`, `STATS_…` | the defaults (`5`, `30`, `30`, `120`) |

7. **Deploy the API:** `fly deploy`. The release command applies the migrations first. Then `fly scale count 1`.
8. **Check the API:** `https://<app>.fly.dev/api/health` → `{"status":"ok"}`.
9. **Build the web** with `VITE_API_URL=https://api.<domain>` (or the `fly.dev` address) and `VITE_SITE_URL=https://<domain>`. Then: copy `404/index.html` to `404.html`, run the CSP script (section 5), and check `_headers` has the right `connect-src`.
10. **Deploy the web** to Cloudflare (Git connect or `wrangler deploy`, static files only). Attach the domain and add the DNS records from section 6.
11. **Smoke test:** open the site; send one message and watch Received → Sending → Sent; the mail arrives in your inbox; `npm run outbox:list` on the machine (`fly ssh console`) shows it as sent; check the browser console for CSP errors; run Lighthouse on the live URL.
12. **`TRUST_PROXY` test:** open the site from your phone on mobile data, and from the laptop on Wi-Fi. The visitor count must go up by **2**, not stay at 1. In the logs (`fly logs`), the line "TRUST_PROXY is false" must not appear.
13. **Rollback:** API: `fly releases`, then `fly deploy --image <previous image>`. Web: Cloudflare dashboard → Deployments → roll back. Migrations only move forward, so take a database backup or snapshot before any deploy that adds a migration.

### 8. What the owner must do himself

- Make the accounts: **Cloudflare** (free) and **Fly.io** (card needed for the $5 monthly allowance). For the backup: **Render** (card) and **Supabase** (free).
- Use a card with **international online payments** turned on. Expect a small foreign-currency fee from the bank. Check the first monthly charge goes through.
- Decide: **domain or not** (`.com` about $10 a year). If yes, buy it and keep it on Cloudflare DNS.
- Make the **Gmail app password** (or a Resend account plus domain check).
- Confirm `VISITOR_ACK` stays `false`.
- Say **"go"**, and enter or approve the secrets. Nothing is created, paid for or uploaded before that.

## Sources (all read 6 Dec 2026)

- Render pricing: https://render.com/pricing
- Render free tier (spin-down, 30-day database, blocked ports): https://render.com/docs/free
- Render SMTP change: https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports and https://render.com/articles/can-i-send-email-over-smtp-from-render
- Render regions: https://render.com/docs/regions
- Render `trust proxy` (community, not official): https://community.render.com/t/what-number-of-proxies-sit-in-front-of-an-express-app-deployed-on-render/35981
- Railway pricing: https://railway.com/pricing
- Railway SMTP rule: https://docs.railway.com/networking/outbound-networking
- Railway regions: https://docs.railway.com/reference/deployment-regions
- Fly.io pricing: https://docs.fly.io/about/pricing
- Fly.io 2026 price update: https://fly.io/pricing-update/
- Fly.io free plan: https://docs.fly.io/about/free-trial/
- Fly.io regions: https://docs.fly.io/reference/regions/
- Fly.io Managed Postgres: https://docs.fly.io/mpg
- Fly.io request headers: https://docs.fly.io/networking/request-headers
- Fly.io SMTP (community): https://community.fly.io/t/does-fly-io-allow-outgoing-emails-from-its-servers/22592
- Supabase pricing: https://supabase.com/pricing
- Supabase connections (IPv6 direct, session pooler, LISTEN): https://supabase.com/docs/guides/database/connecting-to-postgres
- Supabase pausing: https://supabase.com/docs/guides/platform/free-project-pausing
- Neon pricing: https://neon.com/pricing
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- Cloudflare Pages 404 / SPA behaviour: https://developers.cloudflare.com/pages/configuration/serving-pages/
- Cloudflare `_headers`: https://developers.cloudflare.com/pages/configuration/headers/
- Cloudflare Workers static files billing: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Cloudflare Pages → Workers: https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/
- Vercel pricing: https://vercel.com/pricing
- Netlify pricing: https://www.netlify.com/pricing/
- AWS Lightsail pricing: https://aws.amazon.com/lightsail/pricing/
- Oracle Always Free: https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm
- DigitalOcean droplets / SMTP block: https://www.digitalocean.com/pricing/droplets and https://docs.digitalocean.com/support/why-is-smtp-blocked/
- Hetzner 2026 price rises (left out: no India region, prices up twice in 2026): https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/
- Resend pricing and SMTP: https://resend.com/pricing and https://resend.com/docs/send-with-smtp
- Brevo free SMTP: https://www.brevo.com/free-smtp-server/
- Amazon SES pricing: https://aws.amazon.com/ses/pricing/
- Gmail SMTP settings and limits: https://developer.nylas.com/docs/cookbook/email/gmail-smtp-settings/ and https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace
- Cloudflare Registrar prices (third-party tracker, updated 5 Dec 2026): https://cfdomainpricing.com/
