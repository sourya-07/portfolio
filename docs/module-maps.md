# Module maps (owner idea, 5 Dec): a small abstract diagram of how each piece of work is built

One centre box ("core") with its tech line, and 4–6 boxes around it, each a title plus a short tech line, joined by lines with moving dots. A small caption: "How it's built — a sketch, not a screenshot." Words below are drafts from the approved content (nothing new is claimed); ELOKA and Eko work in general words only.

## Projects (one map per project page)

### Social Media Web App
- core: Platform core — React · Node.js · MongoDB
- Real-time posts — live feed · interactions
- Messaging — real-time chat
- Media — ImageKit uploads
- Notifications — Nodemailer
- Background jobs — Inngest
- App state — Redux Toolkit · React Router

### Food Delivery App
- core: Order API — Node.js · Express · PostgreSQL
- Phone app — React Native (Expo)
- Sign-in and roles — JWT · role-based access
- Menu and cart — 15+ REST APIs
- Order tracking — real-time status
- Dashboards — analytics

### NoteBase
- core: Answer API — FastAPI · PostgreSQL
- Notes app — React
- Semantic search — ChromaDB
- Reranking — cross-encoder
- Answers with citations — Groq (Llama 3)
- Sign-in — Supabase JWT
- Deploy — Docker

### ELOKA partner platform (18 modules, grouped so the map stays readable; the full list is on the page below it) — REMOVED BY OWNER 6 DEC
> Removed by owner 6 Dec: ELOKA is no longer a project, so this project map is not used. The ELOKA story map further down stays.

- core: Spring Boot core — Spring Modulith · MySQL
- Partner journey — onboarding · identity checks · eligibility · documents
- Field and agreement — network · field visit · e-signed agreement · payment
- Money — wallet · double-entry ledger · pricing
- Risk and limits — fraud limits · product limits
- Platform — tenants · sign-in · integrations · audit · operations
- Web app — Next.js · TypeScript

## Experience stories (a compact map, 3–5 boxes, only if it fits the card; no hover-only expansion — if it does not fit, leave it out of that card)

### Bank statements
- core: Scheduler — runs on its own
- Browser automation — Python · Playwright
- 6 portals — up to 17 accounts each
- Run tracker — where and why it failed

### Credentials
- core: 9-stage pipeline — runs unattended
- Reads the approval — email
- Creates the account — API platform
- Whitelists IPs — off-by-default switch
- Mails credentials — same thread, never twice

### Support replies
- core: Rule engine — deterministic
- Reads the ticket — cURL · raw HTTP · JSON · screenshot
- Finds every fault — one reply
- Rewrites wording — a model
- Fact guard — checks it again

### Dashboards
- core: One board — React · TypeScript
- Live monitoring — two pipelines
- Request timeline
- "Needs a person" — anything unsure
- Right-or-wrong marks — on every reply

### ELOKA
- core: Spring Boot core — 18 strict modules
- Partner journey
- Field and agreement
- Money and ledger
- Platform and audit
