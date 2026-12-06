// The unique visitor count and the like button (Phase 7d) against portfolio_test.
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp, type AppDeps } from "./app.ts";
import { COUNTER_BODY_LIMIT_BYTES } from "./counter.ts";
import { counterAddress, counterHmac, ipHmac, isBotUserAgent } from "./security.ts";
import { brokenPool, captureLogger, silentLogger, testConfig, useTestDatabase } from "./test/helpers.ts";
import { runRetentionIfDue } from "./worker/maintenance.ts";

const db = useTestDatabase();
const WEB = "http://localhost:5180";
const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** TRUST_PROXY=1 so each test can pick the caller's address with X-Forwarded-For. */
function build(over: Partial<AppDeps> & { env?: Record<string, string> } = {}) {
  const { env, ...deps } = over;
  return createApp({ config: testConfig({ TRUST_PROXY: "1", ...env }), pool: db(), logger: silentLogger(), ...deps });
}

type App = ReturnType<typeof build>;

/** Requests from one address, sent by the site's page (Origin WEB) unless another origin, or none, is given. */
function caller(app: App, ip: string, ua: string | null = BROWSER, origin: string | null = WEB) {
  const withHeaders = (t: request.Test) => {
    t.set("X-Forwarded-For", ip);
    if (ua !== null) t.set("User-Agent", ua);
    if (origin !== null) t.set("Origin", origin);
    return t;
  };
  return {
    visit: () => withHeaders(request(app).post("/api/visit")),
    stats: () => withHeaders(request(app).get("/api/stats")),
    like: () => withHeaders(request(app).put("/api/like")),
    unlike: () => withHeaders(request(app).delete("/api/like")),
  };
}

async function rows(): Promise<{ visitors: number; likes: number; foldedVisitors: number; foldedLikes: number }> {
  const { rows: r } = await db().query<{ v: number; l: number; fv: number; fl: number }>(
    `select (select count(*)::int from site_visitors) as v, (select count(*)::int from site_likes) as l,
            folded_visitors as fv, folded_likes as fl from site_counts`,
  );
  return { visitors: r[0]!.v, likes: r[0]!.l, foldedVisitors: r[0]!.fv, foldedLikes: r[0]!.fl };
}

describe("the bot filter", () => {
  it("passes real browsers", () => {
    for (const ua of [
      BROWSER,
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
      // The CUBOT phone brand, as its phones send it.
      "Mozilla/5.0 (Linux; Android 10; CUBOT_X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.230 Mobile Safari/537.36",
      "Mozilla/5.0 (Linux; Android 9; CUBOT P30 Build/PPR1.180610.011) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.163 Mobile Safari/537.36",
      "Mozilla/5.0 (Linux; Android 12; Cubot KingKong 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Mobile Safari/537.36",
      // "monitor" and "preview" inside an ordinary browser string.
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 MonitorApp/2.1",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15 TechnologyPreview",
    ]) {
      expect(isBotUserAgent(ua), ua).toBe(false);
    }
  });

  it("stops crawlers, previews, headless browsers, audit tools, HTTP libraries, and a missing or blank value (any case)", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.69 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
      "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)",
      "TelegramBot (like TwitterBot)",
      "WhatsApp/2.23.20.0 A",
      "Mozilla/5.0 (compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)",
      "Pingdom.com_bot_version_1.4_(http://www.pingdom.com/)",
      "Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 (compatible; Google-InspectionTool/1.0)",
      "Mozilla/5.0 (compatible; bingbot/2.0)",
      "Mozilla/5.0 (compatible; Yahoo! Slurp)",
      "Baiduspider/2.0",
      "facebookexternalhit/1.1",
      "Twitterbot/1.0",
      "Slackbot-LinkExpanding 1.0",
      "WhatsApp/2.23 link Preview",
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Linux; Android 11) Chrome-Lighthouse",
      "CURL/8.7.1",
      "Wget/1.21",
      "python-requests/2.32.3",
      "Go-http-client/2.0",
      "axios/1.7.0",
      "node-fetch/1.0",
      "Some Crawler 1.0",
      "",
      "   ",
      undefined,
    ]) {
      expect(isBotUserAgent(ua), String(ua)).toBe(true);
    }
  });
});

