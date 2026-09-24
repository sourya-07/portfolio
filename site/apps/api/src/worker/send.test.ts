// Claim, send and finish against the real portfolio_test database with the test mailer.
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp } from "../app.ts";
import { isSendingPaused, setSendingPaused } from "../health-state.ts";
import type { Logger } from "../logger.ts";
import { buildMail, OWNER_NOTIFY_SUBJECT, VISITOR_ACK_SUBJECT, VISITOR_ACK_TEXT } from "../mail/messages.ts";
import { createJsonMailer, type Mailer } from "../mail/transport.ts";
import { hashStatusToken, issueTicket } from "../security.ts";
import { captureLogger, openTestPool, silentLogger, testClock, testConfig, TICKET_SECRET, useTestDatabase } from "../test/helpers.ts";
import { createTestMailer, FAIL, headerBlock, headerLines, type TestMailer } from "../test/mail.ts";
import { insertMessage, makeDue, outboxRow, VISITOR } from "../test/outbox.ts";
import { claimNext, CLAIM_SQL, CAP_CONDITION_SQL } from "./claim.ts";
import { OWNER_BACKOFF_SECONDS, OWNER_MAX_ATTEMPTS, sendClaimed, type SendOutcome } from "./send.ts";

const db = useTestDatabase();
const MAIL = testConfig().mail;

afterEach(() => {
  setSendingPaused(false);
});

/** Claim the next row and send it; fails the test if nothing was claimable. */
async function sendNext(mailer: Mailer, logger: Logger = silentLogger()): Promise<SendOutcome> {
  const row = await claimNext(db());
  if (!row) throw new Error("nothing claimable");
  return sendClaimed({ pool: db(), mailer, mail: MAIL, logger }, row);
}

/** The tracker stage the status endpoint shows for an owner_notify row (fresh status token). */
async function trackerStage(outboxId: string): Promise<string> {
  const token = "t".repeat(43);
  await db().query(
    `update contact_messages set status_token_hash = $2, status_token_expires_at = now() + interval '15 minutes'
      where id = (select message_id from email_outbox where id = $1)`,
    [outboxId, hashStatusToken(token)],
  );
  const { rows } = await db().query<{ m: string }>("select message_id as m from email_outbox where id = $1", [outboxId]);
  const app = createApp({ config: testConfig(), pool: db(), logger: silentLogger() });
  const res = await request(app).get(`/api/contact/${rows[0]!.m}/status`).set("X-Status-Token", token).expect(200);
  return (res.body as { stage: string }).stage;
}

async function health(): Promise<string> {
  // A fresh app each time, so the 5-second health cache never hides a change.
  const app = createApp({ config: testConfig(), pool: db(), logger: silentLogger() });
  return ((await request(app).get("/api/health")).body as { status: string }).status;
}

describe("claim", () => {
  it("the cap is a fragment inside the claim's inner select (worker/caps.test.ts proves it)", () => {
    expect(CAP_CONDITION_SQL).toContain("interval '24 hours'");
    expect(CLAIM_SQL).toContain(`and (${CAP_CONDITION_SQL})`);
  });

  it("takes owner_notify first, then the oldest; skips rows not yet due; sets sending, locked_at, attempts+1", async () => {
    const a = await insertMessage(db(), { kinds: ["visitor_ack", "owner_notify"] });
    const b = await insertMessage(db(), { kinds: ["owner_notify"] });
    await db().query("update email_outbox set next_attempt_at = now() + interval '1 minute' where id = $1", [b.outbox.owner_notify]);
    const first = await claimNext(db());
    expect(first).toMatchObject({ id: a.outbox.owner_notify, kind: "owner_notify", attempts: 1, message_id: a.messageId });
    expect(first!.locked_at).toMatch(/:\d{2}(\.\d{1,6})?[+-]\d{2}/);
    const second = await claimNext(db());
    expect(second?.id).toBe(a.outbox.visitor_ack);
    expect(await claimNext(db())).toBeNull();
    const row = await outboxRow(db(), a.outbox.owner_notify!);
    expect(row).toMatchObject({ status: "sending", attempts: 1 });
    expect(row.locked_at).not.toBeNull();
  });

  it("two claims at once on separate connections never take the same row", async () => {
    const other = await openTestPool(1);
    try {
      for (let round = 0; round < 10; round++) {
        await db().query("truncate email_outbox, contact_messages");
        await insertMessage(db());
        const results = await Promise.all([claimNext(db()), claimNext(other)]);
        expect(results.filter(Boolean)).toHaveLength(1);
      }
    } finally {
      await other.end();
    }
  });
});

