# Going live

Free terms below were read on **6 Dec 2026** from each host's own pages (links next to them). Terms change, so look again before you start. Nothing has been signed up for, deployed or uploaded.

## The easy part

**What "going live" means.** Right now the site only runs on your Mac. Going live puts it on the internet. Two parts go up:

1. **The pages** (what people see). Plain files.
2. **The API** (contact form, visitor count, like button, and the mail sender), with its database.

**The pick: $0 a month, nothing paid anywhere.** Your decision of 6 Dec 2026: one **Vercel** project holds both the pages and the API, on the free address `https://<name>.vercel.app`. The API lives at `/api` on that same address.

| Part | Where | Cost | What the free plan means (read 6 Dec 2026) |
| --- | --- | --- | --- |
| Pages and API | Vercel Hobby, API in Singapore (`sin1`) | $0 | Personal, non-commercial use only (a portfolio is fine). 1 million function calls, 4 hours of busy CPU and 100 GB of traffic a month; waiting for the database or for Resend does not count as CPU. Going over locks the project for 30 days, so the API is kept light. One region for the API. https://vercel.com/docs/plans/hobby , https://vercel.com/docs/limits , https://vercel.com/docs/functions/limitations |
| Database | Neon free Postgres, Singapore (`aws-ap-southeast-1`) | $0 | Sleeps after 5 minutes with no visitors (cannot be turned off on free), wakes in well under a second. https://neon.com/docs/introduction/plans |
| Mail | Resend free | $0 | 100 mails a day, 3,000 a month, over HTTPS. https://resend.com/docs/knowledge-base/account-quotas-and-limits |
| **Total** | | **$0** | No card, no trial, no add-ons. |

**What visitors get:**

- The pages, pictures, 3D and fonts come from Vercel's worldwide cache, at any hour. Files with a hash in their name are cached for a year; pages are checked again on each visit, so a new release shows at once.
- The API never "sleeps" for a minute like the old Render plan. When nobody has visited for a while, the first visitor's API call takes a little longer: the function starts (well under a second) and Neon wakes (well under a second). The page itself never waits for this: the visitor count is asked for as soon as the page is ready, so both wake up while the visitor looks at the top of the page, and the contact form is warm by the time they reach it. The count and heart stay hidden until real numbers come (never a fake number).
- The contact form shows **Received, Sending, Sent** as they really happen. The mail is sent right after the message is saved; if a send fails, the message stays saved and is tried again on a later visit.
- There is no "keep awake" pinger: Neon's free hours would not last the month, and it would break the $0 rule.

**Limits to know:**

- **Without your own domain, Resend can only mail your own address** (the one you signed up with), from `onboarding@resend.dev`. That is fine: only you get the "new message" mail. So the "thanks" mail to the visitor stays **off** (`VISITOR_ACK=false`).
- Vercel keeps the API's logs for 1 hour only on Hobby. Look at them soon after a test.
- Other Vercel addresses of the same project (the per-deploy preview links) show the site, but visits there are not counted and the heart does not work: only the main `https://<name>.vercel.app` address is allowed (`WEB_ORIGIN`).

### What only you can do

1. Make free accounts: **Vercel** (Hobby), **Neon**, **Resend**. No card needed.
2. Make the secrets yourself (step 4) and type them into Vercel when it asks. Never paste them into a chat or a file.
3. Say **"go"**.

### Optional, later (costs money, not part of the steps)

- Your own domain (about $8 to $11 a year). Then the visitor "thanks" mail could be turned on. Not needed.

### Run it on your Mac

- From `site/`: `npm run dev` (or `npm start`). Web on 5180, API on 5181.
- Install with `npm ci`. **Never `npm install` in this repo** (it removes the Mac rolldown binary).
- Locally no mail leaves the Mac: `MAIL_TRANSPORT=json` writes each mail as a file in `apps/api/mail-out/`.

---

## Work sheet ($0 Vercel path, after you say "go")

Do the steps in order. Commands run from `site/`. Never paste a secret into a chat or a file in the repo.

### 1. Before you start