describe("POST /api/visit", () => {
  it("counts the caller once ever: 204, no-store, one row however often it is called", async () => {
    const app = build();
    const a = caller(app, "203.0.113.1");
    for (let i = 0; i < 3; i++) {
      const res = await a.visit().expect(204);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.text).toBe("");
    }
    await caller(app, "203.0.113.2").visit().expect(204);
    expect((await rows()).visitors).toBe(2);
    const { rows: r } = await db().query<{ ip_hmac: string }>("select ip_hmac from site_visitors order by ip_hmac");
    const expected = ["203.0.113.1", "203.0.113.2"].map((ip) => counterHmac(testConfig().ipHmacSecret, ip)).sort();
    expect(r.map((x) => x.ip_hmac)).toEqual(expected);
  });

  it("a bot, headless or missing User-Agent still gets 204 but is not counted", async () => {
    const app = build();
    await caller(app, "203.0.113.3", "Mozilla/5.0 (compatible; Googlebot/2.1)").visit().expect(204);
    await caller(app, "203.0.113.4", "HeadlessChrome/131").visit().expect(204);
    await caller(app, "203.0.113.5", "curl/8.7.1").visit().expect(204);
    await caller(app, "203.0.113.6", null).visit().unset("User-Agent").expect(204);
    expect((await rows()).visitors).toBe(0);
  });

  it(`refuses a body over ${COUNTER_BODY_LIMIT_BYTES} bytes with 413 and counts nothing; an empty body is fine`, async () => {
    const app = build();
    const res = await caller(app, "203.0.113.7").visit().set("Content-Type", "text/plain").send("x".repeat(COUNTER_BODY_LIMIT_BYTES + 1)).expect(413);
    expect(res.body).toEqual({ error: "payload_too_large" });
    expect((await rows()).visitors).toBe(0);
    await caller(app, "203.0.113.7").visit().set("Content-Type", "text/plain").send("").expect(204);
    expect((await rows()).visitors).toBe(1);
  });

  it("a database failure is a 500 with no internals", async () => {
    const app = build({ pool: await brokenPool() });
    const res = await caller(app, "203.0.113.8").visit().expect(500);
    expect(res.body).toEqual({ error: "internal" });
  });
});

describe("GET /api/stats", () => {
  it("returns the counts and this caller's own liked, never cached", async () => {
    const app = build();
    const a = caller(app, "198.51.100.1");
    const b = caller(app, "198.51.100.2");
    let res = await a.stats().expect(200);
    expect(res.body).toEqual({ visitors: 0, likes: 0, liked: false });
    expect(res.headers["cache-control"]).toBe("no-store");

    await a.visit().expect(204);
    await b.visit().expect(204);
    await a.like().expect(200);
    res = await a.stats().expect(200);
    expect(res.body).toEqual({ visitors: 2, likes: 1, liked: true });
    res = await b.stats().expect(200);
    expect(res.body).toEqual({ visitors: 2, likes: 1, liked: false });
  });

  it("adds the folded totals", async () => {
    const app = build();
    await db().query("update site_counts set folded_visitors = 40, folded_likes = 7");
    await caller(app, "198.51.100.3").visit().expect(204);
    expect((await caller(app, "198.51.100.3").stats().expect(200)).body).toEqual({ visitors: 41, likes: 7, liked: false });
  });
});

describe("PUT and DELETE /api/like", () => {
  it("like and unlike are idempotent and return the new { likes, liked }, never cached", async () => {
    const app = build();
    const a = caller(app, "192.0.2.1");
    const b = caller(app, "192.0.2.2");
    await a.visit().expect(204);
    await b.visit().expect(204);

    for (let i = 0; i < 2; i++) {
      const res = await a.like().expect(200);
      expect(res.body).toEqual({ likes: 1, liked: true });
      expect(res.headers["cache-control"]).toBe("no-store");
    }
    expect((await b.like().expect(200)).body).toEqual({ likes: 2, liked: true });
    for (let i = 0; i < 2; i++) {
      const res = await a.unlike().expect(200);
      expect(res.body).toEqual({ likes: 1, liked: false });
      expect(res.headers["cache-control"]).toBe("no-store");
    }
    expect((await rows()).likes).toBe(1);
  });

  it("a like without a visit counts the caller as a visitor too (phones switch addresses); a bot's like stores nothing", async () => {
    const app = build();
    const res = await caller(app, "192.0.2.3").like().expect(200);
    expect(res.body).toEqual({ likes: 1, liked: true });
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(await rows()).toMatchObject({ visitors: 1, likes: 1 });

    const bot = caller(app, "192.0.2.4", "Twitterbot/1.0");
    await bot.visit().expect(204);
    expect((await bot.like().expect(200)).body).toEqual({ likes: 1, liked: false });
    expect(await rows()).toMatchObject({ visitors: 1, likes: 1 });
  });

  it("unlike without a visit or a like changes nothing", async () => {
    const app = build();
    expect((await caller(app, "192.0.2.5").unlike().expect(200)).body).toEqual({ likes: 0, liked: false });
  });

  it("refuses a body over a few bytes with 413 and stores nothing", async () => {
    const app = build();
    const a = caller(app, "192.0.2.6");
    await a.visit().expect(204);
    await a.like().send({ liked: true, padding: "xxxxxxxx" }).expect(413);
    expect((await rows()).likes).toBe(0);
  });

  it("GET /api/like is not a route", async () => {
    const app = build();
    expect((await request(app).get("/api/like").expect(404)).body).toEqual({ error: "not_found" });
  });
});

