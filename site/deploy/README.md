# Deploy files (nothing here deploys by itself)

Plan, steps and secrets: `../../docs/GOING-LIVE.md`. Run everything from `site/`.

| File | For |
| --- | --- |
| `../vercel.json`, `../.vercelignore`, `../scripts/vercel-output.mjs` | **Main path, $0:** pages and API in one Vercel Hobby project (API at `/api`, same origin) |
| `render.yaml` | Alternative, $0: the API on Render's free web service (Blueprint), pages on Cloudflare Pages |
| `Dockerfile`, `fly.toml`, `.dockerignore` | A paid always-on host (Fly.io); not part of the $0 plan |

## Vercel (main path, $0): Vercel Hobby + Neon free + Resend free

`npm run build:vercel` (what Vercel runs, see `../vercel.json`) builds everything with `VITE_API_URL` set to
empty (the web app then calls relative `/api/...` paths and its CSP allows `connect-src 'self'` only), then
`scripts/vercel-output.mjs` writes `.vercel/output` in Vercel's Build Output API form, which Vercel deploys as is:

- `config.json`: the routes from `apps/web/build/vercel-config.json`, written by the web build's CSP step
  (`apps/web/scripts/vercel-config.mjs`): `/api` and `/api/*` to the function first; `/work/x` redirected (308)
  to `/work/x/` like Cloudflare; the shared security headers (HSTS included); `immutable` caching for `/assets/*`
  and `/fonts/*`, `no-cache` for the rest; each page's own CSP (same hashes as `_headers`), the 404 page's CSP on
  every other path; a miss gets `/404.html` with status 404. The generator checks Vercel's 2,048-route limit and
  its own header-size caps, and falls back to one policy holding every hash if per-page routes would not fit.
- `static/`: `apps/web/build/client` without Cloudflare's `_headers`.
- `functions/api.func/`: the API (`apps/api/src/vercel.ts`) bundled by `apps/api/scripts/bundle-vercel.mjs` into
  one ES module (about 1 MB, no `node_modules`; nodemailer split off and loaded only for SMTP/json), with
  `.vc-config.json` (Node 24, `maxDuration` 60 s, the region from `vercel.json`, Vercel's request helpers off).

Why the headers are not in `vercel.json`: the script hashes change with each build and `vercel.json` is read
before the build runs. Why no `api/` folder: Vercel's own TypeScript build would load `@portfolio/shared` from its
TypeScript source at run time; the bundle resolves it at build time and starts faster.

On Vercel (`VERCEL=1`) the API defaults to `WORKER_MODE=inline` (mail sent after the response under the request's
`waitUntil`), `RATE_LIMIT_STORE=postgres` (one count across instances), `DB_POOL_MAX=2`, `DB_IDLE_TIMEOUT_MS=5000`
and `TRUST_PROXY=1`, and refuses `MAIL_TRANSPORT=json`. `DATABASE_URL` is Neon's **pooled** string; migrations run
from the Mac with the **direct** one. Deploy with the CLI, no Git needed:

    npx vercel link
    npx vercel env add DATABASE_URL production      # and the others listed in GOING-LIVE.md step 5
    npx vercel deploy --prod

Local check of the output without deploying: `npm run build:vercel`, then look in `.vercel/output` (git-ignored).

## Alternative: pages on Cloudflare Pages (static, free)
`_headers` and `404.html` are written by the web build itself: `npm run build -w @portfolio/web` ends with
`seo.mjs` then `scripts/csp.mjs`, which hashes every inline script of every built page into a per-page CSP
(its `connect-src` is the origin of `VITE_API_URL`). Build with the final addresses set first:

    VITE_API_URL=https://<api origin> VITE_SITE_URL=https://<pages origin> npm run build -w @portfolio/web

`VITE_API_WAKE_MS` (optional, default `90000`) is how long the form and the counter wait for a sleeping API.
Upload `apps/web/build/client` whole (HTML and `_headers` in the same upload), e.g.
`npx wrangler pages deploy apps/web/build/client --project-name <name>`. Check `npm run release-check -w @portfolio/web`.

## Alternative API, $0: Render free + Neon free + Resend free (`render.yaml`)
1. Neon: make a project in **AWS Asia Pacific (Singapore)**, copy the **direct** connection string (host
   without `-pooler`). Keep its `sslmode=require`.
2. Resend: make an API key (sending access). Without a verified domain it sends only to your own address,
   from `onboarding@resend.dev`: that is enough for the owner mail. Keep `VISITOR_ACK=false` until a domain is verified.
3. Render needs the repository on GitHub or GitLab (private is fine). Render: New > Blueprint, pick it, set
   **Blueprint Path** to `deploy/render.yaml`, fill in the secrets it asks for (`DATABASE_URL`, `WEB_ORIGIN`,
   `TICKET_SECRET`, `IP_HMAC_SECRET`, `RESEND_API_KEY`, `OWNER_EMAIL`, `MAIL_FROM`).
4. The build installs, compiles and runs the migrations; the start runs `npm run start -w @portfolio/api`.
5. `curl https://<name>.onrender.com/api/health` gives `{"status":"ok"}` (the first call after a sleep takes about a minute).

How it copes with sleeping (`WORKER_MODE=inline`): no LISTEN connection and no timer. Each message is stored
with its outbox row, the API answers `202`, then sends the mail from the same process. A failed send waits its
backoff and goes on the first request after it is due (or on the next start). The outbox tools run from your
Mac against the Neon direct URL: `DATABASE_URL=<neon url> npm run outbox:list -w @portfolio/api`.

## Paid, always awake (not part of the $0 plan): Fly.io, Singapore
    cp deploy/.dockerignore .dockerignore
    fly launch --no-deploy --copy-config --config deploy/fly.toml --region sin   # rename the app in fly.toml
    # create Fly Managed Postgres (Developer, sin) and attach it -> DATABASE_URL
    fly secrets set TICKET_SECRET=$(openssl rand -hex 32) IP_HMAC_SECRET=$(openssl rand -hex 32) WEB_ORIGIN=... \
      SMTP_HOST=... SMTP_PORT=587 SMTP_SECURE=false SMTP_USER=... SMTP_PASS=... OWNER_EMAIL=... MAIL_FROM=...
    fly deploy --config deploy/fly.toml --dockerfile deploy/Dockerfile
    fly scale count 1        # rate limits are in memory: exactly one machine
    curl https://<app>.fly.dev/api/health

`fly.toml` keeps `WORKER_MODE=listen` with `WORKER_IN_SERVER=true` (the worker loop, woken by LISTEN). The release
command runs the forward-only migrations before each release. `MAIL_TRANSPORT=resend` with `RESEND_API_KEY` works here too.
