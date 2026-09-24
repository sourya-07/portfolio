import { createHash, randomUUID } from "node:crypto";
import pg from "pg";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { createApp, HEALTH_WAIT_MS, type AppDeps } from "./app.ts";
import { setSendingPaused } from "./health-state.ts";
import { CONTACT_TICKET_EXPIRED_MESSAGE } from "@portfolio/shared";
import { issueTicket, UUID_RE } from "./security.ts";
import { brokenPool, captureLogger, silentLogger, testClock, testConfig, TICKET_SECRET, useTestDatabase } from "./test/helpers.ts";

const db = useTestDatabase();
const WEB = "http://localhost:5180";

function build(over: Partial<AppDeps> & { env?: Record<string, string> } = {}) {
  const clock = testClock();
  const { env, ...deps } = over;
  const app = createApp({ config: testConfig(env), pool: db(), logger: silentLogger(), now: clock.now, ...deps });
  return { app, clock };
}

/** A ticket issued 10 seconds before the clock's current time. */
function goodTicket(clock: ReturnType<typeof testClock>): string {
  return issueTicket(TICKET_SECRET, clock.now() - 10_000);
}

function body(clock: ReturnType<typeof testClock>, extra: Record<string, unknown> = {}) {
  return { name: "Ada Lovelace", email: "ada@example.com", message: "Hello, I would like to talk about a role.", ticket: goodTicket(clock), ...extra };
}

async function counts() {
  const { rows } = await db().query<{ m: number; o: number }>(
    "select (select count(*)::int from contact_messages) as m, (select count(*)::int from email_outbox) as o",
  );
  return rows[0]!;
}

afterEach(() => {
  setSendingPaused(false);
});

describe("GET /api/contact/ticket", () => {
  it("returns a signed timestamp from the clock", async () => {
    const { app, clock } = build();
    const res = await request(app).get("/api/contact/ticket").expect(200);
    expect(res.body).toEqual({ ticket: issueTicket(TICKET_SECRET, clock.now()) });
  });

  it("a ticket from the endpoint is accepted once it is old enough", async () => {
    const { app, clock } = build();
    const t = (await request(app).get("/api/contact/ticket")).body as { ticket: string };
    clock.advance(3_000);
    const res = await request(app).post("/api/contact").send(body(clock, { ticket: t.ticket })).expect(202);
    expect((res.body as { id: string }).id).toMatch(UUID_RE);
    expect(await counts()).toEqual({ m: 1, o: 1 });
  });
});

