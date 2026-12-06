// The Vercel function entry (src/vercel.ts) against the real portfolio_test database: the app is made on the first
// request (not at import), reused after, a bad configuration answers 500 without leaking anything, and a request
// under a (fake) Vercel request context keeps the function alive until the inline send is done. The bundled build
// of this entry is exercised by scripts/smoke.mjs.
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { issueTicket } from "./security.ts";
import { captureLogger, silentLogger, TEST_DATABASE, testDatabaseUrl, TICKET_SECRET, useTestDatabase } from "./test/helpers.ts";
import { insertMessage, outboxRow, VISITOR } from "./test/outbox.ts";
import { createVercelHandler, type VercelState } from "./vercel.ts";
import { setRequestContextForTests } from "./wait-until.ts";

const db = useTestDatabase();
let mailDir = "";
beforeAll(async () => {
  mailDir = await mkdtemp(join(tmpdir(), "portfolio-vercel-mail-"));
});
afterAll(async () => {
  await rm(mailDir, { recursive: true, force: true });
});

const states: VercelState[] = [];
afterEach(async () => {
  setRequestContextForTests(undefined);
  for (const s of states.splice(0)) {
    await s.worker.stop();
    await s.pool.end();
  }
});

/** The function's environment, on portfolio_test. json mail (off Vercel only) so a send can be checked as a file. */
function env(extra: Record<string, string> = {}): Record<string, string> {
  return {
    DATABASE_URL: testDatabaseUrl(),
    WEB_ORIGIN: "http://localhost:5180",
    TICKET_SECRET,
    IP_HMAC_SECRET: "test-ip-secret-0123456789abcdef0123456789abcd",
    OWNER_EMAIL: "owner@example.com",
    MAIL_FROM: "Portfolio <no-reply@localhost>",
    MAIL_TRANSPORT: "json",
    MAIL_OUT_DIR: mailDir,
    RATE_LIMIT_STORE: "postgres",
    ...extra,
  };
}

function handler(extra: Record<string, string> = {}) {
  return createVercelHandler({ env: env(extra), logger: silentLogger() });
}

/** The handler's state after its first request, checked to be on portfolio_test and kept for cleanup. */
async function stateOf(h: ReturnType<typeof handler>): Promise<VercelState> {
  const s = h.state();
  if (!s) throw new Error("no app yet");
  if (!states.includes(s)) states.push(s);
  const { rows } = await s.pool.query<{ db: string }>("select current_database() as db");
  expect(rows[0]!.db).toBe(TEST_DATABASE);
  return s;
}

describe("Vercel function entry", () => {
  it("makes nothing at import or creation; the app, config and a small pool on the first request, reused after", async () => {
    const h = handler();
    expect(h.state()).toBeUndefined();
    const res = await request(h).get("/api/contact/ticket").expect(200);
    expect(typeof (res.body as { ticket: string }).ticket).toBe("string");
    const s = await stateOf(h);
    expect(s.config.dbPoolMax).toBe(5); // VERCEL unset here; 2 on Vercel (config.test.ts)
    await request(h).get("/api/health").expect(200);
    expect(h.state()).toBe(s);
  });

  it("serves every route of the app, including 404s and the counter", async () => {
    const h = handler();
    await request(h).get("/api/nope").expect(404, { error: "not_found" });
    await request(h).post("/api/visit").set("Origin", "http://localhost:5180").set("User-Agent", "Mozilla/5.0").expect(204);
    const stats = await request(h).get("/api/stats").expect(200);
    expect(stats.body).toEqual({ visitors: 1, likes: 0, liked: false });
    await stateOf(h);
  });

  it("a bad configuration: every request answers 500 { error: internal }, logged once by variable name only", async () => {
    const cap = captureLogger();
    const h = createVercelHandler({ env: { ...env(), TICKET_SECRET: "short", VERCEL: "1" }, logger: cap.logger });
    const res = await request(h).get("/api/contact/ticket").expect(500);
    expect(res.body).toEqual({ error: "internal" });
    expect(res.headers["cache-control"]).toBe("no-store");
    await request(h).get("/api/health").expect(500);
    const lines = cap.text().trim().split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("TICKET_SECRET");
    expect(lines[0]).toContain("MAIL_TRANSPORT"); // json is refused on Vercel
    expect(cap.text()).not.toContain("short");
    expect(h.state()).toBeUndefined();
  });

  it("on Vercel: POST /api/contact answers 202 and the mail goes under waitUntil (the lazily loaded transport)", async () => {
    const handed: Promise<unknown>[] = [];
    setRequestContextForTests({ waitUntil: (p) => handed.push(p) });
    const h = handler();
    const res = await request(h)
      .post("/api/contact")
      .send({ ...VISITOR, ticket: issueTicket(TICKET_SECRET, Date.now() - 10_000) })
      .expect(202);
    expect(handed).toHaveLength(1);
    await handed[0];
    const { id } = res.body as { id: string };
    const { rows } = await db().query<{ status: string }>("select status from email_outbox where message_id = $1 and kind = 'owner_notify'", [id]);
    expect(rows[0]!.status).toBe("sent");
    expect((await readdir(mailDir)).length).toBeGreaterThan(0);
    await stateOf(h);
  });

  it("on Vercel: a row waiting for a retry goes on a later request (the nudge), still under waitUntil", async () => {
    const { outbox } = await insertMessage(db());
    const handed: Promise<unknown>[] = [];
    setRequestContextForTests({ waitUntil: (p) => handed.push(p) });
    const h = handler();
    await request(h).get("/api/stats").expect(200);
    expect(handed).toHaveLength(1);
    await handed[0];
    expect((await outboxRow(db(), outbox.owner_notify!)).status).toBe("sent");
    await stateOf(h);
  });

  it("off Vercel (no request context): the same request still sends, fire-and-forget", async () => {
    const { outbox } = await insertMessage(db());
    const h = handler();
    await request(h).get("/api/stats").expect(200);
    for (let i = 0; i < 100 && (await outboxRow(db(), outbox.owner_notify!)).status !== "sent"; i++) await new Promise((r) => setTimeout(r, 50));
    expect((await outboxRow(db(), outbox.owner_notify!)).status).toBe("sent");
    await stateOf(h);
  });
});
