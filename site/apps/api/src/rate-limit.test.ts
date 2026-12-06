// The Postgres rate-limit store (RATE_LIMIT_STORE=postgres) against the real portfolio_test database: the same
// limits, answers and headers as the memory store, one count shared by every instance, the caller kept only as an
// HMAC, and windows that are over cleaned up by the retention sweep.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";
import { PostgresRateLimitStore } from "./rate-limit.ts";
import { ipHmac, issueTicket } from "./security.ts";
import { silentLogger, testClock, testConfig, TICKET_SECRET, useTestDatabase } from "./test/helpers.ts";
import { runRetentionIfDue } from "./worker/maintenance.ts";

const db = useTestDatabase();
const SECRET = testConfig().ipHmacSecret;
const WEB = testConfig().webOrigin;

function store(bucket = "test", windowMs = 60_000): PostgresRateLimitStore {
  const s = new PostgresRateLimitStore(db(), SECRET, bucket);
  s.init({ windowMs } as never);
  return s;
}

/** An app that is one "instance": its own limiters, the shared database. */
function instance(env: Record<string, string> = {}) {
  const clock = testClock(Date.now());
  const app = createApp({ config: testConfig({ RATE_LIMIT_STORE: "postgres", ...env }), pool: db(), logger: silentLogger(), now: clock.now });
  return { app, clock };
}

const body = (clock: ReturnType<typeof testClock>) => ({
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "Hello, I would like to talk about a role.",
  ticket: issueTicket(TICKET_SECRET, clock.now() - 10_000),
});

