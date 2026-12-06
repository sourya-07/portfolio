// CI smoke check of the production build: run with `node --conditions=compiled`. Confirms that
// @portfolio/shared resolves to its compiled dist/ (not TypeScript source) and that the built app
// imports, the built worker loop and the outbox tools too. Then the Vercel function bundle (dist/vercel/index.mjs):
// its size, how long it takes to import (the cold start's module part), and one real request (a CORS preflight,
// which needs no database) through it on 127.0.0.1:5187. It never connects to a database.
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

// The Vercel function bundle.
const { statSync, readdirSync } = await import("node:fs");
const { createServer } = await import("node:http");
const bundleDir = new URL("../dist/vercel/", import.meta.url);
const entryBytes = statSync(new URL("index.mjs", bundleDir)).size;
const allBytes = readdirSync(bundleDir).reduce((n, f) => n + statSync(new URL(f, bundleDir)).size, 0);
/** The function's code must stay small for a fast cold start (Vercel's own limit is far larger: 250 MB). */
const MAX_ENTRY_BYTES = 2 * 1024 * 1024;
if (entryBytes > MAX_ENTRY_BYTES) throw new Error(`dist/vercel/index.mjs is ${entryBytes} bytes, over ${MAX_ENTRY_BYTES}`);
// The configuration is read on the first request, so it can be set after the import.
Object.assign(process.env, {
  VERCEL: "1",
  NODE_ENV: "production",
  DATABASE_URL: "postgres://smoke@127.0.0.1:1/none",
  WEB_ORIGIN: "https://smoke.example",
  TICKET_SECRET: "smoke-ticket-secret-0123456789abcdef012345",
  IP_HMAC_SECRET: "smoke-ip-secret-0123456789abcdef0123456789ab",
  OWNER_EMAIL: "owner@example.com",
  MAIL_FROM: "Portfolio <onboarding@resend.dev>",
  MAIL_TRANSPORT: "resend",
  RESEND_API_KEY: "re_smoke_not_a_key",
});
const t0 = performance.now();
const fn = (await import("../dist/vercel/index.mjs")).default;
const importMs = Math.round(performance.now() - t0);
if (typeof fn !== "function") throw new Error("dist/vercel/index.mjs has no default handler");
const server = createServer(fn);
await new Promise((resolve, reject) => server.once("error", reject).listen(5187, "127.0.0.1", resolve));
try {
  const t1 = performance.now();
  const res = await fetch("http://127.0.0.1:5187/api/contact", { method: "OPTIONS", headers: { Origin: "https://smoke.example" } });
  const firstMs = Math.round(performance.now() - t1);
  if (res.status !== 204 || res.headers.get("access-control-allow-origin") !== "https://smoke.example") {
    throw new Error(`the bundled function answered a preflight with ${res.status}`);
  }
  console.log(
    `api smoke: vercel bundle ${Math.round(entryBytes / 1024)} kB entry (${Math.round(allBytes / 1024)} kB with lazy chunks), ` +
      `import ${importMs} ms, first request (app made) ${firstMs} ms`,
  );
} finally {
  server.close();
}
console.log("api smoke: ok (shared from dist, built app, worker loop, housekeeping, resend transport, outbox tools, vercel bundle)");
