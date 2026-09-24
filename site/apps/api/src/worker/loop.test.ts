// The worker loop against the real portfolio_test database: concurrent drains, LISTEN wake-ups and
// reconnects, the pause gate, and shutdown (in-process and through a real SIGTERM).
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import type pg from "pg";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { apiRoot } from "../config.ts";
import { isSendingPaused, setSendingPaused } from "../health-state.ts";
import { issueTicket } from "../security.ts";
import { openTestPool, silentLogger, testClock, testConfig, testDatabaseUrl, TICKET_SECRET, useTestDatabase } from "../test/helpers.ts";
import { createTestMailer, FAIL, type TestMailer } from "../test/mail.ts";
import { insertMessage, outboxRow, VISITOR, waitFor } from "../test/outbox.ts";
import { createWorker, type Worker, type WorkerOptions } from "./loop.ts";

const db = useTestDatabase();
const MAIL = testConfig().mail;

const workers: Worker[] = [];
const extraPools: pg.Pool[] = [];
afterEach(async () => {
  for (const w of workers.splice(0)) await w.stop();
  for (const p of extraPools.splice(0)) await p.end();
  setSendingPaused(false);
});

function worker(mailer: TestMailer, over: Partial<WorkerOptions> = {}): Worker {
  const w = createWorker({
    pool: db(),
    listenConnectionString: testDatabaseUrl(),
    mailer,
    mail: MAIL,
    logger: silentLogger(),
    visitorAck: true,
    caps: { ownerNotify: 50, visitorAck: 20 },
    retentionMonths: 12,
    tickMs: 600_000,
    reconnectInitialMs: 50,
    reconnectMaxMs: 200,
    ...over,
  });
  workers.push(w);
  return w;
}

async function statuses(): Promise<Record<string, number>> {
  const { rows } = await db().query<{ status: string; n: number }>("select status, count(*)::int as n from email_outbox group by status");
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}

async function postContact(): Promise<string> {
  const clock = testClock();
  const app = createApp({ config: testConfig(), pool: db(), logger: silentLogger(), now: clock.now });
  const res = await request(app)
    .post("/api/contact")
    .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000) })
    .expect(202);
  const { rows } = await db().query<{ id: string }>("select id from email_outbox where message_id = $1", [(res.body as { id: string }).id]);
  return rows[0]!.id;
}

describe("drain", () => {
  it("two worker loops draining at once (separate connections) never send the same row twice", async () => {
    for (let i = 0; i < 15; i++) await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    const otherPool = await openTestPool(2);
    extraPools.push(otherPool);
    const mailerA = createTestMailer(Array.from({ length: 30 }, () => ({ delayMs: 3, then: "ok" as const })));
    const mailerB = createTestMailer(Array.from({ length: 30 }, () => ({ delayMs: 3, then: "ok" as const })));
    const a = worker(mailerA);
    const b = worker(mailerB, { pool: otherPool });
    await Promise.all([a.drain(), b.drain()]);

    const ids = [...mailerA.sent, ...mailerB.sent].map((s) => s.outboxId);
    expect(ids).toHaveLength(30);
    expect(new Set(ids).size).toBe(30);
    expect(mailerA.sent.length).toBeGreaterThan(0);
    expect(mailerB.sent.length).toBeGreaterThan(0);
    expect(await statuses()).toEqual({ sent: 30 });
  });

  it("only one drain runs at a time in a process; a wake-up during a drain runs it once more", async () => {
    await insertMessage(db());
    const mailer = createTestMailer([{ delayMs: 150, then: "ok" }]);
    const w = worker(mailer);
    const first = w.drain();
    await waitFor(() => mailer.calls.length === 1, 2_000, "first send");
    await insertMessage(db());
    const second = w.drain();
    expect(second).toBe(first);
    await second;
    expect(mailer.sent).toHaveLength(2);
    expect(await statuses()).toEqual({ sent: 2 });
  });

  it("while paused, nothing is claimed until the 5-minute retry; then one probe, and its success resumes sending", async () => {
    const clock = testClock();
    const held = await insertMessage(db());
    const mailer = createTestMailer([FAIL.auth()]);
    const w = worker(mailer, { now: clock.now });
    await w.drain();
    expect(isSendingPaused()).toBe(true);
    expect(mailer.calls).toHaveLength(1);

    // New mail arrives during the pause: not even tried.
    await insertMessage(db());
    clock.advance(299_000);
    await w.drain();
    expect(mailer.calls).toHaveLength(1);

    // Five minutes later: the probe (the held row is due too by now in real time, so make it so).
    await db().query("update email_outbox set next_attempt_at = now() where id = $1", [held.outbox.owner_notify]);
    clock.advance(1_000);
    await w.drain();
    expect(isSendingPaused()).toBe(false);
    expect(await statuses()).toEqual({ sent: 2 });
    expect(await outboxRow(db(), held.outbox.owner_notify!)).toMatchObject({ attempts: 1 });
  });

  it("a probe that fails again keeps the pause and tries only one row", async () => {
    const clock = testClock();
    await insertMessage(db());
    await insertMessage(db());
    const mailer = createTestMailer([FAIL.auth(), FAIL.auth()]);
    const w = worker(mailer, { now: clock.now });
    await w.drain();
    await db().query("update email_outbox set next_attempt_at = now()");
    clock.advance(300_000);
    await w.drain();
    expect(mailer.calls).toHaveLength(2);
    expect(isSendingPaused()).toBe(true);
    expect(await statuses()).toEqual({ pending: 2 });
  });
});