- [ ] The three accounts exist (Vercel, Neon, Resend).
- [ ] `npm run ci` is green on the Mac.
- [ ] A project name picked: the site will be `https://<name>.vercel.app` (Vercel adds a suffix if the name is taken; use the address it gives you everywhere below).

### 2. Database: Neon (Singapore)

1. New project, region **AWS Asia Pacific (Singapore)** (`aws-ap-southeast-1`), next to the API's `sin1`.
2. Copy **both** connection strings (Dashboard, Connect; the "Connection pooling" switch gives the pooled one):
   - **pooled** (host ends in `-pooler`): for the live API, `DATABASE_URL` in Vercel. Many short-lived function instances share Neon's pooler instead of each holding its own connections. https://neon.com/docs/connect/connection-pooling
   - **direct** (no `-pooler`): for your Mac only (migrations, outbox tools, backups). The migration runner holds a lock that the pooler cannot keep.
   Keep `?sslmode=require` (and `channel_binding=require` if Neon adds it). Both are secrets.
3. Make the tables, from the Mac, with the **direct** string:

   ```sh
   DATABASE_URL='<neon direct url>' npm run db:migrate -w @portfolio/api
   ```

4. Give the database role a 5-second statement limit (the pooler does not let the API set it per connection). With the direct string, in `psql` (or Neon's SQL editor): `alter role <role in the url, e.g. neondb_owner> set statement_timeout = '5s';`

### 3. Mail: Resend

1. Make an API key ("Sending access" is enough). This is `RESEND_API_KEY`, a secret.
2. `OWNER_EMAIL` = the address you signed up to Resend with. `MAIL_FROM` = `Portfolio <onboarding@resend.dev>`. `VISITOR_ACK` stays `false`.

What happens on errors: a wrong or blocked key pauses sending and tries again every 5 minutes; any other refusal marks that mail failed at once (the message stays saved); "too many" or a Resend outage is retried with the usual waits.

### 4. Secrets

Make two fresh values on your Mac, they must differ:

```sh
openssl rand -hex 32
```

They are `TICKET_SECRET` and `IP_HMAC_SECRET`. Keep them in your password manager.

### 5. Vercel project, from the command line

No GitHub needed: the CLI uploads the code from the Mac and Vercel builds it (`site/.vercelignore` keeps every `.env` file, `node_modules` and old builds out of the upload). https://vercel.com/docs/cli/deploy

```sh
npx vercel login
npx vercel link            # from site/: "set up a new project", name it; the project root is site/
```

Then add each value for **Production** (the CLI asks for the value; it never lands in a file):

```sh
npx vercel env add DATABASE_URL production        # the Neon POOLED string
npx vercel env add WEB_ORIGIN production          # https://<name>.vercel.app  (exact, no trailing slash)
npx vercel env add VITE_SITE_URL production       # the same address (canonical links, share tags, sitemap)
npx vercel env add TICKET_SECRET production
npx vercel env add IP_HMAC_SECRET production
npx vercel env add MAIL_TRANSPORT production      # resend
npx vercel env add RESEND_API_KEY production
npx vercel env add OWNER_EMAIL production
npx vercel env add MAIL_FROM production           # Portfolio <onboarding@resend.dev>
```

Also add these two, so they hold even if Vercel ever stops passing `VERCEL=1`: `TRUST_PROXY` = `1` and `RATE_LIMIT_STORE` = `postgres`.

Everything else has the right default on Vercel (the API sees `VERCEL=1`): mail sent inline (`WORKER_MODE=inline`), rate limits counted in Postgres (`RATE_LIMIT_STORE=postgres`), a pool of 2 connections closed after 5 s idle, `TRUST_PROXY=1`, `VISITOR_ACK=false`. Do **not** set `VITE_API_URL`: the build sets it to empty itself, which means "the API is on this same address".

What `site/vercel.json` already says: install with `npm ci`, build with `npm run build:vercel`, API region `sin1`. The build writes the whole deployment into `.vercel/output` (Vercel's Build Output API): the pages, one security policy (CSP) per page with the same script hashes as before, HSTS and the other security headers, cache rules, the `/work/x` to `/work/x/` redirect, the 404 page, and the API as one function at `/api`. https://vercel.com/docs/build-output-api/v3

In the Vercel dashboard (Settings, Functions) check that the region shows **Singapore (sin1)** and that **Fluid compute** is on (the default for new projects). If `sin1` is not offered on Hobby, pick the closest region it offers and make the Neon project there too. https://vercel.com/docs/functions/configuring-functions/region

### 6. Deploy

```sh
npx vercel deploy --prod
```

It prints the address. A failed build changes nothing that is live. https://vercel.com/docs/frameworks/backend/express (background: the whole Express app is one function; static files never go through it)

### 7. Check the deploy (things only a real deploy can show)

1. `curl -sI https://<name>.vercel.app/` must show `Content-Security-Policy` (with `connect-src 'self'`), `Strict-Transport-Security: max-age=31536000`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-cache`. **No CSP header means Vercel served the plain files instead of the generated deployment**: then `site/vercel.json`'s `outputDirectory` was used as a fallback (the pages work, the API and headers do not); tell me.
2. `curl -sI https://<name>.vercel.app/assets/<any file>` shows `Cache-Control: public, max-age=31536000, immutable`.
3. `https://<name>.vercel.app/api/health` says `{"status":"ok"}`.
4. `https://<name>.vercel.app/work/<slug>` redirects to `/work/<slug>/`; an unknown address shows the 404 page with status 404 (`curl -sI .../nope`).
5. Open the browser console on `/` and on a `/work/<slug>/` page: **no CSP errors**.
6. If the build fails on `nodejs24.x`, change `runtime` to `nodejs22.x` in `site/scripts/vercel-output.mjs` and deploy again.

### 8. Smoke test

- [ ] Home and each `/work/<slug>/` open; the count and heart appear.
- [ ] Send a test message: Received, Sending, Sent. The mail arrives at `OWNER_EMAIL` (check spam).
- [ ] From the Mac: `DATABASE_URL='<neon direct url>' npm run outbox:list -w @portfolio/api` shows it sent, nothing dead.
- [ ] The like button works (press twice to undo).
- [ ] Wait 10 minutes (Neon sleeps), open the site again: the count appears within about a second or two; nothing else waits.
- [ ] Lighthouse on the live address.

### 9. TRUST_PROXY check

Open the site from your phone on mobile data, then from the laptop on Wi-Fi. The visitor count must go up by **2**. Vercel writes `X-Forwarded-For` itself with the visitor's address (a visitor cannot fake it), so `TRUST_PROXY=1` (the Vercel default) should be right. I could not test this without a real deploy: if the count stays at 1, tell me (the fix is a different `TRUST_PROXY` value, or reading Vercel's `x-real-ip`).

### 10. Backups, roll back, take down

- **Backups:** Neon free keeps a short history to restore from. Before any release with a new migration: `pg_dump '<neon direct url>' > ~/portfolio-backup-$(date +%F).sql`.
- **New release:** `npm run ci`, then (if there is a new migration) `DATABASE_URL='<neon direct url>' npm run db:migrate -w @portfolio/api`, then `npx vercel deploy --prod`.
- **Roll back:** `npx vercel rollback` (or the dashboard, Deployments, the earlier one, "Instant Rollback"). Migrations only go forward: to undo one, restore the dump or write a new migration.
- **A mail failed for good:** `DATABASE_URL='<neon direct url>' npm run outbox:requeue -w @portfolio/api -- <id>` (or `-- --all-dead`). It goes on the next visit.
- **Take down:** delete the Vercel project (dashboard, Settings, Advanced), the Neon project and the Resend API key.

---

## Other free ways (kept, not the pick)

- **Cloudflare Pages + Render free + Neon:** still built and documented in `site/deploy/README.md` (`render.yaml`). The web build still writes Cloudflare's `_headers`. Build with `VITE_API_URL=https://<name>.onrender.com`; the API sleeps after 15 minutes and the first visit then waits about a minute. Use Neon's **direct** string there.
- `site/deploy/fly.toml` and the `Dockerfile` are for a paid always-on host: not part of the $0 plan.

Full comparison and every source: `docs/HOSTING-OPTIONS.md`.