describe("send and finish", () => {
  it("one message → exactly one owner_notify mail; the row ends sent with sent_at and provider_message_id", async () => {
    const { outbox } = await insertMessage(db());
    const mailer = createTestMailer();
    expect(await sendNext(mailer)).toEqual({ result: "sent", finished: true });
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]!.mail).toMatchObject({ to: MAIL.ownerEmail, from: MAIL.from, subject: OWNER_NOTIFY_SUBJECT, replyTo: { address: VISITOR.email } });
    const row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "sent", attempts: 1, provider_message_id: mailer.sent[0]!.messageId, dead_at: null });
    expect(row.sent_at).toBeInstanceOf(Date);
    expect(await claimNext(db())).toBeNull();
  });

  it("owner_notify body has name, email, company and message", async () => {
    await insertMessage(db());
    const mailer = createTestMailer();
    await sendNext(mailer);
    const text = mailer.sent[0]!.mail.text;
    for (const value of [VISITOR.name, VISITOR.email, VISITOR.company!, VISITOR.message]) expect(text).toContain(value);
  });

  it("temporary failure on owner_notify → pending, attempts 1, due in about 1 minute; then success → sent", async () => {
    const { outbox } = await insertMessage(db());
    const mailer = createTestMailer([FAIL.refused()]);
    const out = await sendNext(mailer);
    expect(out).toMatchObject({ result: "retry", delaySeconds: 60, finished: true });
    let row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "pending", attempts: 1, locked_at: null, last_error_code: "temporary:ESOCKET:ECONNREFUSED" });
    expect(row.due_in).toBeGreaterThan(57);
    expect(row.due_in).toBeLessThanOrEqual(60);
    expect(await claimNext(db())).toBeNull(); // not due yet

    await makeDue(db());
    expect((await sendNext(mailer)).result).toBe("sent");
    row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "sent", attempts: 2 });
    expect(mailer.sent).toHaveLength(1);
  });

  it("owner_notify waits 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h; the failure after the 24 h wait (the 9th attempt) → dead", async () => {
    const { outbox } = await insertMessage(db());
    const mailer = createTestMailer();
    const waits: number[] = [];
    for (let attempt = 1; attempt < OWNER_MAX_ATTEMPTS; attempt++) {
      mailer.script.push(FAIL.dataTimeout());
      await makeDue(db());
      const out = await sendNext(mailer);
      expect(out.result).toBe("retry");
      const row = await outboxRow(db(), outbox.owner_notify!);
      expect(row).toMatchObject({ status: "pending", attempts: attempt });
      waits.push(Math.round(row.due_in / 60) * 60);
    }
    expect(waits).toEqual([...OWNER_BACKOFF_SECONDS]);

    mailer.script.push(FAIL.dataTimeout());
    await makeDue(db());
    expect((await sendNext(mailer)).result).toBe("dead");
    const row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "dead", attempts: OWNER_MAX_ATTEMPTS, last_error_code: "temporary:ETIMEDOUT:SOCKET_TIMEOUT" });
    expect(row.dead_at).toBeInstanceOf(Date);
    expect(mailer.sent).toHaveLength(0);
    expect(await health()).toBe("degraded");
  });

  it("auth failure → pending with attempts unchanged, sending paused, health degraded; the next success clears it", async () => {
    const { outbox } = await insertMessage(db());
    const { logger, text } = captureLogger();
    const mailer = createTestMailer([FAIL.auth()]);
    expect((await sendNext(mailer, logger)).result).toBe("paused");
    const row = await outboxRow(db(), outbox.owner_notify!);
    expect(row).toMatchObject({ status: "pending", attempts: 0, last_error_code: "config:EAUTH:535", dead_at: null });
    expect(row.due_in).toBeGreaterThan(297);
    expect(row.due_in).toBeLessThanOrEqual(300);
    expect(isSendingPaused()).toBe(true);
    expect(await health()).toBe("degraded");
    expect(await trackerStage(outbox.owner_notify!)).toBe("delayed");
    expect(text()).toMatch(/SENDING PAUSED/);
    expect(text()).toMatch(/"level":50/);

    // A worker in its own process: this process has no flag, but the held row still shows.
    setSendingPaused(false);
    expect(await health()).toBe("degraded");
    setSendingPaused(true);

    // A new message goes out first (the held row is not due); the success clears the pause and
    // makes the held row due at once, so it follows in the same drain.
    const second = await insertMessage(db());
    expect((await sendNext(mailer)).result).toBe("sent");
    expect(isSendingPaused()).toBe(false);
    expect((await outboxRow(db(), second.outbox.owner_notify!)).status).toBe("sent");
    expect((await sendNext(mailer)).result).toBe("sent");
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "sent", attempts: 1 });
    expect(await health()).toBe("ok");
  });

  it("a host that does not exist is a configuration error too", async () => {
    const { outbox } = await insertMessage(db());
    expect((await sendNext(createTestMailer([FAIL.hostNotFound()]))).result).toBe("paused");
    expect(await outboxRow(db(), outbox.owner_notify!)).toMatchObject({ status: "pending", attempts: 0, last_error_code: "config:EDNS:ENOTFOUND" });
  });

  it("visitor_ack: a failure before DATA is retried, three attempts at most", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["visitor_ack"] });
    const mailer = createTestMailer([FAIL.connectTimeout(), FAIL.rcptBusy(), FAIL.greetingTimeout()]);
    expect(await sendNext(mailer)).toMatchObject({ result: "retry", delaySeconds: 60 });
    expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "pending", attempts: 1 });
    await makeDue(db());
    expect(await sendNext(mailer)).toMatchObject({ result: "retry", delaySeconds: 300 });
    expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "pending", attempts: 2 });
    await makeDue(db());
    expect((await sendNext(mailer)).result).toBe("dead");
    const row = await outboxRow(db(), outbox.visitor_ack!);
    expect(row).toMatchObject({ status: "dead", attempts: 3, last_error_code: "temporary:ETIMEDOUT:GREETING_TIMEOUT" });
    expect(row.dead_at).toBeInstanceOf(Date);
  });

  it("visitor_ack: a 451 to the DATA command (before 354, so before the body) is retried", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["visitor_ack"] });
    expect(await sendNext(createTestMailer([FAIL.dataCommandBusy()]))).toMatchObject({ result: "retry", delaySeconds: 60 });
    expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "pending", attempts: 1, last_error_code: "temporary:EENVELOPE:451" });
  });

  it("visitor_ack: a retried row that then succeeds is sent once", async () => {
    const { outbox } = await insertMessage(db(), { kinds: ["visitor_ack"] });
    const mailer = createTestMailer([FAIL.refused()]);
    await sendNext(mailer);
    await makeDue(db());
    expect((await sendNext(mailer)).result).toBe("sent");
    expect(mailer.sent).toHaveLength(1);
    expect(await outboxRow(db(), outbox.visitor_ack!)).toMatchObject({ status: "sent", attempts: 2 });
  });

  it.each([
    ["a timeout during DATA", FAIL.dataTimeout(), "temporary:ETIMEDOUT:SOCKET_TIMEOUT"],
    ["the connection dropping mid-session", FAIL.dataDropped(), "temporary:ECONNECTION"],
    ["a 451 answer to the message body", FAIL.dataBusy(), "temporary:EMESSAGE:451"],
  ])("visitor_ack: %s → dead at once, never resent", async (_label, error, code) => {
    const { outbox } = await insertMessage(db(), { kinds: ["visitor_ack"] });
    const mailer = createTestMailer([error]);
    expect((await sendNext(mailer)).result).toBe("dead");
    const row = await outboxRow(db(), outbox.visitor_ack!);
    expect(row).toMatchObject({ status: "dead", attempts: 1, last_error_code: code });
    expect(row.dead_at).toBeInstanceOf(Date);
    await makeDue(db());
    expect(await claimNext(db())).toBeNull();
  });

  it.each([
    ["owner_notify", FAIL.rcptRejected(), "permanent:EENVELOPE:550"],
    ["owner_notify", FAIL.messageRejected(), "permanent:EMESSAGE:554"],
    ["visitor_ack", FAIL.rcptRejected(), "permanent:EENVELOPE:550"],
  ] as const)("permanent rejection on %s → dead", async (kind, error, code) => {
    const { outbox } = await insertMessage(db(), { kinds: [kind] });
    expect((await sendNext(createTestMailer([error]))).result).toBe("dead");
    const row = await outboxRow(db(), outbox[kind]!);
    expect(row).toMatchObject({ status: "dead", attempts: 1, last_error_code: code });
    expect(row.dead_at).toBeInstanceOf(Date);
  });
});