describe("rate limits (per address, each route's own; 429 JSON)", () => {
  it("visit: the limit+1th call in an hour gets 429", async () => {
    const app = build({ env: { VISIT_LIMIT_PER_HOUR: "3" } });
    const a = caller(app, "203.0.113.20");
    for (let i = 0; i < 3; i++) await a.visit().expect(204);
    const res = await a.visit().expect(429);
    expect(res.body).toEqual({ error: "rate_limited" });
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["ratelimit"]).toBeDefined();
    // Another address has its own budget.
    await caller(app, "203.0.113.21").visit().expect(204);
  });

  it("bot visits count toward the limit too", async () => {
    const app = build({ env: { VISIT_LIMIT_PER_HOUR: "2" } });
    const bot = caller(app, "203.0.113.22", "Googlebot");
    await bot.visit().expect(204);
    await bot.visit().expect(204);
    await bot.visit().expect(429);
  });

  it("like and unlike share one budget", async () => {
    const app = build({ env: { LIKE_LIMIT_PER_HOUR: "4" } });
    const a = caller(app, "203.0.113.23");
    await a.visit().expect(204);
    await a.like().expect(200);
    await a.unlike().expect(200);
    await a.like().expect(200);
    await a.unlike().expect(200);
    expect((await a.like().expect(429)).body).toEqual({ error: "rate_limited" });
    await a.unlike().expect(429);
    // The visit and stats limiters are separate.
    await a.stats().expect(200);
  });

  it("stats has its own limit, and the contact limiter is not touched", async () => {
    const app = build({ env: { STATS_LIMIT_PER_HOUR: "2", RATE_LIMIT_PER_HOUR: "1" } });
    const a = caller(app, "203.0.113.24");
    await a.stats().expect(200);
    await a.stats().expect(200);
    await a.stats().expect(429);
    await a.visit().expect(204);
    // The contact limit of 1 is still unused: this invalid form reaches validation (400), not 429.
    await request(app).post("/api/contact").set("X-Forwarded-For", "203.0.113.24").send({}).expect(400);
  });
});

describe("CORS", () => {
  it("the like path allows PUT and DELETE from the web origin only, without credentials; other paths keep GET, POST", async () => {
    const app = build();
    for (const method of ["PUT", "DELETE"]) {
      const pre = await request(app).options("/api/like").set("Origin", WEB).set("Access-Control-Request-Method", method).expect(204);
      expect(pre.headers["access-control-allow-origin"]).toBe(WEB);
      expect(pre.headers["access-control-allow-methods"]).toBe("PUT, DELETE");
      expect(pre.headers["access-control-allow-credentials"]).toBeUndefined();
      const evil = await request(app).options("/api/like").set("Origin", "https://evil.example").set("Access-Control-Request-Method", method).expect(204);
      expect(evil.headers["access-control-allow-origin"]).toBeUndefined();
      expect(evil.headers["access-control-allow-methods"]).toBeUndefined();
    }
    const visitPre = await request(app).options("/api/visit").set("Origin", WEB).set("Access-Control-Request-Method", "POST").expect(204);
    expect(visitPre.headers["access-control-allow-methods"]).toBe("GET, POST");

    const stats = await request(app).get("/api/stats").set("Origin", WEB).expect(200);
    expect(stats.headers["access-control-allow-origin"]).toBe(WEB);
    expect(stats.headers["access-control-allow-credentials"]).toBeUndefined();
  });
});