describe("POST /api/contact", () => {
  it("stores the message and one owner_notify row in one go, returns id and token once, never cached", async () => {
    const { app, clock } = build();
    const res = await request(app)
      .post("/api/contact")
      .set("User-Agent", "u".repeat(400))
      .send(body(clock, { name: "  Ada  ", company: " Acme ", extra: "dropped" }))
      .expect(202);
    const { id, token } = res.body as { id: string; token: string };
    expect(Object.keys(res.body as object).sort()).toEqual(["id", "token"]);
    expect(id).toMatch(UUID_RE);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(res.headers["cache-control"]).toBe("no-store");

    const { rows } = await db().query(
      `select *, extract(epoch from (status_token_expires_at - created_at)) as ttl from contact_messages`,
    );
    expect(rows).toHaveLength(1);
    const m = rows[0] as Record<string, unknown>;
    expect(m.id).toBe(id);
    expect(m.name).toBe("Ada");
    expect(m.company).toBe("Acme");
    expect(m.email).toBe("ada@example.com");
    expect(m.status_token_hash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(Number(m.ttl)).toBeCloseTo(15 * 60, 0);
    expect(m.ip_hmac).toMatch(/^[0-9a-f]{64}$/);
    expect(String(m.ip_hmac)).not.toContain("127.0.0.1");
    expect(m).not.toHaveProperty("user_agent");

    const { rows: out } = await db().query("select kind, status, attempts, message_id from email_outbox");
    expect(out).toEqual([{ kind: "owner_notify", status: "pending", attempts: 0, message_id: id }]);
  });

  it("stores an empty or null company as null", async () => {
    const { app, clock } = build();
    await request(app).post("/api/contact").send(body(clock, { company: "" })).expect(202);
    await request(app).post("/api/contact").send(body(clock, { company: null })).expect(202);
    const { rows } = await db().query("select company from contact_messages");
    expect(rows).toEqual([{ company: null }, { company: null }]);
  });

  it("refuses NUL in name, email, message and company with a 400, never a database error", async () => {
    const { app, clock } = build();
    const cases: Record<string, string> = {
      name: "Ada\u0000Lovelace",
      email: "ada\u0000@example.com",
      message: "Hello there\u0000, a message with NUL.",
      company: "Acme\u0000",
    };
    for (const [field, value] of Object.entries(cases)) {
      const res = await request(app).post("/api/contact").send(body(clock, { [field]: value })).expect(400);
      expect(Object.keys((res.body as { errors: object }).errors), field).toEqual([field]);
    }
    expect(await counts()).toEqual({ m: 0, o: 0 });
  });

  it("refuses line breaks, separators, bidi and control characters in name and company; keeps line breaks in message", async () => {
    const { app, clock } = build();
    const oneLine = [
      "Ada\r\nBcc: evil@example.com",
      "Ada\nEmail: fake@evil.example\n\nMessage:\nforged",
      "Ada\u2028Lovelace",
      "Ada\u202ELovelace",
      "Ada\u0007\u001b[31mLovelace",
    ];
    for (const field of ["name", "company"]) {
      for (const value of oneLine) {
        const res = await request(app).post("/api/contact").send(body(clock, { [field]: value })).expect(400);
        expect(Object.keys((res.body as { errors: object }).errors), `${field}: ${JSON.stringify(value)}`).toEqual([field]);
      }
    }
    for (const value of ["Hello\u202Ethere, a message.", "Hello there\u0007, a message."]) {
      const res = await request(app).post("/api/contact").send(body(clock, { message: value })).expect(400);
      expect(Object.keys((res.body as { errors: object }).errors)).toEqual(["message"]);
    }
    expect(await counts()).toEqual({ m: 0, o: 0 });
    await request(app).post("/api/contact").send(body(clock, { message: "Hello,\r\n\n\tline two of my message." })).expect(202);
    expect(await counts()).toEqual({ m: 1, o: 1 });
  });

  it("adds a visitor_ack row only when the switch is on", async () => {
    const off = build();
    await request(off.app).post("/api/contact").send(body(off.clock)).expect(202);
    expect((await db().query("select 1 from email_outbox where kind = 'visitor_ack'")).rows).toHaveLength(0);

    const on = build({ env: { VISITOR_ACK: "true" } });
    const res = await request(on.app).post("/api/contact").send(body(on.clock)).expect(202);
    const { rows } = await db().query("select kind from email_outbox where message_id = $1 order by kind", [(res.body as { id: string }).id]);
    expect(rows).toEqual([{ kind: "owner_notify" }, { kind: "visitor_ack" }]);
  });

  it("sends NOTIFY email_outbox after the commit", async () => {
    const listener = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await listener.connect();
    try {
      await listener.query("listen email_outbox");
      const got = new Promise<string>((resolve) => listener.once("notification", (n: pg.Notification) => resolve(n.channel)));
      const { app, clock } = build();
      await request(app).post("/api/contact").send(body(clock)).expect(202);
      await expect(got).resolves.toBe("email_outbox");
    } finally {
      await listener.end();
    }
  });

  it("returns 400 with field names and short messages only", async () => {
    const { app, clock } = build();
    const res = await request(app)
      .post("/api/contact")
      .send({ name: "", email: "visitor-typed@nowhere", message: "short", ticket: goodTicket(clock) })
      .expect(400);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(Object.keys((res.body as { errors: object }).errors).sort()).toEqual(["email", "message", "name"]);
    expect(JSON.stringify(res.body)).not.toContain("visitor-typed");
    expect(await counts()).toEqual({ m: 0, o: 0 });
  });

  it("returns 400 for a missing body, a non-JSON body and malformed JSON, without internals", async () => {
    const { app } = build();
    await request(app).post("/api/contact").expect(400);
    await request(app).post("/api/contact").set("Content-Type", "text/plain").send("name=a").expect(400);
    const bad = await request(app).post("/api/contact").set("Content-Type", "application/json").send('{"name": "secret-words",').expect(400);
    expect(bad.body).toEqual({ error: "invalid_json" });
  });

  it("returns 413 with a JSON body when the body is over 10 KB", async () => {
    const { app, clock } = build();
    const res = await request(app).post("/api/contact").send(body(clock, { message: "x".repeat(11 * 1024) })).expect(413);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.body).toEqual({ error: "payload_too_large" });
    expect(await counts()).toEqual({ m: 0, o: 0 });
  });

  describe("trap rules: a hit looks like success and stores nothing", () => {
    async function expectFake(res: request.Response) {
      expect(res.status).toBe(202);
      expect(res.headers["cache-control"]).toBe("no-store");
      const { id, token } = res.body as { id: string; token: string };
      expect(Object.keys(res.body as object).sort()).toEqual(["id", "token"]);
      expect(id).toMatch(UUID_RE);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(await counts()).toEqual({ m: 0, o: 0 });
    }

    it("trap field filled with any value other than empty", async () => {
      const { app, clock } = build();
      for (const value of ["http://spam.example", " ", 0, null, false, {}, ["x"], "x".repeat(9_000)]) {
        await expectFake(await request(app).post("/api/contact").send(body(clock, { website_url_confirm: value })));
      }
    });

    it("an empty or absent trap field is not a hit", async () => {
      const { app, clock } = build();
      await request(app).post("/api/contact").send(body(clock, { website_url_confirm: "" })).expect(202);
      await request(app).post("/api/contact").send(body(clock)).expect(202);
      expect(await counts()).toEqual({ m: 2, o: 2 });
    });

    it("a filled trap wins over every other check except validation", async () => {
      const { app, clock } = build();
      const old = issueTicket(TICKET_SECRET, clock.now() - 3 * 60 * 60 * 1000);
      await expectFake(await request(app).post("/api/contact").send(body(clock, { ticket: old, website_url_confirm: "x" })));
    });

    it("forged ticket", async () => {
      const { app, clock } = build();
      const forged = issueTicket("not-the-secret-not-the-secret-not-the", clock.now() - 10_000);
      await expectFake(await request(app).post("/api/contact").send(body(clock, { ticket: forged })));
      await expectFake(await request(app).post("/api/contact").send(body(clock, { ticket: "garbage" })));
    });

    it("ticket too young (under 3 seconds)", async () => {
      const { app, clock } = build();
      const ticket = issueTicket(TICKET_SECRET, clock.now() - 2_999);
      await expectFake(await request(app).post("/api/contact").send(body(clock, { ticket })));
    });

    it("a correctly signed ticket over 2 hours old is not a trap: 400 on ticket, nothing stored", async () => {
      const { app, clock } = build();
      const ticket = issueTicket(TICKET_SECRET, clock.now() - 2 * 60 * 60 * 1000 - 1);
      const res = await request(app).post("/api/contact").send(body(clock, { ticket })).expect(400);
      expect(res.body).toEqual({ errors: { ticket: CONTACT_TICKET_EXPIRED_MESSAGE } });
      expect(await counts()).toEqual({ m: 0, o: 0 });
    });

    it("a forged ticket that is also old stays a trap hit", async () => {
      const { app, clock } = build();
      const forgedOld = issueTicket("not-the-secret-not-the-secret-not-the", clock.now() - 3 * 60 * 60 * 1000);
      await expectFake(await request(app).post("/api/contact").send(body(clock, { ticket: forgedOld })));
    });

    it("the same ticket at exactly 3 seconds and 2 hours is accepted", async () => {
      const { app, clock } = build();
      await request(app).post("/api/contact").send(body(clock, { ticket: issueTicket(TICKET_SECRET, clock.now() - 3_000) })).expect(202);
      await request(app).post("/api/contact").send(body(clock, { ticket: issueTicket(TICKET_SECRET, clock.now() - 7_200_000) })).expect(202);
      expect(await counts()).toEqual({ m: 2, o: 2 });
    });
  });

  it("rate limit: the 6th request in an hour from one address gets 429 JSON", async () => {
    const { app, clock } = build({ env: { RATE_LIMIT_PER_HOUR: "5" } });
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post("/api/contact").send(body(clock)).expect(202);
      expect(res.headers["ratelimit-policy"]).toBeDefined();
    }
    const res = await request(app).post("/api/contact").send(body(clock)).expect(429);
    expect(res.body).toEqual({ error: "rate_limited" });
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.headers["ratelimit"]).toBeDefined();
    expect(await counts()).toEqual({ m: 5, o: 5 });
  });

  it("invalid and oversized requests count toward the 5 an hour", async () => {
    const { app, clock } = build({ env: { RATE_LIMIT_PER_HOUR: "5" } });
    await request(app).post("/api/contact").send({ name: "" }).expect(400);
    await request(app).post("/api/contact").set("Content-Type", "application/json").send("{bad").expect(400);
    await request(app).post("/api/contact").send(body(clock, { message: "x".repeat(11 * 1024) })).expect(413);
    await request(app).post("/api/contact").send(body(clock, { website_url_confirm: "x" })).expect(202);
    await request(app).post("/api/contact").send(body(clock)).expect(202);
    const res = await request(app).post("/api/contact").send(body(clock)).expect(429);
    expect(res.body).toEqual({ error: "rate_limited" });
    expect(await counts()).toEqual({ m: 1, o: 1 });
  });

  it("a database failure returns 500 with no internals", async () => {
    const { app, clock } = build({ pool: await brokenPool() });
    const res = await request(app).post("/api/contact").send(body(clock)).expect(500);
    expect(res.body).toEqual({ error: "internal" });
  });
});

