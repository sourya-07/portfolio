// Test helpers. Every database test runs against portfolio_test only: the pool is refused unless
// `select current_database()` returns exactly that name, and nothing is truncated before that check.
import { Writable } from "node:stream";
import pg from "pg";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { migrate } from "../db/migrate.ts";
import { createLogger, type Logger } from "../logger.ts";
import { openTestPool, testDatabaseUrl } from "./env.ts";

export { openTestPool, testConfig, testDatabaseUrl, TEST_DATABASE, TICKET_SECRET } from "./env.ts";

/** A pool that is already closed: every query fails, with no network involved. */
export async function brokenPool(): Promise<pg.Pool> {
  const pool = new pg.Pool({ connectionString: testDatabaseUrl(), max: 1 });
  await pool.end();
  return pool;
}

/**
 * Wire a test file to the database: open and verify the pool, migrate, and empty the tables
 * before each test. Returns a getter because the pool exists only after beforeAll.
 */
export function useTestDatabase(): () => pg.Pool {
  let pool: pg.Pool | undefined;
  beforeAll(async () => {
    pool = await openTestPool();
    await migrate(pool);
  });
  beforeEach(async () => {
    if (!pool) throw new Error("test database not verified");
    await pool.query("truncate email_outbox, contact_messages, worker_state, site_visitors, site_likes, rate_limits");
    await pool.query("update site_counts set folded_visitors = 0, folded_likes = 0");
  });
  afterAll(async () => {
    await pool?.end();
  });
  return () => {
    if (!pool) throw new Error("test database not verified");
    return pool;
  };
}

/** A clock tests can move. */
export function testClock(start = 1_800_000_000_000) {
  let t = start;
  return {
    now: () => t,
    set: (ms: number) => {
      t = ms;
    },
    advance: (ms: number) => {
      t += ms;
    },
  };
}

/** A pino logger whose output is kept in memory. */
export function captureLogger(): { logger: Logger; text: () => string } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer | string, _enc, cb) {
      chunks.push(chunk.toString());
      cb();
    },
  });
  return { logger: createLogger({ destination: stream }), text: () => chunks.join("") };
}

export function silentLogger(): Logger {
  return createLogger({ level: "silent" });
}