describe("conditional finish", () => {
  async function claimThenSweep(): Promise<{ id: string; row: NonNullable<Awaited<ReturnType<typeof claimNext>>> }> {
    const { outbox } = await insertMessage(db());
    const row = (await claimNext(db()))!;
    // What the sweep (phase 7c) does to a row stuck in 'sending': take it back with a new lock time.
    await db().query("update email_outbox set locked_at = locked_at - interval '3 minutes' where id = $1", [row.id]);
    return { id: outbox.owner_notify!, row };
  }

  it("a success after the row was taken back updates nothing and logs it", async () => {
    const { id, row } = await claimThenSweep();
    const before = await outboxRow(db(), id);
    const { logger, text } = captureLogger();
    const out = await sendClaimed({ pool: db(), mailer: createTestMailer(), mail: MAIL, logger }, row);
    expect(out).toEqual({ result: "sent", finished: false });
    expect(await outboxRow(db(), id)).toMatchObject({ status: "sending", sent_at: null, provider_message_id: null, locked_at: before.locked_at });
    expect(text()).toContain("row was taken back");
  });

  it("a failure after the row was taken back updates nothing either", async () => {
    const { id, row } = await claimThenSweep();
    await db().query("update email_outbox set status = 'pending' where id = $1", [id]);
    const { logger, text } = captureLogger();
    const out = await sendClaimed({ pool: db(), mailer: createTestMailer([FAIL.messageRejected()]), mail: MAIL, logger }, row);
    expect(out).toMatchObject({ result: "dead", finished: false });
    expect(await outboxRow(db(), id)).toMatchObject({ status: "pending", dead_at: null, last_error_code: null });
    expect(text()).toContain("row was taken back");
  });

  it("matches the lock time to the microsecond (a millisecond Date would never match)", async () => {
    await insertMessage(db());
    const row = (await claimNext(db()))!;
    const { rows } = await db().query<{ t: string; hit: boolean }>(
      "select locked_at::text as t, locked_at = $2::timestamptz as hit from email_outbox where id = $1",
      [row.id, row.locked_at],
    );
    expect(row.locked_at).toBe(rows[0]!.t);
    expect(rows[0]!.hit).toBe(true);
  });
});

