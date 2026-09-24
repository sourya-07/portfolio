// The per-kind 24-hour caps inside the claim (PLAN.md section 5.2 step 3), against portfolio_test.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { issueTicket } from "../security.ts";
import { silentLogger, testClock, testConfig, testDatabaseUrl, TICKET_SECRET, useTestDatabase } from "../test/helpers.ts";
import { createTestMailer } from "../test/mail.ts";
import { insertMessage, insertSent, outboxRow, VISITOR } from "../test/outbox.ts";
import { claimNext, DEFAULT_CAPS } from "./claim.ts";
import { createWorker } from "./loop.ts";

const db = useTestDatabase();

describe("caps inside the claim", () => {
  it("defaults: owner_notify 50, visitor_ack 20 (CAP_OWNER_24H, CAP_ACK_24H)", () => {
    expect(DEFAULT_CAPS).toEqual({ ownerNotify: 50, visitorAck: 20 });
    expect(testConfig().caps).toEqual(DEFAULT_CAPS);
  });

  it("with 50 owner_notify sent in the last 24 h, a new pending one is not claimed and keeps attempts 0", async () => {
    await insertSent(db(), "owner_notify", 50, 1);
    const { outbox } = await insertMessage(db());
    expect(await claimNext(db())).toBeNull();
    expect(await claimNext(db())).toBeNull();
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "pending", attempts: 0, locked_at: null, last_error_code: null });
  });

  it("49 sent leaves room for exactly one more", async () => {
    await insertSent(db(), "owner_notify", 49, 1);
    const a = await insertMessage(db());
    const b = await insertMessage(db());
    expect((await claimNext(db()))?.id).toBe(a.outbox.owner_notify);
    // a is now in flight ('sending'), which counts: b waits even before a is marked sent.
    expect(await claimNext(db())).toBeNull();
    expect(await outboxRow(db(), b.outbox.owner_notify!)).toMatchObject({ status: "pending", attempts: 0 });
  });

  it("at the edge, two claims at once take exactly one row; the other keeps attempts 0", async () => {
    await insertSent(db(), "owner_notify", 49, 1);
    const a = await insertMessage(db());
    const b = await insertMessage(db());
    const results = await Promise.all([claimNext(db()), claimNext(db())]);
    const claimed = results.filter((r) => r !== null);
    expect(claimed).toHaveLength(1);
    const otherId = claimed[0]!.id === a.outbox.owner_notify ? b.outbox.owner_notify! : a.outbox.owner_notify!;
    expect(await outboxRow(db(), otherId)).toMatchObject({ status: "pending", attempts: 0, locked_at: null });
  });

  it("a row sent 25 hours ago does not count (rolling window)", async () => {
    await insertSent(db(), "owner_notify", 49, 1);
    await insertSent(db(), "owner_notify", 1, 25);
    const { outbox } = await insertMessage(db());
    expect((await claimNext(db()))?.id).toBe(outbox.owner_notify);
  });

  it("with 20 visitor_ack sent in the last 24 h, a new pending ack is not claimed and keeps attempts 0; one sent 25 h ago does not count", async () => {
    await insertSent(db(), "visitor_ack", 20, 2);
    const { outbox } = await insertMessage(db(), { kinds: ["visitor_ack"] });
    expect(await claimNext(db())).toBeNull();
    expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "pending", attempts: 0 });

    await db().query("update email_outbox set sent_at = now() - interval '25 hours' where status = 'sent' and id in (select id from email_outbox where status = 'sent' limit 1)");
    expect((await claimNext(db()))?.id).toBe(outbox.visitor_ack);
  });

  it("the two caps are independent", async () => {
    // owner_notify full: an ack still goes.
    await insertSent(db(), "owner_notify", 50, 1);
    const one = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    const claimed = await claimNext(db());
    expect(claimed?.id).toBe(one.outbox.visitor_ack);
    expect(await claimNext(db())).toBeNull();
    expect(await outboxRow(db(), one.outbox.owner_notify!)).toMatchObject({ status: "pending", attempts: 0 });

    // visitor_ack full, owner_notify free: owner_notify goes, the ack waits.
    await db().query("truncate email_outbox, contact_messages");
    await insertSent(db(), "visitor_ack", 20, 1);
    const two = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    expect((await claimNext(db()))?.id).toBe(two.outbox.owner_notify);
    expect(await claimNext(db())).toBeNull();
    expect(await outboxRow(db(), two.outbox.visitor_ack!)).toMatchObject({ status: "pending", attempts: 0 });
  });

  it("the caps come from config (CAP_OWNER_24H=2, CAP_ACK_24H=0)", async () => {
    const caps = testConfig({ CAP_OWNER_24H: "2", CAP_ACK_24H: "0" }).caps;
    await insertSent(db(), "owner_notify", 2, 1);
    await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    expect(await claimNext(db(), caps)).toBeNull();
    expect(await claimNext(db(), { ...caps, ownerNotify: 3 })).not.toBeNull();
  });

  it("a worker drain stops at the cap, sends nothing more and spends no attempt; the held row goes once the window frees", async () => {
    await insertSent(db(), "owner_notify", 2, 1);
    const held = await insertMessage(db());
    const mailer = createTestMailer();
    const w = createWorker({
      pool: db(),
      listenConnectionString: testDatabaseUrl(),
      mailer,
      mail: testConfig().mail,
      logger: silentLogger(),
      visitorAck: false,
      caps: { ownerNotify: 2, visitorAck: 20 },
      retentionMonths: 12,
      tickMs: 600_000,
    });
    try {
      await w.drain();
      await w.drain();
      expect(mailer.calls).toHaveLength(0);
      expect(await outboxRow(db(), held.outbox.owner_notify!)).toMatchObject({ status: "pending", attempts: 0 });
      await db().query("update email_outbox set sent_at = now() - interval '25 hours' where status = 'sent'");
      await w.drain();
      expect(mailer.sent.map((s) => s.outboxId)).toEqual([held.outbox.owner_notify]);
      expect(await outboxRow(db(), held.outbox.owner_notify!)).toMatchObject({ status: "sent", attempts: 1 });
    } finally {
      await w.stop();
    }
  });

  it("with VISITOR_ACK off the worker never claims an ack, even one already queued", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    const mailer = createTestMailer();
    const w = createWorker({
      pool: db(),
      listenConnectionString: testDatabaseUrl(),
      mailer,
      mail: testConfig().mail,
      logger: silentLogger(),
      visitorAck: false,
      caps: DEFAULT_CAPS,
      retentionMonths: 12,
      tickMs: 600_000,
    });
    try {
      await w.drain();
      expect(mailer.sent.map((s) => s.outboxId)).toEqual([outbox.owner_notify]);
      expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "pending", attempts: 0 });
    } finally {
      await w.stop();
    }
  });
});