describe("folding in the daily retention sweep", () => {
  async function aged(table: "site_visitors" | "site_likes", ip: string, months: number): Promise<void> {
    const col = table === "site_visitors" ? "first_seen" : "liked_at";
    await db().query(`insert into ${table} (ip_hmac, ${col}) values ($1, now() - make_interval(months => $2))`, [
      counterHmac(testConfig().ipHmacSecret, ip),
      months,
    ]);
  }

  it("deletes rows older than RETENTION_MONTHS and adds their number to the folded counts, so totals never drop", async () => {
    const app = build();
    await aged("site_visitors", "10.0.0.1", 13);
    await aged("site_visitors", "10.0.0.2", 13);
    await aged("site_visitors", "10.0.0.3", 11);
    await aged("site_likes", "10.0.0.1", 13);
    await aged("site_likes", "10.0.0.3", 11);
    const before = (await caller(app, "10.0.0.9").stats().expect(200)).body as unknown;
    expect(before).toEqual({ visitors: 3, likes: 2, liked: false });

    expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 0, visitors: 2, likes: 1, rateLimits: 0 });
    expect(await rows()).toEqual({ visitors: 1, likes: 1, foldedVisitors: 2, foldedLikes: 1 });
    expect((await caller(app, "10.0.0.9").stats().expect(200)).body).toEqual(before);
  });

  it("a folded like can no longer be undone by that visitor; a folded visitor who comes back counts again", async () => {
    const app = build();
    await aged("site_visitors", "10.0.0.4", 13);
    await aged("site_likes", "10.0.0.4", 13);
    await runRetentionIfDue(db(), 12);
    const back = caller(app, "10.0.0.4");
    expect((await back.stats().expect(200)).body).toEqual({ visitors: 1, likes: 1, liked: false });
    expect((await back.unlike().expect(200)).body).toEqual({ likes: 1, liked: false });
    // Coming back is a new visit: acceptable, and written in the README.
    await back.visit().expect(204);
    expect((await back.stats().expect(200)).body).toEqual({ visitors: 2, likes: 1, liked: false });
  });

  it("is one transaction with the message delete and the daily mark: a failure leaves every row and count as it was", async () => {
    await aged("site_visitors", "10.0.0.5", 13);
    await aged("site_likes", "10.0.0.5", 13);
    // Make the likes fold fail after the visitors fold has already run in the same transaction.
    await db().query("alter table site_counts add constraint test_fold_fails check (folded_likes = 0)");
    try {
      await expect(runRetentionIfDue(db(), 12)).rejects.toThrow();
    } finally {
      await db().query("alter table site_counts drop constraint test_fold_fails");
    }
    expect(await rows()).toEqual({ visitors: 1, likes: 1, foldedVisitors: 0, foldedLikes: 0 });
    const { rows: mark } = await db().query("select 1 from worker_state");
    expect(mark).toHaveLength(0);
    // The next run folds both.
    expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 0, visitors: 1, likes: 1, rateLimits: 0 });
    expect(await rows()).toEqual({ visitors: 0, likes: 0, foldedVisitors: 1, foldedLikes: 1 });
  });
});

describe("the User-Agent never reaches the database or the logs", () => {
  it("is not in any query parameter, any stored row, or any log line", async () => {
    const marker = "Mozilla/5.0 UniqueBrowserMarker-7c1e Chrome/131.0";
    const { logger, text } = captureLogger();
    const spies = (["info", "warn", "error", "debug"] as const).map((level) => vi.spyOn(logger, level));
    const querySpy = vi.spyOn(db(), "query");
    try {
      const app = build({ logger });
      const a = caller(app, "172.16.0.1", marker);
      await a.visit().expect(204);
      await a.stats().expect(200);
      await a.like().expect(200);
      await a.unlike().expect(200);
      await a.visit().set("Content-Type", "text/plain").send("x".repeat(100)).expect(413);
      await caller(app, "172.16.0.2", `Googlebot ${marker}`).visit().expect(204);

      await new Promise((r) => setImmediate(r));
      expect(querySpy).toHaveBeenCalled();
      expect(JSON.stringify(querySpy.mock.calls)).not.toContain("UniqueBrowserMarker");
      for (const spy of spies) expect(JSON.stringify(spy.mock.calls)).not.toContain("UniqueBrowserMarker");
      const out = text();
      expect(out).toContain('"route":"/api/visit"');
      expect(out).not.toContain("UniqueBrowserMarker");
    } finally {
      querySpy.mockRestore();
      for (const spy of spies) spy.mockRestore();
    }
    const { rows: stored } = await db().query<{ t: string }>(
      "select coalesce((select json_agg(v)::text from site_visitors v), '') || coalesce((select json_agg(l)::text from site_likes l), '') as t",
    );
    expect(stored[0]!.t).not.toContain("UniqueBrowserMarker");
    expect((await rows()).visitors).toBe(1);
  });
});

