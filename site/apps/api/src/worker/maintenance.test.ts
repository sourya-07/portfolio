// The sweep (PLAN.md section 5.2 step 7) and retention (step 10) against portfolio_test, and the
// worker tick that runs them before draining.
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { setSendingPaused } from "../health-state.ts";
import { captureLogger, silentLogger, testConfig, testDatabaseUrl, useTestDatabase } from "../test/helpers.ts";
import { createTestMailer } from "../test/mail.ts";
import { insertMessage, outboxRow, VISITOR, waitFor } from "../test/outbox.ts";
import { claimNext } from "./claim.ts";
import { createWorker, type Worker } from "./loop.ts";
import { housekeeping, RETENTION_KEY, runRetentionIfDue, sweep, SWEEP_ACK_OFF_CODE, SWEEP_STUCK_CODE } from "./maintenance.ts";
import { OWNER_BACKOFF_SECONDS, OWNER_MAX_ATTEMPTS, sendClaimed } from "./send.ts";

const db = useTestDatabase();

afterEach(() => {
  setSendingPaused(false);
});

/** Put a row in 'sending', locked `secondsAgo` seconds ago, with `attempts` used. */
async function stuck(id: string, secondsAgo: number, attempts: number, lastErrorCode: string | null = null): Promise<void> {
  await db().query(
    `update email_outbox set status = 'sending', locked_at = now() - make_interval(secs => $2), attempts = $3, last_error_code = $4
      where id = $1`,
    [id, secondsAgo, attempts, lastErrorCode],
  );
}

async function health(): Promise<string> {
  // A fresh app each time, so the 5-second health cache never hides a change.
  const app = createApp({ config: testConfig(), pool: db(), logger: silentLogger() });
  return ((await request(app).get("/api/health")).body as { status: string }).status;
}

describe("sweep", () => {
  it("the attempt limit is the worker's own constant (9: the first try and one after each of the 8 waits)", () => {
    expect(OWNER_MAX_ATTEMPTS).toBe(9);
  });

  it("a stuck owner_notify (locked 3 min ago, attempts 2) → pending, attempt kept, waits its backoff, error code sweep:stuck", async () => {
    const { outbox } = await insertMessage(db());
    await stuck(outbox.owner_notify!, 180, 2);
    const r = await sweep(db(), { visitorAck: false });
    expect(r).toEqual({ requeued: [outbox.owner_notify], dead: [], cancelled: 0 });
    const row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "pending", attempts: 2, locked_at: null, dead_at: null, last_error_code: SWEEP_STUCK_CODE });
    // The wait after a second attempt: 5 minutes.
    expect(row.due_in).toBeGreaterThan(OWNER_BACKOFF_SECONDS[1] - 3);
    expect(row.due_in).toBeLessThanOrEqual(OWNER_BACKOFF_SECONDS[1]);
  });

  it("a stuck owner_notify with attempts 8 still has one left → pending", async () => {
    const { outbox } = await insertMessage(db());
    await stuck(outbox.owner_notify!, 180, OWNER_MAX_ATTEMPTS - 1);
    await sweep(db(), { visitorAck: false });
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "pending", attempts: 8 });
  });

  it("a stuck owner_notify with attempts 9 (OWNER_MAX_ATTEMPTS) → dead with dead_at", async () => {
    const { outbox } = await insertMessage(db());
    await stuck(outbox.owner_notify!, 180, OWNER_MAX_ATTEMPTS);
    const r = await sweep(db(), { visitorAck: false });
    expect(r.dead).toEqual([outbox.owner_notify]);
    const row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "dead", attempts: 9, last_error_code: SWEEP_STUCK_CODE });
    expect(row.dead_at).toBeInstanceOf(Date);
    expect(await health()).toBe("degraded");
  });

  it("a stuck visitor_ack → dead, even on its first attempt (a visitor never gets the same mail twice)", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["visitor_ack"] });
    await stuck(outbox.visitor_ack!, 180, 1);
    await sweep(db(), { visitorAck: true });
    const row = await outboxRow(db(), outbox.visitor_ack!);
    expect(row).toMatchObject({ status: "dead", attempts: 1, last_error_code: SWEEP_STUCK_CODE });
    expect(row.dead_at).toBeInstanceOf(Date);
  });

  it("a row locked 1 minute ago is untouched", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    await stuck(outbox.owner_notify!, 60, 2);
    await stuck(outbox.visitor_ack!, 60, 1);
    const before = await outboxRow(db(), outbox.owner_notify!);
    expect(await sweep(db(), { visitorAck: true })).toEqual({ requeued: [], dead: [], cancelled: 0 });
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "sending", attempts: 2, locked_at: before.locked_at, last_error_code: null });
    expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "sending", attempts: 1, dead_at: null });
  });

  it("pending acks are cancelled when the switch is off, and left alone when it is on; other statuses are untouched", async () => {
    const pending = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    const sent = await insertMessage(db(), { kinds: ["visitor_ack"] });
    await db().query("update email_outbox set status = 'sent', sent_at = now() where id = $1", [sent.outbox.visitor_ack]);

    expect((await sweep(db(), { visitorAck: true })).cancelled).toBe(0);
    expect((await outboxRow(db(), pending.outbox.visitor_ack!)).status).toBe("pending");

    expect((await sweep(db(), { visitorAck: false })).cancelled).toBe(1);
    expect(await outboxRow(db(), pending.outbox.visitor_ack!)).toMatchObject({ status: "cancelled", dead_at: null, last_error_code: SWEEP_ACK_OFF_CODE });
    expect((await outboxRow(db(), pending.outbox.owner_notify!)).status).toBe("pending");
    expect((await outboxRow(db(), sent.outbox.visitor_ack!)).status).toBe("sent");
  });

  it("a row taken back after a config error loses the config: code, so health does not stay degraded", async () => {
    const { outbox } = await insertMessage(db());
    await db().query("update email_outbox set last_error_code = 'config:EAUTH:535' where id = $1", [outbox.owner_notify]);
    expect(await health()).toBe("degraded");
    await stuck(outbox.owner_notify!, 180, 1, "config:EAUTH:535");
    await sweep(db(), { visitorAck: false });
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "pending", last_error_code: SWEEP_STUCK_CODE });
    expect(await health()).toBe("ok");
  });

  it("the worker's late finish after a sweep changes nothing (the conditional finish)", async () => {
    const { outbox } = await insertMessage(db());
    const row = (await claimNext(db()))!;
    await db().query("update email_outbox set locked_at = locked_at - interval '3 minutes' where id = $1", [row.id]);
    await sweep(db(), { visitorAck: false });
    const out = await sendClaimed({ pool: db(), mailer: createTestMailer(), mail: testConfig().mail, logger: silentLogger() }, row);
    expect(out).toEqual({ result: "sent", finished: false });
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "pending", sent_at: null, last_error_code: SWEEP_STUCK_CODE });
  });
});