describe("headers", () => {
  // CR/LF in name and company are refused by the schema (400, see app.test.ts); these one-line forms pass it.
  const INJECT_NAME = "x Bcc: a@b.c";
  const ENCODED = "y%0d%0aBcc: e@f.g";

  async function postAndSend(fields: Record<string, string>, env: Record<string, string> = {}): Promise<TestMailer> {
    const clock = testClock();
    const app = createApp({ config: testConfig(env), pool: db(), logger: silentLogger(), now: clock.now });
    await request(app)
      .post("/api/contact")
      .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000), ...fields })
      .expect(202);
    const mailer = createTestMailer();
    for (;;) {
      const row = await claimNext(db());
      if (!row) break;
      await sendClaimed({ pool: db(), mailer, mail: MAIL, logger: silentLogger() }, row);
    }
    return mailer;
  }

  it("header-like text and %0d%0a in name and company, CR/LF in message, cannot add a header; only Reply-To carries visitor text", async () => {
    const mailer = await postAndSend({
      name: `${INJECT_NAME} ${ENCODED}`,
      company: "Acme %0d%0aX-Evil: 1",
      message: `Hello there\r\nBcc: c@d.e\r\n\r\n${ENCODED} and more text`,
    });
    expect(mailer.sent).toHaveLength(1);
    const raw = mailer.sent[0]!.raw;
    const headers = headerBlock(raw);
    const names = headerLines(raw).map((l) => l.slice(0, l.indexOf(":")).toLowerCase());
    expect(names).not.toContain("bcc");
    expect(names).not.toContain("x-evil");
    expect(names.filter((n) => n === "reply-to")).toHaveLength(1);
    expect(headers).not.toMatch(/a@b\.c|c@d\.e|e@f\.g|Acme|Hello|%0d%0a/i);
    expect(headers).not.toContain("Ada");
    expect(headerLines(raw)).toContain(`Reply-To: ${VISITOR.email}`);
    expect(headerLines(raw)).toContain(`Subject: ${OWNER_NOTIFY_SUBJECT}`);
    expect(headerLines(raw)).toContain(`To: ${MAIL.ownerEmail}`);
    // The visitor's words are in the body only.
    expect(mailer.sent[0]!.mail.text).toContain("Bcc: a@b.c");
    expect(mailer.sent[0]!.mail.text).toContain(ENCODED);
  });

  it("even a name the schema never saw cannot reach a header (the mail builder alone)", async () => {
    const mail = buildMail("owner_notify", MAIL, { ...VISITOR, name: "Evil\r\nBcc: z@z.z\r\nSubject: hijack" });
    const mailer = createTestMailer();
    await mailer.send(mail, "id");
    const headers = headerBlock(mailer.sent[0]!.raw);
    expect(headers).not.toMatch(/z@z\.z|hijack|Evil/);
  });

  it("visitor_ack: To is the address only, a fixed subject and text, none of the visitor's words", async () => {
    const mailer = await postAndSend({ name: INJECT_NAME, message: "Please echo this message back to me." }, { VISITOR_ACK: "true" });
    const ack = mailer.sent.find((s) => s.mail.subject === VISITOR_ACK_SUBJECT)!;
    expect(ack).toBeDefined();
    const lines = headerLines(ack.raw);
    expect(lines).toContain(`To: ${VISITOR.email}`);
    expect(lines.some((l) => /^reply-to:/i.test(l))).toBe(false);
    expect(ack.mail.text).toBe(VISITOR_ACK_TEXT);
    expect(ack.raw).not.toMatch(/echo this|a@b\.c|Bcc/);
  });
});