describe("the counter's address and hash", () => {
  it("keeps IPv4, turns IPv4-mapped IPv6 into the IPv4, cuts other IPv6 to its /64 and drops a zone", () => {
    expect(counterAddress("203.0.113.9")).toBe("203.0.113.9");
    expect(counterAddress("::ffff:203.0.113.9")).toBe("203.0.113.9");
    expect(counterAddress("::FFFF:cb00:7109")).toBe("203.0.113.9");
    expect(counterAddress("2001:db8:abcd:12:1111:2222:3333:4444")).toBe("2001:db8:abcd:12::/64");
    expect(counterAddress("2001:0DB8:abcd:0012::1")).toBe("2001:db8:abcd:12::/64");
    expect(counterAddress("2001:db8::")).toBe("2001:db8:0:0::/64");
    expect(counterAddress("::1")).toBe("0:0:0:0::/64");
    expect(counterAddress("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
    expect(counterAddress("64:ff9b::192.0.2.33")).toBe("64:ff9b:0:0::/64");
    expect(counterAddress("unknown")).toBe("unknown");
  });

  it("is not the contact form's ip_hmac for the same address, so a visit or like cannot be joined to a message", async () => {
    const secret = testConfig().ipHmacSecret;
    expect(counterHmac(secret, "203.0.113.9")).not.toBe(ipHmac(secret, "203.0.113.9"));
    const app = build();
    await caller(app, "203.0.113.9").visit().expect(204);
    const { rows: r } = await db().query<{ ip_hmac: string }>("select ip_hmac from site_visitors");
    expect(r.map((x) => x.ip_hmac)).toEqual([counterHmac(secret, "203.0.113.9")]);
    expect(r[0]!.ip_hmac).not.toBe(ipHmac(secret, "203.0.113.9"));
  });

  it("two addresses in one IPv6 /64 are one visitor with one like", async () => {
    const app = build();
    const a = caller(app, "2001:db8:abcd:12::1");
    const b = caller(app, "2001:db8:abcd:12:aaaa:bbbb:cccc:dddd");
    await a.visit().expect(204);
    await b.visit().expect(204);
    expect((await b.like().expect(200)).body).toEqual({ likes: 1, liked: true });
    expect((await a.like().expect(200)).body).toEqual({ likes: 1, liked: true });
    expect((await a.stats().expect(200)).body).toEqual({ visitors: 1, likes: 1, liked: true });
    // The next /64 is someone else.
    await caller(app, "2001:db8:abcd:13::1").visit().expect(204);
    expect(await rows()).toMatchObject({ visitors: 2, likes: 1 });
  });

  it("an IPv4-mapped address is the same visitor as its IPv4", async () => {
    const app = build();
    await caller(app, "::ffff:198.51.100.77").visit().expect(204);
    const v4 = caller(app, "198.51.100.77");
    await v4.visit().expect(204);
    expect((await v4.like().expect(200)).body).toEqual({ likes: 1, liked: true });
    expect((await caller(app, "::ffff:198.51.100.77").stats().expect(200)).body).toEqual({ visitors: 1, likes: 1, liked: true });
  });
});

describe("the Origin check on the write routes", () => {
  it("a visit counts only with the web's Origin; without it, or from another origin (a no-cors POST), it is 204 and not counted", async () => {
    const app = build();
    await caller(app, "203.0.113.60", BROWSER, null).visit().expect(204);
    // What a no-cors fetch or a form from another site sends: a simple POST with that site's Origin.
    const res = await caller(app, "203.0.113.61", BROWSER, "https://evil.example").visit().set("Content-Type", "text/plain").send("").expect(204);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    await caller(app, "203.0.113.62", BROWSER, "http://localhost:5180.evil.example").visit().expect(204);
    expect((await rows()).visitors).toBe(0);
    await caller(app, "203.0.113.60").visit().expect(204);
    expect((await rows()).visitors).toBe(1);
  });

  it("like and unlike without the web's Origin are 403 and change nothing", async () => {
    const app = build();
    await caller(app, "203.0.113.63").visit().expect(204);
    for (const origin of [null, "https://evil.example", "null"]) {
      const c = caller(app, "203.0.113.63", BROWSER, origin);
      const res = await c.like().expect(403);
      expect(res.body).toEqual({ error: "forbidden_origin" });
      expect(res.headers["cache-control"]).toBe("no-store");
      await c.unlike().expect(403);
    }
    expect((await rows()).likes).toBe(0);
    await caller(app, "203.0.113.63").like().expect(200);
    await caller(app, "203.0.113.63", BROWSER, "https://evil.example").unlike().expect(403);
    expect((await rows()).likes).toBe(1);
  });

  it("stats is a read and needs no Origin", async () => {
    const app = build();
    expect((await caller(app, "203.0.113.64", BROWSER, null).stats().expect(200)).body).toEqual({ visitors: 0, likes: 0, liked: false });
  });

  it("an actual PUT from the web origin carries the CORS headers, without credentials", async () => {
    const app = build();
    const a = caller(app, "203.0.113.65");
    await a.visit().expect(204);
    const res = await a.like().expect(200);
    expect(res.headers["access-control-allow-origin"]).toBe(WEB);
    expect(res.headers["vary"]).toMatch(/Origin/);
    expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
    const del = await a.unlike().expect(200);
    expect(del.headers["access-control-allow-origin"]).toBe(WEB);
  });
});

describe("site_counts row missing", () => {
  it("stats still answers, and folding creates the row instead of dropping the totals", async () => {
    const app = build();
    const secret = testConfig().ipHmacSecret;
    await db().query("delete from site_counts");
    try {
      await db().query("insert into site_visitors (ip_hmac, first_seen) values ($1, now() - interval '13 months'), ($2, now())", [
        counterHmac(secret, "10.1.0.1"),
        counterHmac(secret, "10.1.0.2"),
      ]);
      await db().query("insert into site_likes (ip_hmac, liked_at) values ($1, now() - interval '13 months')", [counterHmac(secret, "10.1.0.1")]);
      expect((await caller(app, "10.1.0.9").stats().expect(200)).body).toEqual({ visitors: 2, likes: 1, liked: false });
      expect(await runRetentionIfDue(db(), 12)).toEqual({ messages: 0, visitors: 1, likes: 1, rateLimits: 0 });
      expect(await rows()).toEqual({ visitors: 1, likes: 0, foldedVisitors: 1, foldedLikes: 1 });
      expect((await caller(app, "10.1.0.9").stats().expect(200)).body).toEqual({ visitors: 2, likes: 1, liked: false });
    } finally {
      await db().query("insert into site_counts (id) values (true) on conflict (id) do nothing");
    }
  });
});

describe("concurrency", () => {
  it("parallel likes and unlikes from one address end consistent: one row at most, and the counts agree", async () => {
    const app = build();
    const a = caller(app, "203.0.113.80");
    await a.visit().expect(204);
    const results = await Promise.all(Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? a.like() : a.unlike())));
    for (const r of results) expect(r.status).toBe(200);
    const { likes } = await rows();
    expect([0, 1]).toContain(likes);
    const stats = (await a.stats().expect(200)).body as { likes: number; liked: boolean };
    expect(stats).toEqual({ visitors: 1, likes, liked: likes === 1 });

    await Promise.all(Array.from({ length: 10 }, () => a.like()));
    expect((await a.stats().expect(200)).body).toEqual({ visitors: 1, likes: 1, liked: true });
  });
});

describe("X-Forwarded-For with TRUST_PROXY off", () => {
  it("warns once per process, naming no address; no warning when TRUST_PROXY is set", async () => {
    const { logger, text } = captureLogger();
    const app = build({ logger, env: { TRUST_PROXY: "false" } });
    await request(app).get("/api/stats").set("X-Forwarded-For", "203.0.113.90").expect(200);
    await request(app).get("/api/stats").set("X-Forwarded-For", "203.0.113.91").expect(200);
    await new Promise((r) => setImmediate(r));
    const out = text();
    expect(out.match(/TRUST_PROXY is false/g)).toHaveLength(1);
    expect(out).not.toContain("203.0.113.9");

    const quiet = captureLogger();
    const proxied = build({ logger: quiet.logger });
    await request(proxied).get("/api/stats").set("X-Forwarded-For", "203.0.113.92").expect(200);
    await new Promise((r) => setImmediate(r));
    expect(quiet.text()).not.toContain("TRUST_PROXY");
  });
});
