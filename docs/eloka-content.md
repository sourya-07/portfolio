# ELOKA content (owner-approved wording choices, 5 Dec)

## Experience story card (replaces the `text` of the ELOKA story; title and chips unchanged)
ELOKA lets a business offer financial services such as money transfer (DMT) and bill payments (BBPS) under its own brand. I build its partner platform: one Spring Boot service split into 18 strict modules, covering sign-up, identity checks, credit eligibility, a staff review console, field visits, e-signed agreements, payments and a double-entry ledger, with privacy built in from the first step.

## New 4th project (after NoteBase; project cards become 01 / 04) — REMOVED BY OWNER 6 DEC
> Removed by owner 6 Dec ("Do not include Eloka in the project"): ELOKA is not a project on the site or the demo. The Experience story above stays. Kept here for the record only.

slug: eloka
title: ELOKA partner platform
short: ELOKA
tags: Java · Spring Boot · Next.js · TypeScript · MySQL
what: The partner platform behind ELOKA, a white-label portal for money transfer, bill payments and more: one Spring Boot service split into 18 strict modules.
built:
- Built the partner journey end to end: sign-up, identity checks, credit eligibility, a staff review console, field visits, e-signed agreements and payment.
- Kept the 18 modules strictly apart with Spring Modulith, each behind a small public API, with every outside provider behind its own adapter and a test fake.
- Built privacy and money safety in from the first step: encrypted personal data, a hash-chained audit trail, a double-entry ledger and second-person approval, covered by 650+ tests.
modules (new field, shown on the project page as a list; [name, line]):
- Tenants — each partner brand's settings, domains and enabled services.
- Sign-in — mobile OTP; only a hash of each session is stored.
- Onboarding — the guided application, its steps and status.
- Identity checks — PAN and Aadhaar; only the last 4 Aadhaar digits ever arrive.
- Eligibility — credit-score check; only the score and outcome are kept.
- Documents — uploads checked by their content, images stripped of metadata, PDFs scanned for malware.
- Network — states, districts and which coordinator covers each.
- Field visit — the coordinator's visit to the partner's shop.
- Agreement — drawn up automatically and signed with Aadhaar eSign.
- Payment — the partner pays the fee and reports it with proof.
- Wallet — set up automatically, with safe retries.
- Ledger — double-entry money records, never edited, only reversed.
- Pricing and commission — versioned tables, approved by a second person.
- Fraud limits — rules that flag or block risky transactions.
- Product limits — what each partner may offer, and up to how much.
- Integrations — each outside provider behind its own adapter, with a test fake.
- Audit — an append-only trail with a hash chain.
- Operations — the one-off database migration job and the first staff account setup.
stack: Java 25, Spring Boot, Spring Modulith, MySQL, Next.js, TypeScript
links: none (private work project) — show a short line "Private work project; code not public." instead of link buttons.
art: new "eloka" card art in the same style as the other three (no real screenshots of the product: it is private).

Rule: ELOKA in general words only; nothing from its internal requirement docs.
