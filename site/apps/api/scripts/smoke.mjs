// CI smoke check of the production build: run with `node --conditions=compiled`. Confirms that
// @portfolio/shared resolves to its compiled dist/ (not TypeScript source) and that the built app
// imports, the built worker loop and the outbox tools too. It never listens and never connects to a database.
const shared = import.meta.resolve("@portfolio/shared");
if (!shared.endsWith("/packages/shared/dist/index.js")) {
  throw new Error(`@portfolio/shared resolved to ${shared}, expected packages/shared/dist/index.js`);
}
const { createApp } = await import("../dist/app.js");
if (typeof createApp !== "function") throw new Error("dist/app.js does not export createApp");
const { createWorker } = await import("../dist/worker/loop.js");
if (typeof createWorker !== "function") throw new Error("dist/worker/loop.js does not export createWorker");
const { sweep, runRetentionIfDue } = await import("../dist/worker/maintenance.js");
if (typeof sweep !== "function" || typeof runRetentionIfDue !== "function") throw new Error("dist/worker/maintenance.js is incomplete");
const { createResendMailer } = await import("../dist/mail/resend.js");
if (typeof createResendMailer !== "function") throw new Error("dist/mail/resend.js does not export createResendMailer");
const { runOutboxList, runOutboxRequeue } = await import("../dist/tools/outbox.js");
if (typeof runOutboxList !== "function" || typeof runOutboxRequeue !== "function") throw new Error("dist/tools/outbox.js is incomplete");
console.log("api smoke: ok (shared from dist, built app, worker loop, housekeeping, resend transport and outbox tools import)");