describe("GET /api/contact/:id/status", () => {
  async function submit() {
    const built = build();
    const res = await request(built.app).post("/api/contact").send(body(built.clock)).expect(202);
    return { ...built, ...(res.body as { id: string; token: string }) };
  }

  it("returns only the stage, with no-store", async () => {
    const { app, id, token } = await submit();
    const res = await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200);
    expect(res.body).toEqual({ stage: "received" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("maps each owner_notify state to its stage", async () => {
    const { app, id, token } = await submit();
    const cases: [string, string][] = [
      ["status = 'sending', locked_at = now(), attempts = 1", "sending"],
      ["status = 'sent', sent_at = now()", "sent"],
      ["status = 'pending', attempts = 1, next_attempt_at = now() + interval '1 minute'", "delayed"],
      ["status = 'pending', attempts = 0, last_error_code = 'config:EAUTH:535'", "delayed"],
      ["status = 'pending', attempts = 0, last_error_code = null", "received"],
      ["status = 'dead', dead_at = now()", "saved"],
      ["status = 'cancelled', dead_at = null", "saved"],
    ];
    for (const [set, stage] of cases) {
      await db().query(`update email_outbox set ${set} where message_id = $1 and kind = 'owner_notify'`, [id]);
      const res = await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200);
      expect(res.body, set).toEqual({ stage });
    }
  });

  it("the visitor_ack row does not change the stage", async () => {
    const built = build({ env: { VISITOR_ACK: "true" } });
    const { id, token } = (await request(built.app).post("/api/contact").send(body(built.clock)).expect(202)).body as { id: string; token: string };
    await db().query("update email_outbox set status = 'dead', dead_at = now() where kind = 'visitor_ack'");
    const res = await request(built.app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200);
    expect(res.body).toEqual({ stage: "received" });
  });

  it("wrong token, unknown id, malformed id, missing token and expired token all give the same 404", async () => {
    const { app, id, token } = await submit();
    const wrongToken = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    const attempts = [
      request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", wrongToken),
      request(app).get(`/api/contact/${randomUUID()}/status`).set("X-Status-Token", token),
      request(app).get(`/api/contact/not-a-uuid/status`).set("X-Status-Token", token),
      request(app).get(`/api/contact/%E0%A4%A/status`).set("X-Status-Token", token),
      request(app).get(`/api/contact/%/status`).set("X-Status-Token", token),
      request(app).get(`/api/contact/${id}/status`),
      request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", "x".repeat(500)),
    ];
    const results = [];
    for (const a of attempts) results.push(await a);
    await db().query("update contact_messages set status_token_expires_at = now() - interval '1 second' where id = $1", [id]);
    results.push(await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token));

    for (const r of results) {
      expect(r.status).toBe(404);
      expect(r.body).toEqual({ error: "not_found" });
      expect(r.headers["cache-control"]).toBe("no-store");
      expect(r.headers["content-type"]).toBe(results[0]!.headers["content-type"]);
    }
  });

  it("has its own limit of 120 a minute", async () => {
    const config = testConfig();
    config.limits.statusPerMinute = 120;
    const app = createApp({ config, pool: db(), logger: silentLogger() });
    const url = `/api/contact/${randomUUID()}/status`;
    for (let i = 0; i < 120; i++) await request(app).get(url).set("X-Status-Token", "t").expect(404);
    const res = await request(app).get(url).set("X-Status-Token", "t").expect(429);
    expect(res.body).toEqual({ error: "rate_limited" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});

describe("GET /api/health", () => {
  it("ok when the database answers and nothing died", async () => {
    const { app } = build();
    const res = await request(app).get("/api/health").expect(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("degraded when an owner_notify row died in the last 7 days; ok again after 7 days", async () => {
    const { app, clock } = build();
    const { id } = (await request(app).post("/api/contact").send(body(clock)).expect(202)).body as { id: string };
    await db().query("update email_outbox set status = 'dead', dead_at = now() - interval '6 days' where message_id = $1", [id]);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "degraded" });
    await db().query("update email_outbox set dead_at = now() - interval '8 days' where message_id = $1", [id]);
    clock.advance(5_000);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
  });

  it("a dead visitor_ack row does not degrade health", async () => {
    const { app, clock } = build({ env: { VISITOR_ACK: "true" } });
    await request(app).post("/api/contact").send(body(clock)).expect(202);
    await db().query("update email_outbox set status = 'dead', dead_at = now() where kind = 'visitor_ack'");
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
  });

  it("degraded when the database is unreachable", async () => {
    const { app } = build({ pool: await brokenPool() });
    const res = await request(app).get("/api/health").expect(200);
    expect(res.body).toEqual({ status: "degraded" });
  });

  it("caches the database answer for 5 seconds", async () => {
    const { app, clock } = build();
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
    const { id } = (await request(app).post("/api/contact").send(body(clock)).expect(202)).body as { id: string };
    await db().query("update email_outbox set status = 'dead', dead_at = now() where message_id = $1", [id]);
    clock.advance(4_999);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
    clock.advance(1);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "degraded" });
  });

  it("HEALTH_DB_CACHE_SECONDS sets how long the database answer is reused", async () => {
    const { app, clock } = build({ env: { HEALTH_DB_CACHE_SECONDS: "600" } });
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
    const { id } = (await request(app).post("/api/contact").send(body(clock)).expect(202)).body as { id: string };
    await db().query("update email_outbox set status = 'dead', dead_at = now() where message_id = $1", [id]);
    clock.advance(599_999);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
    clock.advance(1);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "degraded" });
  });

  it("answers within HEALTH_WAIT_MS while the database is slow (a cold start), then uses the late answer", async () => {
    let release: (() => void) | undefined;
    const slow = {
      query: () => new Promise((resolve) => (release = () => resolve({ rows: [{ degraded: false }] }))),
    } as unknown as pg.Pool;
    const { app } = build({ pool: slow });
    const started = Date.now();
    expect((await request(app).get("/api/health").expect(200)).body).toEqual({ status: "degraded" });
    const took = Date.now() - started;
    expect(took).toBeGreaterThanOrEqual(HEALTH_WAIT_MS - 50);
    expect(took).toBeLessThan(HEALTH_WAIT_MS + 1_500);
    release!();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect((await request(app).get("/api/health")).body).toEqual({ status: "ok" });
  }, 10_000);

  it("degraded while the worker has paused sending", async () => {
    const { app } = build();
    setSendingPaused(true);
    expect((await request(app).get("/api/health")).body).toEqual({ status: "degraded" });
  });
});

describe("HTTP basics", () => {
  it("CORS: the web origin gets the headers; another origin does not", async () => {
    const { app } = build();
    const ok = await request(app).get("/api/health").set("Origin", WEB);
    expect(ok.headers["access-control-allow-origin"]).toBe(WEB);
    expect(ok.headers["vary"]).toMatch(/Origin/);

    const pre = await request(app)
      .options("/api/contact")
      .set("Origin", WEB)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type, x-status-token")
      .expect(204);
    expect(pre.headers["access-control-allow-origin"]).toBe(WEB);
    expect(pre.headers["access-control-allow-methods"]).toBe("GET, POST");
    expect(pre.headers["access-control-allow-headers"]).toBe("Content-Type, X-Status-Token");

    const other = await request(app).get("/api/health").set("Origin", "https://evil.example");
    expect(other.headers["access-control-allow-origin"]).toBeUndefined();
    const otherPre = await request(app).options("/api/contact").set("Origin", "https://evil.example").set("Access-Control-Request-Method", "POST");
    expect(otherPre.headers["access-control-allow-origin"]).toBeUndefined();
    expect(otherPre.headers["access-control-allow-methods"]).toBeUndefined();
  });

  it("helmet headers are set and the framework is not named", async () => {
    const { app } = build();
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toBe("default-src 'none';frame-ancestors 'none'");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("unknown paths get a JSON 404", async () => {
    const { app } = build();
    const res = await request(app).get("/api/nothing-here").expect(404);
    expect(res.body).toEqual({ error: "not_found" });
    await request(app).post("/api/contact/ticket").expect(404);
  });
});

describe("logs", () => {
  it("never contain the visitor's name, email, message, company or status token", async () => {
    const { logger, text } = captureLogger();
    const { app, clock } = build({ logger });
    const secret = { name: "Zebulon Quillfeather", email: "zebulon.private@example.org", message: "My very private message text 7f3a", company: "Hidden Co 91" };

    const ok = await request(app).post("/api/contact").set("Origin", WEB).send(body(clock, secret)).expect(202);
    await request(app).post("/api/contact").send({ ...secret, email: "zebulon.private@", ticket: goodTicket(clock) }).expect(400);
    await request(app).post("/api/contact").set("Content-Type", "application/json").send(`{"email":"zebulon.private@example.org","message":"My very private message text 7f3a"`).expect(400);
    await request(app).post("/api/contact").send(body(clock, { ...secret, website_url_confirm: "x" })).expect(202);
    const { id, token } = ok.body as { id: string; token: string };
    await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", token).expect(200);
    await request(app).get(`/api/contact/${id}/status`).set("X-Status-Token", "wrong").expect(404);

    // Direct calls that a careless handler might make are censored by the redaction list.
    logger.info({ email: secret.email, body: { message: secret.message, name: secret.name }, headers: { "x-status-token": token } }, "careless");

    await new Promise((r) => setImmediate(r));
    const out = text();
    expect(out).toContain("contact accepted");
    expect(out).toContain("contact trap hit");
    expect(out).toContain("[redacted]");
    for (const value of [secret.name, "zebulon.private", secret.message, "7f3a", secret.company, token]) {
      expect(out).not.toContain(value);
    }
  });
});
