# Phase 10 — Going live: options for the owner (builder: Sonnet, medium) — STOPS AT STOP 4

Read first: `PLAN.md` Part 2 rules 0.1–0.12 (no deploy, no spending, no sign-up, no upload without the owner's yes), **section 5.3 (hosting needs)**, section 5.2 (`trust proxy`, one-process mode, outbound SMTP, `LISTEN` needs a direct connection), section 7. All under `/Users/souryagupta/Desktop/Portfolio/`. Read `site/apps/api/README.md` and `site/.env.example`.

**Nothing is deployed, bought, signed up for or uploaded in this phase.** It only prepares the decision.

## Build

1. `docs/GOING-LIVE.md`, in short plain words (the owner reads it):
   - **Hosting options**: three to five options for the static web build and three to five for the API + Postgres (or one host for both), each with: monthly price on today's date (check the provider's own pricing page; give the URL and the date), whether the Node process stays on or sleeps, whether Postgres allows a direct connection for `LISTEN`, whether outbound SMTP (ports 587/465) is allowed, region near India, and the free tier limits. Mark one recommended pick per part with the reason. Company servers are never an option.
   - **Domain**: where to buy, typical yearly price for `.dev`, `.com`, `.in`, and the DNS records needed.
   - **Real mailbox**: how the owner's SMTP sending would work (an app password for his own mailbox, or a transactional mail provider with its free tier), with the steps he would do himself and the env values that change (`MAIL_TRANSPORT`, SMTP host/port/user/pass, `MAIL_FROM`, SPF/DKIM records).
   - **Environment**: every variable for production with what it should be (`WEB_ORIGIN`, `VITE_API_URL`, `SITE_URL`, `TRUST_PROXY` for the chosen host, secrets generated fresh with `openssl rand -hex 32`, `VISITOR_ACK=false`), and the security headers list from 9c.
   - **Steps after "go"**: a numbered checklist for the deploy itself, smoke tests (send one message end to end, check `/api/health`, run Lighthouse on the live URL), and how to roll back.
2. A `site/deploy/` folder with ready, unused config only if a pick is clear (e.g. a static-host headers file and a `Dockerfile` or start script for the API) — no credentials, nothing that contacts a provider.

## Checks you run

- Every price has a source URL and the date it was read.
- `npm run ci` still green if anything in `site/` changed.

## Report back (short)

The recommended picks with monthly cost; what the owner must do himself; the path of `docs/GOING-LIVE.md`. Then the orchestrator stops at **Stop 4** and asks the owner.