describe("retention", () => {
  async function messageAged(months: number): Promise<{ messageId: string; outboxId: string }> {
    const { messageId, outbox } = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    await db().query("update contact_messages set created_at = now() - make_interval(months => $2) where id = $1", [messageId, months]);
    return { messageId, outboxId: outbox.owner_notify! };
  }

  async function exists(messageId: string): Promise<{ message: boolean; outbox: number }> {
    const { rows } = await db().query<{ m: boolean; o: number }>(
      "select exists (select 1 from contact_messages where id = $1) as m, (select count(*)::int from email_outbox where message_id = $1) as o",
      [messageId],
    );
    return { message: rows[0]!.m, outbox: rows[0]!.o };
  }

  it("deletes a 13-month-old message with its outbox rows and keeps an 11-month-old one", async () => {
    const old = await messageAged(13);
    const recent = await messageAged(11);
    expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 1, visitors: 0, likes: 0, rateLimits: 0 });
    expect(await exists(old.messageId)).toEqual({ message: false, outbox: 0 });
    expect(await exists(recent.messageId)).toEqual({ message: true, outbox: 2 });
  });

  it("runs at most once per 24 hours", async () => {
    expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 0, visitors: 0, likes: 0, rateLimits: 0 });
    const old = await messageAged(13);
    expect(await runRetentionIfDue(db(), 12)).toBeNull();
    expect((await exists(old.messageId)).message).toBe(true);

    // 23 hours later: still not due.
    await db().query("update worker_state set last_run_at = now() - interval '23 hours' where key = $1", [RETENTION_KEY]);
    expect(await runRetentionIfDue(db(), 12)).toBeNull();
    expect((await exists(old.messageId)).message).toBe(true);

    // 24 hours later: due again, and the mark moves to now.
    await db().query("update worker_state set last_run_at = now() - interval '24 hours' where key = $1", [RETENTION_KEY]);
    expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 1, visitors: 0, likes: 0, rateLimits: 0 });
    expect((await exists(old.messageId)).message).toBe(false);
    const { rows } = await db().query<{ age: number }>("select extract(epoch from now() - last_run_at)::float8 as age from worker_state where key = $1", [RETENTION_KEY]);
    expect(rows[0]!.age).toBeLessThan(5);
  });

  it("two runs at once delete once and mark once", async () => {
    await messageAged(13);
    const results = await Promise.all([runRetentionIfDue(db(), 12), runRetentionIfDue(db(), 12)]);
    expect(results.map((r) => r?.messages ?? null).sort()).toEqual([1, null]);
  });

  it("the period comes from RETENTION_MONTHS", async () => {
    const seven = await messageAged(7);
    const five = await messageAged(5);
    expect(await runRetentionIfDue(db(), testConfig({ RETENTION_MONTHS: "6" }).retentionMonths)).toEqual({ messages: 1, visitors: 0, likes: 0, rateLimits: 0 });
    expect((await exists(seven.messageId)).message).toBe(false);
    expect((await exists(five.messageId)).message).toBe(true);
  });
});

