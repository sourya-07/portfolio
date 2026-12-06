import { describe, expect, it } from "vitest";
import { ConfigError, parseConfig } from "./config.ts";

const SECRET_A = "a".repeat(64);
const SECRET_B = "b".repeat(64);
const minimal = {
  DATABASE_URL: "postgres://user:pw@localhost:5432/portfolio_dev",
  WEB_ORIGIN: "http://localhost:5180",
  TICKET_SECRET: SECRET_A,
  IP_HMAC_SECRET: SECRET_B,
  OWNER_EMAIL: "owner@example.com",
  MAIL_FROM: "Portfolio <no-reply@localhost>",
};

function problemsOf(env: Record<string, string | undefined>): string[] {
  try {
    parseConfig(env);
  } catch (err) {
    if (err instanceof ConfigError) return err.problems;
    throw err;
  }
  return [];
}

describe("config", () => {
  it("applies the documented defaults", () => {
    const c = parseConfig(minimal);
    expect(c.port).toBe(5181);
    expect(c.webOrigin).toBe("http://localhost:5180");
    expect(c.limits).toEqual({ contactPerHour: 5, statusPerMinute: 120, visitPerHour: 30, likePerHour: 30, statsPerHour: 120 });
    expect(c.trustProxy).toBe(false);
    expect(c.mail).toEqual({ transport: "json", outDir: "mail-out", ownerEmail: "owner@example.com", from: "Portfolio <no-reply@localhost>" });
    expect(c.visitorAck).toBe(false);
    expect(c.workerInServer).toBe(false);
    expect(c.workerMode).toBe("inline");
    expect(c.dbConnectTimeoutMs).toBe(10_000);
    expect(c.healthDbCacheMs).toBe(5_000);
    expect(c.caps).toEqual({ ownerNotify: 50, visitorAck: 20 });
    expect(c.retentionMonths).toBe(12);
  });

  it("reads the caps and the retention period, and refuses bad values", () => {
    const c = parseConfig({ ...minimal, CAP_OWNER_24H: "10", CAP_ACK_24H: "0", RETENTION_MONTHS: "6" });
    expect(c.caps).toEqual({ ownerNotify: 10, visitorAck: 0 });
    expect(c.retentionMonths).toBe(6);
    expect(problemsOf({ ...minimal, CAP_OWNER_24H: "-1" }).join()).toContain("CAP_OWNER_24H");
    // 0 would hold every owner mail forever; 0 stays valid for acknowledgements.
    expect(problemsOf({ ...minimal, CAP_OWNER_24H: "0" }).join()).toContain("CAP_OWNER_24H");
    expect(problemsOf({ ...minimal, CAP_ACK_24H: "0" })).toEqual([]);
    expect(problemsOf({ ...minimal, CAP_ACK_24H: "many" }).join()).toContain("CAP_ACK_24H");
    expect(problemsOf({ ...minimal, RETENTION_MONTHS: "0" }).join()).toContain("RETENTION_MONTHS");
  });

  it("refuses to start on a missing value and names it, never the values", () => {
    const problems = problemsOf({ ...minimal, TICKET_SECRET: undefined, DATABASE_URL: undefined });
    expect(problems).toEqual(expect.arrayContaining(["TICKET_SECRET: missing", "DATABASE_URL: missing"]));
    const short = problemsOf({ ...minimal, IP_HMAC_SECRET: "too-short-secret" });
    expect(short.join()).toContain("IP_HMAC_SECRET");
    expect(short.join()).not.toContain("too-short-secret");
    expect(problemsOf({ ...minimal, DATABASE_URL: "mysql://x" }).join()).toContain("DATABASE_URL");
    expect(problemsOf({ ...minimal, WEB_ORIGIN: "not a url" }).join()).toContain("WEB_ORIGIN");
    expect(problemsOf({ ...minimal, OWNER_EMAIL: "nope" }).join()).toContain("OWNER_EMAIL");
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "sendmail" }).join()).toContain("MAIL_TRANSPORT");
    expect(problemsOf({ ...minimal, VISITOR_ACK: "maybe" }).join()).toContain("VISITOR_ACK");
  });

  it("refuses the CHANGE_ME placeholders and two equal secrets", () => {
    expect(problemsOf({ ...minimal, TICKET_SECRET: "CHANGE_ME" })).toEqual(["TICKET_SECRET: is still the placeholder; set a real value"]);
    expect(problemsOf({ ...minimal, IP_HMAC_SECRET: "CHANGE_ME_" + "x".repeat(40) }).join()).toContain("IP_HMAC_SECRET: is still the placeholder");
    expect(problemsOf({ ...minimal, IP_HMAC_SECRET: SECRET_A })).toEqual(["IP_HMAC_SECRET: must differ from TICKET_SECRET"]);
  });

  it("reads switches, numbers and trust proxy", () => {
    const c = parseConfig({ ...minimal, PORT: "6000", RATE_LIMIT_PER_HOUR: "9", VISITOR_ACK: "true", WORKER_IN_SERVER: "1", TRUST_PROXY: "1" });
    expect(c.port).toBe(6000);
    expect(c.limits.contactPerHour).toBe(9);
    expect(c.visitorAck).toBe(true);
    expect(c.workerInServer).toBe(true);
    // WORKER_IN_SERVER=true without WORKER_MODE keeps the earlier setup: the listen worker loop in the server.
    expect(c.workerMode).toBe("listen");
    expect(c.trustProxy).toBe(1);
    expect(parseConfig({ ...minimal, TRUST_PROXY: "loopback" }).trustProxy).toBe("loopback");
    const counter = parseConfig({ ...minimal, VISIT_LIMIT_PER_HOUR: "7", LIKE_LIMIT_PER_HOUR: "8", STATS_LIMIT_PER_HOUR: "9" }).limits;
    expect(counter).toMatchObject({ visitPerHour: 7, likePerHour: 8, statsPerHour: 9 });
    expect(problemsOf({ ...minimal, LIKE_LIMIT_PER_HOUR: "0" }).join()).toContain("LIKE_LIMIT_PER_HOUR");
    expect(parseConfig({ ...minimal, WEB_ORIGIN: "https://example.com/some/path" }).webOrigin).toBe("https://example.com");
  });

  it("refuses TRUST_PROXY=true (the client writes X-Forwarded-For); a hop count or a list is required", () => {
    for (const v of ["true", "TRUE", " true "]) {
      expect(problemsOf({ ...minimal, TRUST_PROXY: v })).toEqual([
        "TRUST_PROXY: true is not allowed; use a hop count such as 1, or an address list such as loopback",
      ]);
    }
    expect(parseConfig({ ...minimal, TRUST_PROXY: "false" }).trustProxy).toBe(false);
    expect(parseConfig({ ...minimal, TRUST_PROXY: "2" }).trustProxy).toBe(2);
    expect(parseConfig({ ...minimal, TRUST_PROXY: "10.0.0.1, 10.0.0.2" }).trustProxy).toBe("10.0.0.1, 10.0.0.2");
  });

  it("NODE_ENV=production refuses to start unless MAIL_TRANSPORT is set explicitly", () => {
    const prodMissing: Record<string, string | undefined> = { ...minimal, NODE_ENV: "production" };
    expect(problemsOf(prodMissing)).toEqual(["MAIL_TRANSPORT: must be set explicitly when NODE_ENV=production"]);
    expect(problemsOf({ ...prodMissing, MAIL_TRANSPORT: "" }).join()).toContain("MAIL_TRANSPORT");
    expect(parseConfig({ ...prodMissing, MAIL_TRANSPORT: "json" }).mail.transport).toBe("json");
    expect(parseConfig({ ...prodMissing, MAIL_TRANSPORT: "smtp", SMTP_HOST: "smtp.example.com" }).mail.transport).toBe("smtp");
    // Outside production the json default stays.
    expect(parseConfig({ ...prodMissing, NODE_ENV: "development" }).mail.transport).toBe("json");
    expect(parseConfig({ ...prodMissing, NODE_ENV: undefined }).mail.transport).toBe("json");
  });

  it("SMTP settings: optional for json, SMTP_HOST required for smtp, SMTP_PASS required with SMTP_USER", () => {
    expect(parseConfig({ ...minimal, SMTP_HOST: "smtp.example.com" }).mail.smtp).toBeUndefined();
    // json mode never validates the SMTP block: half-filled, empty or malformed values do not stop the start.
    expect(problemsOf({ ...minimal, SMTP_USER: "me" })).toEqual([]);
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "json", SMTP_HOST: "", SMTP_PORT: "not-a-port", SMTP_SECURE: "maybe", SMTP_PASS: "" })).toEqual([]);
    expect(parseConfig({ ...minimal, SMTP_HOST: "", SMTP_USER: "me" }).mail.smtp).toBeUndefined();
    // smtp mode: an empty value counts as unset.
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "" })).toEqual(["SMTP_HOST: is required when MAIL_TRANSPORT=smtp"]);
    expect(parseConfig({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "h", SMTP_USER: "", SMTP_PASS: "" }).mail.smtp).toEqual({ host: "h", port: 587, secure: false });
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "h", SMTP_PORT: "not-a-port" }).join()).toContain("SMTP_PORT");
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "smtp" })).toEqual(["SMTP_HOST: missing"]);
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "smtp.example.com", SMTP_USER: "me" })).toEqual(["SMTP_PASS: missing"]);
    expect(parseConfig({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "smtp.example.com" }).mail.smtp).toEqual({ host: "smtp.example.com", port: 587, secure: false });
    const c = parseConfig({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "smtp.example.com", SMTP_PORT: "465", SMTP_SECURE: "true", SMTP_USER: "me", SMTP_PASS: "pw" });
    expect(c.mail.smtp).toEqual({ host: "smtp.example.com", port: 465, secure: true, user: "me", pass: "pw" });
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "smtp", SMTP_HOST: "h", SMTP_USER: "me", SMTP_PASS: "pw-secret-value" }).join()).not.toContain("pw-secret-value");
  });

  it("WORKER_MODE: inline by default, listen on request, and inline refuses WORKER_IN_SERVER", () => {
    expect(parseConfig({ ...minimal, WORKER_MODE: "inline" }).workerMode).toBe("inline");
    expect(parseConfig({ ...minimal, WORKER_MODE: "listen" })).toMatchObject({ workerMode: "listen", workerInServer: false });
    expect(parseConfig({ ...minimal, WORKER_MODE: "listen", WORKER_IN_SERVER: "true" })).toMatchObject({ workerMode: "listen", workerInServer: true });
    expect(parseConfig({ ...minimal, WORKER_IN_SERVER: "false" }).workerMode).toBe("inline");
    expect(problemsOf({ ...minimal, WORKER_MODE: "inline", WORKER_IN_SERVER: "true" })).toEqual([
      "WORKER_IN_SERVER: is for WORKER_MODE=listen; WORKER_MODE=inline already sends from the server",
    ]);
    expect(problemsOf({ ...minimal, WORKER_MODE: "poll" }).join()).toContain("WORKER_MODE");
  });

  it("cold-database and health settings: DB_CONNECT_TIMEOUT_MS and HEALTH_DB_CACHE_SECONDS, within bounds", () => {
    const c = parseConfig({ ...minimal, DB_CONNECT_TIMEOUT_MS: "20000", HEALTH_DB_CACHE_SECONDS: "1800" });
    expect(c.dbConnectTimeoutMs).toBe(20_000);
    expect(c.healthDbCacheMs).toBe(1_800_000);
    expect(problemsOf({ ...minimal, DB_CONNECT_TIMEOUT_MS: "500" }).join()).toContain("DB_CONNECT_TIMEOUT_MS");
    expect(problemsOf({ ...minimal, DB_CONNECT_TIMEOUT_MS: "soon" }).join()).toContain("DB_CONNECT_TIMEOUT_MS");
    expect(problemsOf({ ...minimal, HEALTH_DB_CACHE_SECONDS: "0" }).join()).toContain("HEALTH_DB_CACHE_SECONDS");
  });

  it("a Neon connection string (sslmode=require, channel_binding) is a valid DATABASE_URL", () => {
    const url = "postgresql://portfolio_app:pw@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/portfolio?sslmode=require&channel_binding=require";
    expect(parseConfig({ ...minimal, DATABASE_URL: url }).databaseUrl).toBe(url);
  });

  it("Resend: RESEND_API_KEY required for resend, read only then, never echoed; production accepts resend", () => {
    const key = "re_secret_value_123456";
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "resend" })).toEqual(["RESEND_API_KEY: missing"]);
    expect(problemsOf({ ...minimal, MAIL_TRANSPORT: "resend", RESEND_API_KEY: " " })).toEqual(["RESEND_API_KEY: is required when MAIL_TRANSPORT=resend"]);
    const c = parseConfig({ ...minimal, MAIL_TRANSPORT: "resend", RESEND_API_KEY: key });
    expect(c.mail.resend).toEqual({ apiKey: key, apiUrl: "https://api.resend.com" });
    expect(c.mail.smtp).toBeUndefined();
    expect(parseConfig({ ...minimal, MAIL_TRANSPORT: "resend", RESEND_API_KEY: key, RESEND_API_URL: "http://127.0.0.1:9/" }).mail.resend?.apiUrl).toBe(
      "http://127.0.0.1:9",
    );
    // json and smtp never read the Resend block (a leftover or bad value does not stop the start).
    expect(problemsOf({ ...minimal, RESEND_API_KEY: "", RESEND_API_URL: "not a url" })).toEqual([]);
    expect(parseConfig({ ...minimal, RESEND_API_KEY: key }).mail.resend).toBeUndefined();
    const bad = problemsOf({ ...minimal, MAIL_TRANSPORT: "resend", RESEND_API_KEY: key, RESEND_API_URL: "ftp://x" });
    expect(bad.join()).toContain("RESEND_API_URL");
    expect(bad.join()).not.toContain(key);
    expect(parseConfig({ ...minimal, NODE_ENV: "production", MAIL_TRANSPORT: "resend", RESEND_API_KEY: key }).mail.transport).toBe("resend");
  });

  it("off Vercel: memory rate limits, a pool of 5 with a 30 s idle timeout, TRUST_PROXY off", () => {
    const c = parseConfig(minimal);
    expect(c.onVercel).toBe(false);
    expect(c.rateLimitStore).toBe("memory");
    expect(c.dbPoolMax).toBe(5);
    expect(c.dbIdleTimeoutMs).toBe(30_000);
    expect(c.trustProxy).toBe(false);
    expect(parseConfig({ ...minimal, RATE_LIMIT_STORE: "postgres", DB_POOL_MAX: "3", DB_IDLE_TIMEOUT_MS: "8000" })).toMatchObject({
      rateLimitStore: "postgres",
      dbPoolMax: 3,
      dbIdleTimeoutMs: 8000,
    });
    expect(problemsOf({ ...minimal, RATE_LIMIT_STORE: "redis" }).join()).toContain("RATE_LIMIT_STORE");
    expect(problemsOf({ ...minimal, DB_POOL_MAX: "0" }).join()).toContain("DB_POOL_MAX");
    expect(problemsOf({ ...minimal, DB_POOL_MAX: "21" }).join()).toContain("DB_POOL_MAX");
  });

  it("on Vercel (VERCEL=1): postgres rate limits, a pool of 2 with a 5 s idle timeout, TRUST_PROXY 1; each can be set", () => {
    const vercel = { ...minimal, VERCEL: "1", MAIL_TRANSPORT: "resend", RESEND_API_KEY: "re_x" };
    const c = parseConfig(vercel);
    expect(c.onVercel).toBe(true);
    expect(c.rateLimitStore).toBe("postgres");
    expect(c.dbPoolMax).toBe(2);
    expect(c.dbIdleTimeoutMs).toBe(5_000);
    expect(c.trustProxy).toBe(1);
    expect(c.workerMode).toBe("inline");
    expect(parseConfig({ ...vercel, TRUST_PROXY: "false", DB_POOL_MAX: "1" })).toMatchObject({ trustProxy: false, dbPoolMax: 1 });
  });

  it("on Vercel: json mail, the listen worker and memory rate limits are refused", () => {
    const vercel = { ...minimal, VERCEL: "1" };
    expect(problemsOf(vercel).join()).toContain("MAIL_TRANSPORT");
    const ok = { ...vercel, MAIL_TRANSPORT: "resend", RESEND_API_KEY: "re_x" };
    expect(problemsOf({ ...ok, WORKER_MODE: "listen" }).join()).toContain("WORKER_MODE");
    expect(problemsOf({ ...ok, WORKER_IN_SERVER: "true" }).join()).toContain("WORKER_IN_SERVER");
    expect(problemsOf({ ...ok, RATE_LIMIT_STORE: "memory" }).join()).toContain("RATE_LIMIT_STORE");
    expect(problemsOf(ok)).toEqual([]);
  });
});