describe("the status endpoint while the cap holds a row", () => {
  async function post(env: Record<string, string> = {}) {
    const clock = testClock();
    const app = createApp({ config: testConfig(env), pool: db(), logger: silentLogger(), now: clock.now });
    const res = await request(app)
      .post("/api/contact")
      .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000) })
      .expect(202);
    const { id, token } = res.body as { id: string; token: string };
    const stage = async () => ((await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200)).body as { stage: string }).stage;
    return { id, stage };
  }

  it("shows delayed while the owner_notify cap is full, and received again once it frees", async () => {
    await insertSent(db(), "owner_notify", 50, 1);
    const { stage } = await post();
    expect(await stage()).toBe("delayed");
    expect(await claimNext(db())).toBeNull();
    expect(await stage()).toBe("delayed");

    await db().query("update email_outbox set sent_at = now() - interval '25 hours' where status = 'sent'");
    expect(await stage()).toBe("received");
  });

  it("reads the configured cap, and a full visitor_ack cap does not touch the owner's stage", async () => {
    await insertSent(db(), "owner_notify", 3, 1);
    await insertSent(db(), "visitor_ack", 20, 1);
    expect(await (await post({ CAP_OWNER_24H: "3" })).stage()).toBe("delayed");
    await db().query("truncate email_outbox, contact_messages");
    await insertSent(db(), "owner_notify", 3, 1);
    await insertSent(db(), "visitor_ack", 20, 1);
    expect(await (await post({ CAP_OWNER_24H: "4" })).stage()).toBe("received");
  });

  it("a pending row that has simply waited a while (cap free, never tried) stays received: the web shows long received as delayed", async () => {
    const { id, stage } = await post();
    await db().query("update email_outbox set created_at = now() - interval '1 minute' where message_id = $1", [id]);
    expect(await stage()).toBe("received");
  });

  it("sent, sending and dead rows are not affected by a full cap", async () => {
    const { id, stage } = await post();
    await insertSent(db(), "owner_notify", 50, 1);
    await db().query("update email_outbox set status = 'sent', sent_at = now() where message_id = $1", [id]);
    expect(await stage()).toBe("sent");
    await db().query("update email_outbox set status = 'sending', locked_at = now(), sent_at = null, attempts = 1 where message_id = $1", [id]);
    expect(await stage()).toBe("sending");
    await db().query("update email_outbox set status = 'dead', dead_at = now(), sent_at = null where message_id = $1", [id]);
    expect(await stage()).toBe("saved");
  });
});
