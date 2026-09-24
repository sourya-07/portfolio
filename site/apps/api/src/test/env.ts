// The test database guard and test config, without Vitest, so a child process started by a test
// (src/test/slow-worker.ts) can use the same guard. Every connection is refused unless
// `select current_database()` returns exactly portfolio_test.
import { existsSync } from "node:fs";
import pg from "pg";
import { envFilePath, parseConfig, type Config } from "../config.ts";

export const TEST_DATABASE = "portfolio_test";

export function testDatabaseUrl(): string {
  if (existsSync(envFilePath)) process.loadEnvFile(envFilePath);
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set (apps/api/.env)");
  if (url === process.env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must not equal DATABASE_URL");
  return url;
}

/** A pool on the test database, verified by name. Throws (aborting the suite) on any other database. */
export async function openTestPool(max = 4): Promise<pg.Pool> {
  const pool = new pg.Pool({ connectionString: testDatabaseUrl(), max });
  const { rows } = await pool.query<{ db: string }>("select current_database() as db");
  if (rows[0]?.db !== TEST_DATABASE) {
    await pool.end();
    throw new Error(`Refusing to run: connected to "${rows[0]?.db}", expected "${TEST_DATABASE}"`);
  }
  return pool;
}

export const TICKET_SECRET = "test-ticket-secret-0123456789abcdef0123456789";

export function testConfig(env: Record<string, string> = {}): Config {
  const config = parseConfig({
    DATABASE_URL: "postgres://unused/portfolio_test",
    WEB_ORIGIN: "http://localhost:5180",
    TICKET_SECRET,
    IP_HMAC_SECRET: "test-ip-secret-0123456789abcdef0123456789abcd",
    OWNER_EMAIL: "owner@example.com",
    MAIL_FROM: "Portfolio <no-reply@localhost>",
    RATE_LIMIT_PER_HOUR: "1000",
    VISIT_LIMIT_PER_HOUR: "1000",
    LIKE_LIMIT_PER_HOUR: "1000",
    STATS_LIMIT_PER_HOUR: "1000",
    ...env,
  });
  // Relaxed for tests except where a test sets its own limit.
  config.limits.statusPerMinute = 1000;
  return config;
}