describe("LISTEN", () => {
  it("POST /api/contact wakes the worker without waiting for the 30-second timer", async () => {
    const mailer = createTestMailer();
    const w = worker(mailer, { tickMs: 600_000 });
    await w.start();
    expect(w.listening()).toBe(true);
    const started = Date.now();
    const id = await postContact();
    await waitFor(async () => (await outboxRow(db(), id)).status === "sent", 3_000, "the posted message to be sent");
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(mailer.sent.map((s) => s.outboxId)).toEqual([id]);
  });

  it("if the LISTEN connection drops, it reconnects and wakes on the next notification", async () => {
    const mailer = createTestMailer();
    const w = worker(mailer);
    await w.start();
    // Only the worker's own LISTEN backend on portfolio_test, found by its last query.
    const { rows } = await db().query<{ n: number }>(
      `select count(pg_terminate_backend(pid))::int as n from pg_stat_activity
        where datname = 'portfolio_test' and usename = current_user and pid <> pg_backend_pid() and query = 'listen email_outbox'`,
    );
    expect(rows[0]!.n).toBe(1);
    await waitFor(() => !w.listening(), 2_000, "the drop to be noticed");
    await waitFor(() => w.listening(), 3_000, "the reconnect");
    const id = await postContact();
    await waitFor(async () => (await outboxRow(db(), id)).status === "sent", 3_000, "the posted message to be sent");
  });

  it("the timer still drains when LISTEN cannot connect", async () => {
    await insertMessage(db());
    const mailer = createTestMailer();
    const w = worker(mailer, { listenConnectionString: "postgres://portfolio_app@127.0.0.1:1/portfolio_test", tickMs: 100, reconnectInitialMs: 10_000 });
    await w.start();
    expect(w.listening()).toBe(false);
    await insertMessage(db());
    await waitFor(() => mailer.sent.length === 2, 2_000, "the timer to send both");
  });
});

describe("shutdown", () => {
  it("stop() waits for the send in progress, then claims nothing more", async () => {
    await insertMessage(db());
    await insertMessage(db());
    const mailer = createTestMailer([{ delayMs: 400, then: "ok" }]);
    const w = worker(mailer);
    const draining = w.drain();
    await waitFor(() => mailer.calls.length === 1, 2_000, "the first send to start");
    await w.stop();
    expect(mailer.sent).toHaveLength(1);
    expect(await statuses()).toEqual({ sent: 1, pending: 1 });
    await draining;
  });

  it("SIGTERM during a send: the worker process finishes the send, then exits 0", async () => {
    const { outbox } = await insertMessage(db());
    const fixture = fileURLToPath(new URL("../test/slow-worker.ts", import.meta.url));
    const child = spawn(process.execPath, ["--import", "tsx", fixture], {
      cwd: apiRoot,
      env: { ...process.env, SLOW_SEND_MS: "1200" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (c: Buffer) => (out += c.toString()));
    child.stderr.on("data", (c: Buffer) => (out += c.toString()));
    // "close", not "exit": close fires only after stdout and stderr have ended, so `out` is complete.
    const exited = new Promise<number | null>((resolve) => child.on("close", (code) => resolve(code)));
    try {
      await waitFor(() => out.includes(`SENDING ${outbox.owner_notify}`), 15_000, "the child to start sending");
      child.kill("SIGTERM");
      const code = await exited;
      expect(out).toContain(`SENT ${outbox.owner_notify}`);
      expect(out.indexOf("SENT")).toBeLessThan(out.indexOf("EXIT 0"));
      expect(code).toBe(0);
      expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "sent", provider_message_id: `<slow-${outbox.owner_notify}@localhost>` });
    } finally {
      if (child.exitCode === null) child.kill("SIGKILL");
    }
  }, 30_000);
});