describe("json transport", () => {
  it("writes each sent message to MAIL_OUT_DIR/<timestamp>-<outboxId>.json", async () => {
    const dir = await mkdtemp(join(tmpdir(), "portfolio-mail-out-"));
    try {
      const { outbox } = await insertMessage(db());
      const mailer = createJsonMailer(dir);
      expect((await sendNext(mailer)).result).toBe("sent");
      mailer.close();
      const files = await readdir(dir);
      expect(files).toHaveLength(1);
      expect(files[0]).toMatch(new RegExp(`^\\d{4}-\\d{2}-\\d{2}T\\d{2}-\\d{2}-\\d{2}-\\d{3}Z-${outbox.owner_notify}\\.json$`));
      const saved = JSON.parse(await readFile(join(dir, files[0]!), "utf8")) as { subject: string; replyTo: { address: string }[]; messageId: string };
      expect(saved.subject).toBe(OWNER_NOTIFY_SUBJECT);
      expect(saved.replyTo[0]!.address).toBe(VISITOR.email);
      expect((await outboxRow(db(), outbox.owner_notify!)).provider_message_id).toBe(saved.messageId);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("logs", () => {
  it("never carry the visitor's address, name or words, nor the error message, across success and every failure class", async () => {
    const { logger, text } = captureLogger();
    const mailer = createTestMailer([FAIL.refused(), FAIL.auth(), FAIL.rcptRejected()]);
    await insertMessage(db(), { kinds: ["owner_notify", "visitor_ack"] });
    for (let i = 0; i < 4; i++) {
      await makeDue(db());
      const row = await claimNext(db());
      if (!row) break;
      await sendClaimed({ pool: db(), mailer, mail: MAIL, logger }, row);
    }
    const out = text();
    expect(out).toContain("send failed");
    for (const value of [VISITOR.email, VISITOR.name, VISITOR.message, VISITOR.company!, MAIL.ownerEmail, "ada@example.com", "bad credentials"]) {
      expect(out).not.toContain(value);
    }
  });
});