describe("housekeeping and the worker tick", () => {
  const workers: Worker[] = [];
  afterEach(async () => {
    for (const w of workers.splice(0)) await w.stop();
  });

  it("logs ids and counts only, never the visitor's words", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    await stuck(outbox.owner_notify!, 180, 1);
    await db().query("update contact_messages set created_at = now() - interval '13 months'");
    await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    const { logger, text } = captureLogger();
    await housekeeping(db(), { visitorAck: false, retentionMonths: 12 }, logger);
    const out = text();
    expect(out).toContain("sweep took back");
    expect(out).toContain("cancelled pending acknowledgements");
    expect(out).toContain("retention sweep done");
    for (const value of [VISITOR.email, VISITOR.name, VISITOR.message, VISITOR.company!]) expect(out).not.toContain(value);
  });

  it("a tick sweeps before it drains: the stuck ack dies (never resent) and a due row is sent", async () => {
    const stuckAck = await insertMessage(db(), { kinds: ["visitor_ack"] });
    await stuck(stuckAck.outbox.visitor_ack!, 180, 1);
    const due = await insertMessage(db());
    const mailer = createTestMailer();
    const w = createWorker({
      pool: db(),
      listenConnectionString: testDatabaseUrl(),
      mailer,
      mail: testConfig().mail,
      logger: silentLogger(),
      visitorAck: true,
      caps: testConfig().caps,
      retentionMonths: 12,
      tickMs: 600_000,
    });
    workers.push(w);
    await w.tick();
    expect((await outboxRow(db(), stuckAck.outbox.visitor_ack!)).status).toBe("dead");
    expect(mailer.sent.map((s) => s.outboxId)).toEqual([due.outbox.owner_notify]);
  });

  it("start() runs a tick at once, and the timer keeps ticking", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    const mailer = createTestMailer();
    const w = createWorker({
      pool: db(),
      listenConnectionString: testDatabaseUrl(),
      mailer,
      mail: testConfig().mail,
      logger: silentLogger(),
      visitorAck: false,
      caps: testConfig().caps,
      retentionMonths: 12,
      tickMs: 100,
    });
    workers.push(w);
    await w.start();
    const statusIs = (id: string, status: string) => async () => (await outboxRow(db(), id)).status === status;
    await waitFor(statusIs(outbox.visitor_ack!, "cancelled"), 3_000, "the first tick to cancel the ack");
    await waitFor(statusIs(outbox.owner_notify!, "sent"), 3_000, "the first tick to send");
    // A row that gets stuck later (inserted already stuck, so no drain can claim it first) is taken back by a later tick.
    const { rows } = await db().query<{ id: string }>(
      `with m as (
         insert into contact_messages (name, email, message, ip_hmac, status_token_hash, status_token_expires_at)
         values ('n', 'n@example.com', 'message text', 'x', 'x', now()) returning id
       )
       insert into email_outbox (message_id, kind, status, attempts, locked_at)
       select id, 'owner_notify', 'sending', 1, now() - interval '3 minutes' from m returning id`,
    );
    await waitFor(statusIs(rows[0]!.id, "pending"), 3_000, "a later tick to take the stuck row back");
    expect(mailer.sent).toHaveLength(1);
  });
});
