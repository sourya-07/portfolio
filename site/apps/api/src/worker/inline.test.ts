// WORKER_MODE=inline against the real portfolio_test database: the server sends right after the message is
// stored (no LISTEN, no timer), the tracker shows the true stages, and a failed or held row is retried on a
// later request or on the next start, with the usual backoff and caps.
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type pg from "pg";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { setSendingPaused } from "../health-state.ts";
import { createMailer } from "../mail/transport.ts";
import { issueTicket } from "../security.ts";
import { silentLogger, testClock, testConfig, testDatabaseUrl, TICKET_SECRET, useTestDatabase } from "../test/helpers.ts";
import { createTestMailer, FAIL, type TestMailer } from "../test/mail.ts";
import { insertMessage, insertSent, makeDue, outboxRow, VISITOR, waitFor } from "../test/outbox.ts";
import { createWorker, type Worker, type WorkerOptions } from "./loop.ts";
import { OWNER_BACKOFF_SECONDS } from "./send.ts";

const db = useTestDatabase();
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const MAIL = testConfig().mail;

const workers: Worker[] = [];
afterEach(async () => {
  for (const w of workers.splice(0)) await w.stop();
  setSendingPaused(false);
});

function inlineSender(mailer: TestMailer | ReturnType<typeof createMailer>, over: Partial<WorkerOptions> = {}): Worker {
  const w = createWorker({
    mode: "inline",
    pool: db(),
    mailer,
    mail: MAIL,
    logger: silentLogger(),
    visitorAck: false,
    caps: { ownerNotify: 50, visitorAck: 20 },
    retentionMonths: 12,
    ...over,
  });
  workers.push(w);
  return w;
}

function appWith(sender: Worker, env: Record<string, string> = {}) {
  const clock = testClock();
  const app = createApp({ config: testConfig(env), pool: db(), logger: silentLogger(), now: clock.now, sender });
  return { app, clock };
}

async function post(app: ReturnType<typeof createApp>, clock: ReturnType<typeof testClock>): Promise<{ id: string; token: string; outboxId: string }> {
  const res = await request(app)
    .post("/api/contact")
    .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000) })
    .expect(202);
  const { id, token } = res.body as { id: string; token: string };
  const { rows } = await db().query<{ id: string }>("select id from email_outbox where message_id = $1 and kind = 'owner_notify'", [id]);
  return { id, token, outboxId: rows[0]!.id };
}

async function stage(app: ReturnType<typeof createApp>, id: string, token: string): Promise<string> {
  const res = await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200);
  return (res.body as { stage: string }).stage;
}

/** LISTEN backends on portfolio_test opened by this role, other than our own connection. */
async function listenBackends(pool: pg.Pool): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(
    `select count(*)::int as n from pg_stat_activity
      where datname = 'portfolio_test' and usename = current_user and pid <> pg_backend_pid() and query ilike 'listen%'`,
  );
  return rows[0]!.n;
}

describe("inline: send after store", () => {
  it("POST /api/contact answers 202 at once, then the mail goes from the same process; the tracker shows sending, then sent", async () => {
    const mailer = createTestMailer([{ delayMs: 300, then: "ok" }]);
    const sender = inlineSender(mailer);
    const { app, clock } = appWith(sender);
    const { id, token, outboxId } = await post(app, clock);

    // The 202 does not wait for the send; while the send is on its way the true stage is "sending".
    await waitFor(() => mailer.calls.length === 1, 2_000, "the inline send to start");
    expect(await stage(app, id, token)).toBe("sending");
    await waitFor(async () => (await outboxRow(db(), outboxId)).status === "sent", 3_000, "the row to be sent");
    expect(await stage(app, id, token)).toBe("sent");
    expect(mailer.sent.map((s) => s.outboxId)).toEqual([outboxId]);
  });

  it("with the real json transport: exactly one mail file; no LISTEN connection and no timer", async () => {
    const dir = await mkdtemp(join(tmpdir(), "portfolio-inline-mail-"));
    const config = testConfig({ DATABASE_URL: testDatabaseUrl(), MAIL_TRANSPORT: "json", MAIL_OUT_DIR: dir });
    const mailer = createMailer(config.mail);
    try {
      const sender = inlineSender(mailer);
      await sender.start();
      expect(sender.listening()).toBe(false);
      expect(await listenBackends(db())).toBe(0);
      const { app, clock } = appWith(sender);
      const { outboxId } = await post(app, clock);
      await waitFor(async () => (await outboxRow(db(), outboxId)).status === "sent", 3_000, "the row to be sent");
      expect(await readdir(dir)).toHaveLength(1);
      expect(await listenBackends(db())).toBe(0);
    } finally {
      mailer.close();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("a trap hit stores nothing and sends nothing", async () => {
    const mailer = createTestMailer();
    const sender = inlineSender(mailer);
    const { app, clock } = appWith(sender);
    await request(app)
      .post("/api/contact")
      .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000), website_url_confirm: "x" })
      .expect(202);
    await sleep(100);
    expect(mailer.calls).toHaveLength(0);
  });
});