describe("PostgresRateLimitStore", () => {
  it("counts per bucket and caller in a fixed window that starts at the first hit", async () => {
    const s = store("a", 60_000);
    const before = Date.now();
    const one = await s.increment("1.2.3.4");
    expect(one.totalHits).toBe(1);
    expect(one.resetTime!.getTime()).toBeGreaterThanOrEqual(before + 59_000);
    expect((await s.increment("1.2.3.4")).totalHits).toBe(2);
    const third = await s.increment("1.2.3.4");
    expect(third.totalHits).toBe(3);
    expect(third.resetTime!.getTime()).toBe(one.resetTime!.getTime()); // the window does not slide
    expect((await s.increment("5.6.7.8")).totalHits).toBe(1);
    expect((await store("b").increment("1.2.3.4")).totalHits).toBe(1);
    expect(await s.get("1.2.3.4")).toEqual({ totalHits: 3, resetTime: one.resetTime });
    expect(await s.get("9.9.9.9")).toBeUndefined();
  });

  it("starts again at 1 once the window is over", async () => {
    const s = store();
    await s.increment("1.2.3.4");
    await s.increment("1.2.3.4");
    await db().query("update rate_limits set reset_at = now() - interval '1 second'");
    expect(await s.get("1.2.3.4")).toBeUndefined();
    const r = await s.increment("1.2.3.4");
    expect(r.totalHits).toBe(1);
    expect(r.resetTime!.getTime()).toBeGreaterThan(Date.now() + 50_000);
  });

  it("keeps the caller only as the contact form's ip_hmac, never the address", async () => {
    await store().increment("1.2.3.4");
    const { rows } = await db().query<{ ip_hmac: string }>("select ip_hmac from rate_limits");
    expect(rows).toEqual([{ ip_hmac: ipHmac(SECRET, "1.2.3.4") }]);
    expect(JSON.stringify(rows)).not.toContain("1.2.3.4");
  });

  it("decrement never goes below 0; resetKey and resetAll clear", async () => {
    const s = store();
    await s.increment("k");
    await s.decrement("k");
    await s.decrement("k");
    expect((await s.get("k"))?.totalHits).toBe(0);
    await s.increment("k");
    await s.resetKey("k");
    expect(await s.get("k")).toBeUndefined();
    await s.increment("k");
    await s.increment("j");
    await s.resetAll();
    expect(await s.get("j")).toBeUndefined();
  });

  it("concurrent hits are all counted (one upsert each)", async () => {
    const s = store();
    const results = await Promise.all(Array.from({ length: 20 }, () => s.increment("burst")));
    expect(results.map((r) => r.totalHits).sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it("the retention sweep deletes windows that are over and keeps live ones", async () => {
    const s = store();
    await s.increment("old");
    await s.increment("live");
    await db().query("update rate_limits set reset_at = now() - interval '1 minute' where ip_hmac = $1", [ipHmac(SECRET, "old")]);
    expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 0, visitors: 0, likes: 0, rateLimits: 1 });
    const { rows } = await db().query<{ ip_hmac: string }>("select ip_hmac from rate_limits");
    expect(rows).toEqual([{ ip_hmac: ipHmac(SECRET, "live") }]);
  });
});

describe("the API with RATE_LIMIT_STORE=postgres", () => {
  it("POST /api/contact: the same limit, 429 body and RateLimit headers as the memory store, shared by two instances", async () => {
    const a = instance({ RATE_LIMIT_PER_HOUR: "2" });
    const b = instance({ RATE_LIMIT_PER_HOUR: "2" });
    const first = await request(a.app).post("/api/contact").send(body(a.clock)).expect(202);
    expect(first.headers["ratelimit-policy"]).toMatch(/q=2; w=3600/);
    await request(b.app).post("/api/contact").send(body(b.clock)).expect(202);
    const over = await request(a.app).post("/api/contact").send(body(a.clock)).expect(429);
    expect(over.body).toEqual({ error: "rate_limited" });
    expect(over.headers["cache-control"]).toBe("no-store");
    expect(over.headers.ratelimit).toMatch(/r=0; t=\d+/);
    // the memory store gives the same answers for the same limit
    const mem = createApp({ config: testConfig({ RATE_LIMIT_PER_HOUR: "2" }), pool: db(), logger: silentLogger(), now: a.clock.now });
    await request(mem).post("/api/contact").send(body(a.clock)).expect(202);
    await request(mem).post("/api/contact").send(body(a.clock)).expect(202);
    const memOver = await request(mem).post("/api/contact").send(body(a.clock)).expect(429);
    expect(memOver.body).toEqual(over.body);
    expect(Object.keys(memOver.headers).filter((h) => h.startsWith("ratelimit")).sort()).toEqual(
      Object.keys(over.headers).filter((h) => h.startsWith("ratelimit")).sort(),
    );
  });

  it("the counter routes keep their own budgets (visit, like, stats) across instances", async () => {
    const env = { VISIT_LIMIT_PER_HOUR: "1", STATS_LIMIT_PER_HOUR: "2", LIKE_LIMIT_PER_HOUR: "1" };
    const a = instance(env).app;
    const b = instance(env).app;
    await request(a).post("/api/visit").set("Origin", WEB).set("User-Agent", "Mozilla/5.0").expect(204);
    expect((await request(b).post("/api/visit").set("Origin", WEB).set("User-Agent", "Mozilla/5.0").expect(429)).body).toEqual({ error: "rate_limited" });
    await request(a).get("/api/stats").expect(200);
    await request(b).get("/api/stats").expect(200);
    await request(a).get("/api/stats").expect(429);
    await request(b).put("/api/like").set("Origin", WEB).expect(200);
    await request(a).delete("/api/like").set("Origin", WEB).expect(429);
    const { rows } = await db().query<{ bucket: string; hits: number }>("select bucket, hits from rate_limits order by bucket");
    expect(rows).toEqual([
      { bucket: "like", hits: 2 },
      { bucket: "stats", hits: 3 },
      { bucket: "visit", hits: 2 },
    ]);
  });

  it("the status poll limit is per minute", async () => {
    const a = instance().app;
    await request(a).get("/api/contact/00000000-0000-4000-8000-000000000000/status").set("X-Status-Token", "t").expect(404);
    const { rows } = await db().query<{ bucket: string; secs: number }>("select bucket, extract(epoch from reset_at - now())::int as secs from rate_limits");
    expect(rows[0]!.bucket).toBe("status");
    expect(rows[0]!.secs).toBeGreaterThan(50);
    expect(rows[0]!.secs).toBeLessThanOrEqual(60);
  });
});
