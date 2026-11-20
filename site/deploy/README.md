# Deploy files (nothing here deploys by itself)

Plan, steps and secrets: `../../docs/GOING-LIVE.md`. Run everything from `site/`.

| File | For |
| --- | --- |
| `render.yaml` | **Main path, $0:** the API on Render's free web service (Blueprint) |
| `Dockerfile`, `fly.toml`, `.dockerignore` | Paid path (about $4 a month): the API on Fly.io, always awake |

## Pages (Cloudflare Pages, static, free)
`_headers` and `404.html` are written by the web build itself: `npm run build -w @portfolio/web` ends with
`seo.mjs` then `scripts/csp.mjs`, which hashes every inline script of every built page into a per-page CSP
(its `connect-src` is the origin of `VITE_API_URL`). Build with the final addresses set first:

    VITE_API_URL=https://<api origin> VITE_SITE_URL=https://<pages origin> npm run build -w @portfolio/web

`VITE_API_WAKE_MS` (optional, default `90000`) is how long the form and the counter wait for a sleeping API.
Upload `apps/web/build/client` whole (HTML and `_headers` in the same upload), e.g.
`npx wrangler pages deploy apps/web/build/client --project-name <name>`. Check `npm run release-check -w @portfolio/web`.

## API, $0: Render free + Neon free + Resend free (`render.yaml`)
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

## API, paid and always awake: Fly.io, Singapore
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