describe("inline: retries without a timer", () => {
  it("a temporary failure waits its backoff (tracker: delayed); the first request after it is due sends it", async () => {
    const clock = testClock();
    const mailer = createTestMailer([FAIL.refused()]);
    const sender = inlineSender(mailer, { now: clock.now });
    const app = createApp({ config: testConfig(), pool: db(), logger: silentLogger(), now: clock.now, sender });
    const { id, token, outboxId } = await post(app, clock);
    await waitFor(async () => (await outboxRow(db(), outboxId)).attempts === 1 && (await outboxRow(db(), outboxId)).status === "pending", 3_000, "the failed try");
    const failed = await outboxRow(db(), outboxId);
    expect(failed.due_in).toBeGreaterThan(OWNER_BACKOFF_SECONDS[0] - 5);
    expect(await stage(app, id, token)).toBe("delayed");

    // Not due yet: a request runs the housekeeping and drain, but claims nothing.
    clock.advance(31_000);
    await request(app).get("/api/stats").expect(200);
    await sleep(150);
    expect(mailer.calls).toHaveLength(1);

    // Due now (stands in for waiting out the minute): the next request sends it.
    await makeDue(db());
    clock.advance(31_000);
    await request(app).get("/api/stats").expect(200);
    await waitFor(async () => (await outboxRow(db(), outboxId)).status === "sent", 3_000, "the retry on a later request");
    expect(await stage(app, id, token)).toBe("sent");
    expect(mailer.calls).toHaveLength(2);
  });

  it("nudge() runs at most once per interval, and never for the health check", async () => {
    const clock = testClock();
    const mailer = createTestMailer();
    const sender = inlineSender(mailer, { now: clock.now, nudgeEveryMs: 30_000 });
    const app = createApp({ config: testConfig(), pool: db(), logger: silentLogger(), now: clock.now, sender });
    await request(app).get("/api/stats").expect(200); // the first nudge ticks
    await sleep(150); // let that tick finish (it finds nothing)
    await insertMessage(db());
    await request(app).get("/api/stats").expect(200); // within 30 s: no tick
    await sleep(150);
    expect(mailer.calls).toHaveLength(0);
    clock.advance(30_000);
    await request(app).get("/api/health").expect(200); // the health check never nudges
    await request(app).get("/api/health/").expect(200); // not with a trailing slash either
    await sleep(150);
    expect(mailer.calls).toHaveLength(0);
    await request(app).get("/api/stats").expect(200);
    await waitFor(() => mailer.sent.length === 1, 2_000, "the nudge after the interval");
  });

  it("a row held by the cap goes on a later request once the window frees", async () => {
    const clock = testClock();
    await insertSent(db(), "owner_notify", 2, 23);
    const mailer = createTestMailer();
    const sender = inlineSender(mailer, { now: clock.now, caps: { ownerNotify: 2, visitorAck: 0 } });
    const app = createApp({ config: testConfig({ CAP_OWNER_24H: "2" }), pool: db(), logger: silentLogger(), now: clock.now, sender });
    const { outbox } = await insertMessage(db());
    await sender.kick();
    expect((await outboxRow(db(), outbox.owner_notify!)).status).toBe("pending");
    // The window frees (the two sent rows age past 24 hours).
    await db().query("update email_outbox set sent_at = now() - interval '25 hours' where status = 'sent'");
    clock.advance(31_000);
    await request(app).get("/api/stats").expect(200);
    await waitFor(async () => (await outboxRow(db(), outbox.owner_notify!)).status === "sent", 3_000, "the held row");
    expect((await outboxRow(db(), outbox.owner_notify!)).attempts).toBe(1);
  });

  it("on start: pending rows go, and a row stuck in sending by a previous run is taken back", async () => {
    const waiting = await insertMessage(db());
    const stuck = await insertMessage(db());
    await db().query("update email_outbox set status = 'sending', attempts = 1, locked_at = now() - interval '3 minutes' where id = $1", [
      stuck.outbox.owner_notify,
    ]);
    const mailer = createTestMailer();
    const sender = inlineSender(mailer);
    await sender.start();
    expect((await outboxRow(db(), waiting.outbox.owner_notify!)).status).toBe("sent");
    // The stuck row is back to pending, waiting the backoff for its attempt (no tight loop).
    expect(await outboxRow(db(), stuck.outbox.owner_notify!)).toMatchObject({ status: "pending", last_error_code: "sweep:stuck" });
    expect(mailer.sent.map((s) => s.outboxId)).toEqual([waiting.outbox.owner_notify]);
  });

  it("while sending is paused, a kick claims nothing until the 5-minute retry", async () => {
    const clock = testClock();
    const mailer = createTestMailer([FAIL.auth()]);
    const sender = inlineSender(mailer, { now: clock.now });
    await insertMessage(db());
    await sender.kick();
    expect(mailer.calls).toHaveLength(1);
    await insertMessage(db());
    await sender.kick();
    expect(mailer.calls).toHaveLength(1);
    await makeDue(db());
    clock.advance(300_000);
    await sender.kick();
    await waitFor(() => mailer.sent.length === 2, 2_000, "both after the pause");
  });
});
